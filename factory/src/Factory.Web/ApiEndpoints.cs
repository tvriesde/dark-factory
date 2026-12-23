using System.Text.RegularExpressions;
using Factory.Core;

namespace Factory.Web;

public sealed record CreateSessionRequest(string RepositoryId, string Title, string Description, string? WorkflowId = null);
public sealed record WorkflowChoice(string? WorkflowId);
public sealed record ReplyRequest(string? InteractionId, string? Text, bool? Approved);
public sealed record RetryRequest(string? Note);
public sealed record RepositoryRequest(string? Owner, string? Name, string? DefaultBranch, string? Pat, bool? StartFromIssues);
public sealed record AgentPublishRequest(string? WorkflowId);

public static partial class ApiEndpoints
{
    public static void MapFactoryApi(this WebApplication app)
    {
        var api = app.MapGroup("/api");
        api.MapUsageHistory();

        api.MapGet("/me", (HttpContext ctx) => new { name = User(ctx) });
        api.MapGet("/config", (FactoryOptions o) => new
        {
            models = o.Models,
            copilotEnabled = o.CopilotEnabled,
            tools = ToolCatalog.Known,
            appInsightsUrl = string.IsNullOrEmpty(o.AppInsightsResourceId) ? null
                : $"https://portal.azure.com/#resource{o.AppInsightsResourceId}/searchV2",
            webhookUrl = $"{o.WebBaseUrl}/api/webhooks/github",
        });

        // GitHub connection used by GitHub Copilot agents. Tokens stay in Key Vault and are never returned.
        api.MapGet("/github/connection", async (HttpContext ctx, FactoryOptions o, GitHubUserTokens tokens, CancellationToken ct) =>
        {
            if (!o.CopilotEnabled) return Results.Ok(new { enabled = false, connected = false });
            var c = await tokens.GetConnectionAsync(OwnerId(ctx), ct);
            return Results.Ok(new
            {
                enabled = true, connected = c != null, login = c?.Login, connectedAt = c?.ConnectedAt,
                expiresAt = c?.RefreshTokenExpiresAt ?? (c?.RefreshToken == null ? c?.ExpiresAt : null),
            });
        });
        api.MapDelete("/github/connection", async (HttpContext ctx, GitHubUserTokens tokens, CancellationToken ct) =>
        {
            await tokens.DisconnectAsync(OwnerId(ctx), ct);
            return Results.NoContent();
        });

        // Agents
        api.MapGet("/agents", async (IFactoryStore s, CancellationToken ct) => (await s.ListAgentsAsync(ct)).OrderBy(a => a.Id));
        api.MapGet("/agents/{id}", async (string id, IFactoryStore s, CancellationToken ct) =>
            await s.GetAgentAsync(id, ct) is { } a ? Results.Ok(a) : Results.NotFound());
        api.MapPost("/agents", async (AgentDefinition a, IFactoryStore s, FactoryOptions o, CancellationToken ct) =>
        {
            if (Validate(a, o) is { } err) return Results.BadRequest(new { error = err });
            if (await s.GetAgentAsync(a.Id, ct) != null) return Results.Conflict(new { error = "Agent already exists." });
            if (Workflows.AgentLock(a.Id, a, await s.ListAgentsAsync(ct), await s.ListActiveSessionsAsync(ct)) is { } locked)
                return Results.Conflict(new { error = locked, code = "agent-in-use" });
            a.Source = "user";
            a.UpdatedAt = DateTimeOffset.UtcNow;
            await s.UpsertAgentAsync(a, ct);
            return Results.Created($"/api/agents/{a.Id}", a);
        });
        api.MapPut("/agents/{id}", async (string id, AgentDefinition a, IFactoryStore s, FactoryOptions o, CancellationToken ct) =>
        {
            a.Id = id;
            if (Validate(a, o) is { } err) return Results.BadRequest(new { error = err });
            var existing = await s.GetAgentAsync(id, ct);
            if (existing == null) return Results.NotFound();
            if (Workflows.AgentLock(id, a, await s.ListAgentsAsync(ct), await s.ListActiveSessionsAsync(ct)) is { } locked)
                return Results.Conflict(new { error = locked, code = "agent-in-use" });
            if (a.CanRoute && !existing.CanRoute)
            {
                var agents = (await s.ListAgentsAsync(ct)).Where(x => x.Id != id).Append(a).ToList();
                foreach (var w in await s.ListPipelinesAsync(ct))
                    if (Workflows.CoordinatorConflict(w, agents) is { } conflict)
                        return Results.Conflict(new { error = $"{conflict} Remove {a.Name} or the other coordinator from that workflow first." });
            }
            a.Source = existing.Source;
            a.UpdatedAt = DateTimeOffset.UtcNow;
            await s.UpsertAgentAsync(a, ct);
            return Results.Ok(a);
        });
        // Tool-derived roles for every agent (list badges), and a live preview of a draft agent before it is saved.
        api.MapGet("/agents/roles", async (IFactoryStore s, CancellationToken ct) =>
            (await s.ListAgentsAsync(ct)).ToDictionary(a => a.Id, AgentRoles.Detect));
        api.MapPost("/agents/preview", async (AgentDefinition a, IFactoryStore s, FactoryOptions o, CancellationToken ct) =>
        {
            a.Id = string.IsNullOrWhiteSpace(a.Id) ? "new-agent" : a.Id.Trim();
            a.Tools ??= [];
            a.Prompt ??= "";
            var agents = await s.ListAgentsAsync(ct);
            var workflows = await Workflows.ListAsync(s, ct);
            var locked = Workflows.AgentLock(a.Id, a, agents, await s.ListActiveSessionsAsync(ct));
            var context = new RuntimeContext(["<workflow steps>"], "<owner/repo>", "<default-branch>", "<work-branch>",
                "<preview-url>/use-case/<slug>/", o.MaxVerificationRounds);
            return Results.Ok(new
            {
                roles = AgentRoles.Detect(a),
                builtInTools = AgentRoles.BuiltInTools(a),
                instructions = AgentRoles.RuntimeInstructions(a, context),
                workflows = Workflows.Impact(a, agents, workflows),
                locked,
            });
        });
        api.MapDelete("/agents/{id}", async (string id, IFactoryStore s, CancellationToken ct) =>
        {
            if (Workflows.AgentLock(id, null, await s.ListAgentsAsync(ct), await s.ListActiveSessionsAsync(ct)) is { } locked)
                return Results.Conflict(new { error = locked, code = "agent-in-use" });
            var workflows = await s.ListPipelinesAsync(ct);
            if (workflows.FirstOrDefault(w => w.Steps.Count == 1 && w.Steps[0].AgentId == id) is { } only)
                return Results.Conflict(new { error = $"{id} is the only agent in workflow {only.Name}. Change or delete that workflow first." });
            foreach (var p in workflows.Where(p => p.Steps.RemoveAll(x => x.AgentId == id) > 0))
            {
                p.UpdatedAt = DateTimeOffset.UtcNow;
                await s.UpsertPipelineAsync(p, ct);
            }
            await s.DeleteAgentAsync(id, ct);
            return Results.NoContent();
        });

        // Workflows: saved agent sequences; one is the default for new sessions and GitHub issues.
        api.MapGet("/workflows", async (IFactoryStore s, CancellationToken ct) => await Workflows.ListAsync(s, ct));
        api.MapPost("/workflows/check", async (PipelineDefinition w, IFactoryStore s, CancellationToken ct) =>
            Workflows.Analyze(w, await s.ListAgentsAsync(ct)));
        api.MapPost("/workflows", async (PipelineDefinition w, IFactoryStore s, CancellationToken ct) =>
        {
            var agents = await s.ListAgentsAsync(ct);
            if (Workflows.Validate(w, agents) is { } err) return Results.BadRequest(new { error = err });
            if (Workflows.Blocker(w, agents) is { } broken) return Results.BadRequest(new { error = broken, code = "workflow-invalid" });
            var existing = await Workflows.ListAsync(s, ct);
            w.Id = Workflows.NewId(w.Name, existing.Select(x => x.Id).ToHashSet());
            w.IsDefault = false;
            w.UpdatedAt = DateTimeOffset.UtcNow;
            await s.UpsertPipelineAsync(w, ct);
            return Results.Created($"/api/workflows/{w.Id}", w);
        });
        api.MapPut("/workflows/{id}", async (string id, PipelineDefinition w, IFactoryStore s, CancellationToken ct) =>
        {
            var current = (await Workflows.ListAsync(s, ct)).FirstOrDefault(x => x.Id == id);
            if (current == null) return Results.NotFound();
            var agents = await s.ListAgentsAsync(ct);
            if (Workflows.Validate(w, agents) is { } err) return Results.BadRequest(new { error = err });
            if (Workflows.Blocker(w, agents) is { } broken) return Results.BadRequest(new { error = broken, code = "workflow-invalid" });
            w.Id = id;
            w.IsDefault = current.IsDefault;
            w.UpdatedAt = DateTimeOffset.UtcNow;
            await s.UpsertPipelineAsync(w, ct);
            return Results.Ok(w);
        });
        api.MapPost("/workflows/{id}/default", async (string id, IFactoryStore s, CancellationToken ct) =>
        {
            if (await s.GetPipelineAsync(id, ct) == null) return Results.NotFound();
            await Workflows.SetDefaultAsync(s, id, ct);
            return Results.Ok(await Workflows.ListAsync(s, ct));
        });
        api.MapDelete("/workflows/{id}", async (string id, IFactoryStore s, CancellationToken ct) =>
        {
            var w = (await Workflows.ListAsync(s, ct)).FirstOrDefault(x => x.Id == id);
            if (w == null) return Results.NoContent();
            if (w.IsDefault) return Results.Conflict(new { error = "Choose another default workflow before deleting this one." });
            await s.DeletePipelineAsync(id, ct);
            return Results.NoContent();
        });

        // Repositories
        api.MapGet("/repositories", async (IFactoryStore s, CancellationToken ct) => (await s.ListRepositoriesAsync(ct)).OrderBy(r => r.Id));
        api.MapPost("/repositories", async (RepositoryRequest r, IFactoryStore s, ISecretStore secrets, CancellationToken ct) =>
        {
            if (!IsGitHubName(r.Owner) || !IsGitHubName(r.Name)) return Results.BadRequest(new { error = "Owner and name are required." });
            var id = RepositoryConfig.MakeId(r.Owner!, r.Name!);
            if (await s.GetRepositoryAsync(id, ct) != null) return Results.Conflict(new { error = "Repository already configured." });
            var repo = new RepositoryConfig
            {
                Id = id, Owner = r.Owner!, Name = r.Name!,
                DefaultBranch = string.IsNullOrWhiteSpace(r.DefaultBranch) ? "main" : r.DefaultBranch!.Trim(),
                StartFromIssues = r.StartFromIssues ?? true,
                PatSecretName = SecretNames.Pat(id), WebhookSecretName = SecretNames.Webhook(id),
            };
            if (!string.IsNullOrWhiteSpace(r.Pat))
            {
                await secrets.SetAsync(repo.PatSecretName, r.Pat.Trim(), ct);
                repo.HasPat = true;
            }
            var webhookSecret = GitHubWebhook.NewSecret();
            await secrets.SetAsync(repo.WebhookSecretName, webhookSecret, ct);
            await s.UpsertRepositoryAsync(repo, ct);
            return Results.Ok(new { repository = repo, webhookSecret });
        });
        api.MapPut("/repositories/{id}", async (string id, RepositoryRequest r, IFactoryStore s, ISecretStore secrets, CancellationToken ct) =>
        {
            var repo = await s.GetRepositoryAsync(id, ct);
            if (repo == null) return Results.NotFound();
            if (!string.IsNullOrWhiteSpace(r.DefaultBranch)) repo.DefaultBranch = r.DefaultBranch.Trim();
            if (r.StartFromIssues != null) repo.StartFromIssues = r.StartFromIssues.Value;
            if (!string.IsNullOrWhiteSpace(r.Pat))
            {
                await secrets.SetAsync(repo.PatSecretName, r.Pat.Trim(), ct);
                repo.HasPat = true;
            }
            await s.UpsertRepositoryAsync(repo, ct);
            return Results.Ok(repo);
        });
        api.MapPost("/repositories/{id}/webhook-secret", async (string id, IFactoryStore s, ISecretStore secrets, CancellationToken ct) =>
        {
            var repo = await s.GetRepositoryAsync(id, ct);
            if (repo == null) return Results.NotFound();
            var webhookSecret = GitHubWebhook.NewSecret();
            await secrets.SetAsync(repo.WebhookSecretName, webhookSecret, ct);
            return Results.Ok(new { webhookSecret });
        });
        api.MapPost("/repositories/{id}/test", async (string id, IFactoryStore s, ISecretStore secrets, IHttpClientFactory http, CancellationToken ct) =>
        {
            var repo = await s.GetRepositoryAsync(id, ct);
            if (repo == null) return Results.NotFound();
            var pat = await secrets.GetAsync(repo.PatSecretName, ct);
            if (pat == null) return Results.Ok(new { ok = false, message = "No token configured." });
            using var client = http.CreateClient();
            using var req = new HttpRequestMessage(HttpMethod.Get, $"https://api.github.com/repos/{repo.FullName}");
            req.Headers.Authorization = new("Bearer", pat);
            req.Headers.UserAgent.ParseAdd("dark-factory/1.0");
            using var res = await client.SendAsync(req, ct);
            return Results.Ok(new { ok = res.IsSuccessStatusCode, message = res.IsSuccessStatusCode ? "Token can access the repository." : $"GitHub returned {(int)res.StatusCode}." });
        });
        api.MapPost("/repositories/{id}/agents/preview", async (string id, AgentPublishRequest r, IFactoryStore s, IAgentPublisher publisher, CancellationToken ct) =>
        {
            var repo = await s.GetRepositoryAsync(id, ct);
            if (repo == null) return Results.NotFound();
            if (!repo.HasPat) return Results.BadRequest(new { error = "Add a GitHub token for this repository first." });
            var workflow = await Workflows.ResolveAsync(s, r.WorkflowId, ct);
            if (workflow == null) return Results.BadRequest(new { error = "Unknown workflow." });
            try
            {
                var files = await PlanExportAsync(repo, workflow, s, publisher, ct);
                return Results.Ok(new { workflowId = workflow.Id, workflowName = workflow.Name, files });
            }
            catch (AgentPublishException e) { return Results.Json(new { error = e.Message }, statusCode: StatusCodes.Status502BadGateway); }
        });
        api.MapPost("/repositories/{id}/agents/publish", async (string id, AgentPublishRequest r, IFactoryStore s, IAgentPublisher publisher, CancellationToken ct) =>
        {
            var repo = await s.GetRepositoryAsync(id, ct);
            if (repo == null) return Results.NotFound();
            if (!repo.HasPat) return Results.BadRequest(new { error = "Add a GitHub token for this repository first." });
            var workflow = await Workflows.ResolveAsync(s, r.WorkflowId, ct);
            if (workflow == null) return Results.BadRequest(new { error = "Unknown workflow." });
            try
            {
                var files = await PlanExportAsync(repo, workflow, s, publisher, ct);
                var changed = files.Where(f => f.Status is AgentExport.Create or AgentExport.Update).ToList();
                if (changed.Count == 0) return Results.Conflict(new { error = "The repository already has the latest version of these agents.", code = "up-to-date" });
                var slug = new string(workflow.Id.ToLowerInvariant().Select(c => char.IsAsciiLetterOrDigit(c) ? c : '-').ToArray()).Trim('-');
                var branch = $"dark-factory/agents-{(slug.Length > 0 ? slug : "workflow")}-{DateTime.UtcNow:yyyyMMddHHmmss}";
                var url = await publisher.OpenPullRequestAsync(repo, branch, changed,
                    $"Dark Factory agents: {workflow.Name}", AgentExport.PullRequestBody(workflow, changed), ct);
                return Results.Ok(new { pullRequestUrl = url, branch, files });
            }
            catch (AgentPublishException e) { return Results.Json(new { error = e.Message }, statusCode: StatusCodes.Status502BadGateway); }
        });
        api.MapDelete("/repositories/{id}", async (string id, IFactoryStore s, ISecretStore secrets, CancellationToken ct) =>
        {
            if (await s.GetRepositoryAsync(id, ct) is { } repo)
            {
                await secrets.DeleteAsync(repo.PatSecretName, ct);
                await secrets.DeleteAsync(repo.WebhookSecretName, ct);
                await s.DeleteRepositoryAsync(id, ct);
            }
            return Results.NoContent();
        });

        // Sessions
        api.MapGet("/sessions", async (int? take, IFactoryStore s, CancellationToken ct) =>
        {
            var sessions = await s.ListSessionsAsync(Math.Clamp(take ?? 50, 1, 200), ct);
            // The board only needs the totals; the per-attempt records are served by /usage.
            foreach (var x in sessions)
            {
                x.UsageTotals ??= x.Usage.Count > 0 ? UsageReport.Sum(x.Usage) : null;
                x.Usage = [];
            }
            return sessions;
        });
        api.MapGet("/sessions/{id}", async (string id, IFactoryStore s, CancellationToken ct) =>
            await s.GetSessionAsync(id, ct) is { } x ? Results.Ok(x) : Results.NotFound());
        api.MapGet("/sessions/{id}/usage", async (string id, IFactoryStore s, CancellationToken ct) =>
            await s.GetSessionAsync(id, ct) is { } x ? Results.Ok(UsageReport.Build(x)) : Results.NotFound());
        api.MapPost("/sessions", async (CreateSessionRequest r, HttpContext ctx, IFactoryStore s, CancellationToken ct) =>
        {
            if (string.IsNullOrWhiteSpace(r.Title)) return Results.BadRequest(new { error = "Title is required." });
            var repo = await s.GetRepositoryAsync(r.RepositoryId ?? "", ct);
            if (repo == null) return Results.BadRequest(new { error = "Unknown repository." });
            if (!repo.HasPat) return Results.BadRequest(new { error = "Configure a GitHub token for this repository first." });
            var workflow = await Workflows.ResolveAsync(s, r.WorkflowId, ct);
            if (workflow == null) return Results.BadRequest(new { error = "Unknown workflow." });
            if (Workflows.Blocker(workflow, await s.ListAgentsAsync(ct)) is { } broken)
                return Results.BadRequest(new { error = broken, code = "workflow-invalid" });
            var session = await Sessions.CreateAsync(s, repo, r.Title.Trim(), $"{r.Title.Trim()}\n\n{r.Description}", null, User(ctx), ct, r.WorkflowId);
            return Results.Created($"/api/sessions/{session.Id}", session);
        });
        api.MapPut("/sessions/{id}/workflow", async (string id, WorkflowChoice r, HttpContext ctx, IFactoryStore s, CancellationToken ct) =>
        {
            var session = await s.GetSessionAsync(id, ct);
            if (session == null) return Results.NotFound();
            var workflow = await Workflows.ResolveAsync(s, r.WorkflowId, ct);
            if (workflow == null || string.IsNullOrWhiteSpace(r.WorkflowId)) return Results.BadRequest(new { error = "Unknown workflow." });
            if (Workflows.Blocker(workflow, await s.ListAgentsAsync(ct)) is { } broken)
                return Results.BadRequest(new { error = broken, code = "workflow-invalid" });
            if (!await Sessions.ChangeWorkflowAsync(s, session, workflow, User(ctx), ct))
                return Results.Conflict(new { error = "The workflow can only change before Play." });
            return Results.Ok(session);
        });
        api.MapPost("/sessions/{id}/start", async (string id, HttpContext ctx, IFactoryStore s, IRunQueue q, GitHubUserTokens tokens,
            CancellationToken ct) =>
        {
            var session = await s.GetSessionAsync(id, ct);
            if (session == null) return Results.NotFound();
            if (session.Status != SessionStatus.NotStarted) return Results.Conflict(new { error = "This session has already started." });
            if (Workflows.Blocker(Workflows.FromSession(session), await s.ListAgentsAsync(ct)) is { } broken)
                return Results.BadRequest(new { error = broken, code = "workflow-invalid" });
            var copilotAgents = await Sessions.CopilotAgentsAsync(s, session, ct);
            if (copilotAgents.Count > 0 && await tokens.GetConnectionAsync(OwnerId(ctx), ct) == null)
                return Results.BadRequest(new
                {
                    error = $"{string.Join(", ", copilotAgents)} {(copilotAgents.Count == 1 ? "runs" : "run")} on GitHub Copilot with the account of whoever presses Play. Connect GitHub first.",
                    code = "github-not-connected",
                });
            if (!await Sessions.StartAsync(s, q, session, User(ctx), OwnerId(ctx), ct))
                return Results.Conflict(new { error = "This session has already started." });
            return Results.Accepted($"/api/sessions/{id}", await s.GetSessionAsync(id, ct));
        });
        api.MapPost("/sessions/{id}/reply", async (string id, ReplyRequest r, IFactoryStore s, IRunQueue q, CancellationToken ct) =>
        {
            var session = await s.GetSessionAsync(id, ct);
            if (session?.Pending == null) return Results.Conflict(new { error = "Nothing is waiting for a reply." });
            if (r.InteractionId != null && r.InteractionId != session.Pending.Id) return Results.Conflict(new { error = "This question was already answered." });
            if (session.Pending.Kind == "question" && string.IsNullOrWhiteSpace(r.Text)) return Results.BadRequest(new { error = "Reply text is required." });
            var text = (r.Text ?? "").Trim();
            await q.EnqueueAsync(new RunMessage
            {
                SessionId = id, Kind = "resume", InteractionId = session.Pending.Id,
                Reply = text.Length > 4000 ? text[..4000] : text, Approved = r.Approved,
            }, ct);
            return Results.Accepted();
        });
        api.MapPost("/sessions/{id}/cancel", async (string id, IFactoryStore s, CancellationToken ct) =>
        {
            var session = await s.GetSessionAsync(id, ct);
            if (session == null) return Results.NotFound();
            await s.RequestCancelAsync(id, ct);
            var control = await s.GetControlAsync(id, ct);
            if (control.LeaseUntil is null || control.LeaseUntil < DateTimeOffset.UtcNow)
            {
                session.Status = SessionStatus.Cancelled;
                session.Pending = null;
                await s.UpsertSessionAsync(session, ct);
            }
            return Results.Accepted();
        });
        api.MapPost("/sessions/{id}/retry", async (string id, RetryRequest? r, IFactoryStore s, IRunQueue q, CancellationToken ct) =>
        {
            var session = await s.GetSessionAsync(id, ct);
            if (session == null) return Results.NotFound();
            if (session.Status == SessionStatus.Running && session.Pending == null)
            {
                // A run that lost its worker (no lease) can be resumed; a live one cannot be started twice.
                if ((await s.GetControlAsync(id, ct)).LeaseUntil > DateTimeOffset.UtcNow)
                    return Results.Conflict(new { error = "A worker is still running this session. Try again later if nothing changes." });
            }
            else if (session.Status != SessionStatus.Failed)
                return Results.Conflict(new { error = "Only failed or stalled sessions can be retried." });
            await q.EnqueueAsync(new RunMessage { SessionId = id, Kind = "continue", Reply = r?.Note }, ct);
            return Results.Accepted();
        });
        api.MapGet("/sessions/{id}/events", async (string id, IFactoryStore s, CancellationToken ct) => await s.ListEventsAsync(id, ct));
        api.MapGet("/sessions/{id}/artifacts", async (string id, IFactoryStore s, CancellationToken ct) =>
            (await s.ListArtifactsAsync(id, ct)).Select(a => new { a.Path, a.Agent, a.UpdatedAt, size = a.Content.Length }));
        api.MapGet("/sessions/{id}/artifact", async (string id, string path, IFactoryStore s, CancellationToken ct) =>
            await s.GetArtifactAsync(id, path, ct) is { } a ? Results.Text(a.Content, "text/plain; charset=utf-8") : Results.NotFound());
    }

