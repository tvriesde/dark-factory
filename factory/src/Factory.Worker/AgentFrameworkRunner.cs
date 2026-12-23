using System.ClientModel.Primitives;
using System.ComponentModel;
using System.Diagnostics;
using Azure.Core;
using Factory.Core;
using Microsoft.Agents.AI;
using Microsoft.Extensions.AI;
using OpenAI;
using OpenAI.Responses;

namespace Factory.Worker;

/// <summary>Runs a factory agent with Microsoft Agent Framework against a Foundry model deployment.</summary>
public sealed partial class AgentFrameworkRunner(
    FactoryOptions options, TokenCredential credential, IFactoryStore store, ILogger<AgentFrameworkRunner> logger) : IAgentRunner
{
    private const int MaxArtifactChars = 200_000;
    private readonly OpenAIClient _client = CreateClient(options.FoundryEndpoint, credential);

    /// <summary>OpenAI SDK against Foundry's v1 endpoint with Entra auth; avoids the Azure.AI.OpenAI wrapper, which lags the OpenAI SDK.</summary>
    public static OpenAIClient CreateClient(string foundryEndpoint, TokenCredential credential, PipelineTransport? transport = null)
    {
        var clientOptions = new OpenAIClientOptions { Endpoint = new Uri(foundryEndpoint.TrimEnd('/') + "/openai/v1/") };
        if (transport != null) clientOptions.Transport = transport;
        return new(new BearerTokenPolicy(credential, "https://cognitiveservices.azure.com/.default"), clientOptions);
    }

    /// <summary>Uses the Responses API: chat completions rejects function tools combined with reasoning on gpt-6.x models.</summary>
    public static AIAgent CreateAgent(OpenAIClient client, string model, ChatClientAgentOptions agentOptions) =>
        client.GetResponsesClient().AsAIAgent(agentOptions, model);

    public async Task<AgentTurnResult> RunAsync(AgentTurn turn, McpToolSet mcp, CancellationToken ct)
    {
        var def = turn.Agent;
        var result = new AgentTurnResult();
        var sessionId = turn.Session.Id;

        var tools = await BuildToolsAsync(turn, result, mcp, store, ct);

        var model = string.IsNullOrWhiteSpace(def.Model) ? options.DefaultModel : def.Model;
        var chatOptions = new ChatOptions
        {
            Instructions = turn.Instructions,
            Temperature = def.Temperature is { } temp ? (float)temp : null,
            MaxOutputTokens = def.MaxOutputTokens,
            Tools = [.. tools],
        };
        AIAgent agent = CreateAgent(_client, model, new ChatClientAgentOptions
        {
            Id = def.Id,
            Name = def.Name,
            Description = def.Description,
            ChatOptions = chatOptions,
        });
        var traced = new OpenTelemetryAgent(agent, FactoryTelemetry.AgentSourceName) { EnableSensitiveData = options.TraceSensitiveData };

        var checkpoint = await store.GetCheckpointAsync(sessionId, def.Id, ct);
        AgentSession thread;
        try
        {
            thread = checkpoint is { State.ValueKind: System.Text.Json.JsonValueKind.Object }
                ? await traced.DeserializeSessionAsync(checkpoint.State, cancellationToken: ct)
                : await traced.CreateSessionAsync(ct);
        }
        catch (Exception e) when (e is not OperationCanceledException)
        {
            logger.LogWarning(e, "Could not restore checkpoint for {Session}/{Agent}; starting a fresh thread", sessionId, def.Id);
            thread = await traced.CreateSessionAsync(ct);
        }

        Activity.Current?.SetTag("gen_ai.request.model", model);
        var response = await traced.RunAsync(turn.Input, thread, cancellationToken: ct);
        result.Text = response.Text ?? "";
        if (response.Usage is { } u)
            turn.Usage.Add(ModelProviders.Foundry, model, null, u.InputTokenCount, u.OutputTokenCount, u.ReasoningTokenCount,
                u.CachedInputTokenCount, u.TotalTokenCount);

        var state = await traced.SerializeSessionAsync(thread, cancellationToken: ct);
        await store.UpsertCheckpointAsync(new Checkpoint { SessionId = sessionId, AgentId = def.Id, State = state }, ct);
        return result;
    }

    /// <summary>The factory tools plus the agent's allowed MCP tools; shared by every model provider.</summary>
    internal static async Task<List<AIFunction>> BuildToolsAsync(AgentTurn turn, AgentTurnResult result, McpToolSet mcp, IFactoryStore store, CancellationToken ct)
    {
        var allowed = AgentMarkdown.EffectiveTools(turn.Agent.Id, turn.Agent.Tools);
        var tools = FactoryTools(turn, result, store, ct)
            .Where(t => AgentMarkdown.IsToolAllowed(allowed, "factory", t.Name) || t.Name == "read_artifact").ToList();
        foreach (var t in await mcp.GetToolsAsync(allowed, ct))
            tools.Add(new LoggingFunction(t, e => store.AddEventAsync(Event(turn, EventTypes.Tool, e), ct)));
        return tools;
    }

    private static IEnumerable<AIFunction> FactoryTools(AgentTurn turn, AgentTurnResult result, IFactoryStore store, CancellationToken ct)
    {
        yield return AIFunctionFactory.Create(
            [Description("Save or overwrite a repository file produced by you, e.g. use-case/<slug>/requirements.md. The factory makes it immediately available in the session preview and commits it to the work branch after your turn.")]
            async (string path, string content) =>
            {
                var error = ValidateArtifactPath(path, turn.Session.Slug);
                if (error != null) return error;
                if (AgentRoles.IsDeployment(turn.Agent) && !SessionLogPath().IsMatch(path.Replace('\\', '/').TrimStart('/')))
                    return "Rejected: Deployment may only save the session log use-case/<slug>/sessions/issue-<n>.jsonl; it must not change verified files.";
                if (content.Length > MaxArtifactChars) return $"Rejected: content exceeds {MaxArtifactChars} characters.";
                var normalizedPath = path.Replace('\\', '/').TrimStart('/');
                result.Artifacts[normalizedPath] = content;
                turn.Session.Slug ??= normalizedPath.Split('/')[1];
                if (!turn.Session.Artifacts.Contains(normalizedPath))
                    turn.Session.Artifacts.Add(normalizedPath);
                await store.UpsertArtifactAsync(new Artifact
                {
                    SessionId = turn.Session.Id,
                    Path = normalizedPath,
                    Content = content,
                    Agent = turn.Agent.Id,
                }, ct);
                await store.UpsertSessionAsync(turn.Session, ct);
                return $"Saved {path}.";
            }, "save_artifact");

        yield return AIFunctionFactory.Create(
            [Description("Read a file saved earlier in this session by any agent (repository-relative path).")]
            async (string path) =>
            {
                if (result.Artifacts.TryGetValue(path.TrimStart('/'), out var pending)) return pending;
                var a = await store.GetArtifactAsync(turn.Session.Id, path.TrimStart('/'));
                return a?.Content ?? $"No artifact at {path}. Known: {string.Join(", ", turn.Session.Artifacts)}";
            }, "read_artifact");

        yield return AIFunctionFactory.Create(
            [Description("Ask the human maintainer a question or for a decision. Call once, then end your turn; the answer arrives as your next message.")]
            (string question) =>
            {
                result.Question = question;
                return "Question recorded. End your turn now with a one-line note that you are waiting for the maintainer.";
            }, "ask_user");

        yield return AIFunctionFactory.Create(
            [Description("Report that you cannot complete your task (missing input, failed checks, out of scope). Then end your turn.")]
            (string reason) =>
            {
                result.Blocked = reason;
                return "Blocker recorded. End your turn now.";
            }, "report_blocked");

        yield return AIFunctionFactory.Create(
            [Description("Coordinator only: send the work to a specific pipeline agent next, with instructions for it.")]
            (string agentId, string instructions) =>
            {
                if (!turn.RoutableAgents.Contains(agentId))
                    return $"Unknown agent '{agentId}'. Choose one of: {string.Join(", ", turn.RoutableAgents)}.";
                result.RouteTo = agentId;
                result.RouteInstructions = instructions;
                return $"Routed to {agentId}. End your turn now.";
            }, "route_to");

        yield return AIFunctionFactory.Create(
            [Description("Verifier only: record the verification verdict for the implementation as it is now. Call once after writing verification.md, then end your turn. " +
                         "verdict is pass, fail, or blocked. List every unresolved failure in findings with the criterion id, severity, exact reproduction steps, expected and actual result; findings must be empty only for pass.")]
            (string verdict, string summary, VerificationFinding[]? findings = null) =>
            {
                verdict = (verdict ?? "").Trim().ToLowerInvariant();
                if (verdict is not ("pass" or "fail" or "blocked")) return "Rejected: verdict must be pass, fail, or blocked.";
                var list = (findings ?? []).Where(f => !string.IsNullOrWhiteSpace(f.Criterion) || !string.IsNullOrWhiteSpace(f.Actual)).ToList();
                if (verdict == "pass" && list.Count > 0) return "Rejected: a pass cannot have open findings. Report fail, or remove fixed findings.";
                if (verdict != "pass" && list.Count == 0) return "Rejected: list each failed or unverified criterion as a finding with reproduction steps.";
                result.Verification = new VerificationState { Verdict = verdict, Summary = summary ?? "", AgentId = turn.Agent.Id, Findings = list };
                return $"Verification recorded ({verdict}, {list.Count} open findings). End your turn now.";
            }, "report_verification");

        yield return AIFunctionFactory.Create(
            [Description("Product Manager only, during a delivery review: record ship or hold for the implementation as it is now, after updating scope.md. " +
                         "Ship only when verification.md passes, every must-have is met, and core-flow evidence exists. reason states why.")]
            (string decision, string reason) =>
            {
                decision = (decision ?? "").Trim().ToLowerInvariant();
                if (decision is not ("ship" or "hold")) return "Rejected: decision must be ship or hold.";
                if (string.IsNullOrWhiteSpace(reason)) return "Rejected: give the reason for the decision.";
                result.Delivery = new DeliveryDecision { Decision = decision, Reason = reason.Trim(), AgentId = turn.Agent.Id };
                return $"Delivery decision recorded ({decision}). End your turn now.";
            }, "report_delivery_decision");
    }

    [System.Text.RegularExpressions.GeneratedRegex(@"^use-case/[a-z0-9]+(?:-[a-z0-9]+)*/sessions/issue-\d+\.jsonl$")]
    private static partial System.Text.RegularExpressions.Regex SessionLogPath();

    public static string? ValidateArtifactPath(string path, string? slug)
    {
        var p = path.Replace('\\', '/').TrimStart('/');
        if (p.Contains("..") || p.Contains("//") || !p.StartsWith("use-case/", StringComparison.Ordinal))
            return "Rejected: path must be repository-relative under use-case/<slug>/ without '..'.";
        var parts = p.Split('/');
        if (parts.Length < 3 || !System.Text.RegularExpressions.Regex.IsMatch(parts[1], "^[a-z0-9]+(-[a-z0-9]+)*$"))
            return "Rejected: use use-case/<lowercase-kebab-slug>/<file>.";
        if (slug != null && parts[1] != slug)
            return $"Rejected: this session works only in use-case/{slug}/.";
        return null;
    }

    private static SessionEvent Event(AgentTurn turn, string type, string text) => new()
    {
        SessionId = turn.Session.Id, Agent = turn.Agent.Id, Type = type, Text = text,
        TraceId = Activity.Current?.TraceId.ToString(),
    };

    private sealed class LoggingFunction(AIFunction inner, Func<string, Task> log) : DelegatingAIFunction(inner)
    {
        protected override async ValueTask<object?> InvokeCoreAsync(AIFunctionArguments arguments, CancellationToken cancellationToken)
        {
            try
            {
                var r = await base.InvokeCoreAsync(arguments, cancellationToken);
                await log($"{Name} ok");
                return r;
            }
            catch (Exception e) when (e is not OperationCanceledException)
            {
                await log($"{Name} failed: {e.Message}");
                throw;
            }
        }
    }
}