    public static string User(HttpContext ctx) =>
        ctx.Request.Headers["X-MS-CLIENT-PRINCIPAL-NAME"].FirstOrDefault() ?? "local";

    /// <summary>Stable Entra object id from Easy Auth; "local" when sign-in is disabled.</summary>
    public static string OwnerId(HttpContext ctx) =>
        ctx.Request.Headers["X-MS-CLIENT-PRINCIPAL-ID"].FirstOrDefault() is { Length: > 0 } id ? id : "local";

    public static string? Validate(AgentDefinition a, FactoryOptions o)
    {
        if (!AgentId().IsMatch(a.Id ?? "")) return "Id must be lowercase kebab-case.";
        if (string.IsNullOrWhiteSpace(a.Name)) return "Name is required.";
        if (string.IsNullOrWhiteSpace(a.Prompt)) return "Prompt is required.";
        a.Provider = string.IsNullOrWhiteSpace(a.Provider) ? ModelProviders.Foundry : a.Provider.Trim().ToLowerInvariant();
        if (a.Provider == ModelProviders.Copilot)
        {
            if (!o.CopilotEnabled) return "GitHub Copilot is not configured for this factory.";
            if (!string.IsNullOrEmpty(a.Model) && !CopilotModel().IsMatch(a.Model)) return $"Invalid model id '{a.Model}'.";
            a.ReasoningEffort = string.IsNullOrWhiteSpace(a.ReasoningEffort) ? null : a.ReasoningEffort.Trim().ToLowerInvariant();
            if (a.ReasoningEffort != null && !ModelProviders.ReasoningEfforts.Contains(a.ReasoningEffort))
                return $"Reasoning effort must be one of {string.Join(", ", ModelProviders.ReasoningEfforts)}.";
        }
        else if (a.Provider != ModelProviders.Foundry) return $"Unknown provider '{a.Provider}'.";
        else if (!string.IsNullOrEmpty(a.Model) && o.Models.Count > 0 && !o.Models.Contains(a.Model)) return $"Unknown model '{a.Model}'.";
        if (a.Provider == ModelProviders.Foundry) a.ReasoningEffort = null;
        if (a.Temperature is < 0 or > 2) return "Temperature must be between 0 and 2.";
        if (a.MaxOutputTokens is < 1 or > 128_000) return "Max output tokens must be between 1 and 128000.";
        if (a.Prompt.Length > 100_000) return "Prompt is too long.";
        return null;
    }

    private static bool IsGitHubName(string? v) => !string.IsNullOrWhiteSpace(v) && GitHubName().IsMatch(v);

    private static async Task<List<AgentExportFile>> PlanExportAsync(RepositoryConfig repo, PipelineDefinition workflow,
        IFactoryStore s, IAgentPublisher publisher, CancellationToken ct)
    {
        var paths = workflow.Steps.Select(x => AgentExport.PathFor(x.AgentId)).Distinct();
        return AgentExport.Plan(workflow, await s.ListAgentsAsync(ct), await publisher.ReadAsync(repo, paths, ct));
    }

    [GeneratedRegex("^[a-z0-9]+(-[a-z0-9]+)*$")]
    private static partial Regex AgentId();

    [GeneratedRegex(@"^[A-Za-z0-9_.-]{1,100}$")]
    private static partial Regex GitHubName();

    [GeneratedRegex(@"^[A-Za-z0-9_.:/-]{1,100}$")]
    private static partial Regex CopilotModel();
}
