using Factory.Core;

namespace Factory.Web;

/// <summary>Sample data for FACTORY_DEV_INMEMORY so the UI can be explored without Azure.</summary>
public static class DevData
{
    public static async Task SeedAsync(IFactoryStore store, ISecretStore secrets)
    {
        var repo = new RepositoryConfig
        {
            Id = RepositoryConfig.MakeId("contoso", "prototypes"), Owner = "contoso", Name = "prototypes", HasPat = true,
            PatSecretName = SecretNames.Pat("contoso--prototypes"), WebhookSecretName = SecretNames.Webhook("contoso--prototypes"),
        };
        await store.UpsertRepositoryAsync(repo);
        await secrets.SetAsync(repo.WebhookSecretName, "dev-secret");
        var pipeline = await Workflows.GetDefaultAsync(store) ?? new PipelineDefinition();
        if (pipeline.Steps.Count > 2)
            await store.UpsertPipelineAsync(new PipelineDefinition
            {
                Id = "quick-prototype", Name = "Quick prototype", Description = "Skip analysis and design: brief, build and test.",
                Steps = [pipeline.Steps[0], .. pipeline.Steps.Where(s => s.AgentId is "developer" or "tester")
                    .Select(s => new PipelineStep { AgentId = s.AgentId })],
            });

        var samples = new (string Title, int Step, SessionStatus Status, StepStatus Current, string? Pending)[]
        {
            ("Supplier invoice intake", 0, SessionStatus.NotStarted, StepStatus.Idle, null),
            ("Expense claim submission", 6, SessionStatus.Running, StepStatus.Running, null),
            ("Vendor onboarding checklist", 3, SessionStatus.Waiting, StepStatus.Waiting, "approval"),
            ("Room booking for hybrid teams", 0, SessionStatus.Waiting, StepStatus.Waiting, "question"),
            ("Leave request with manager approval", 8, SessionStatus.Done, StepStatus.Done, null),
            ("Asset return flow", 5, SessionStatus.Failed, StepStatus.Failed, null),
            ("Pocket block puzzle", 6, SessionStatus.Waiting, StepStatus.Waiting, "findings"),
        };
        var minutes = 0;
        foreach (var x in samples)
        {
            var s = new FactorySession
            {
                Title = x.Title, Request = $"{x.Title}\n\nDemo request.", RepositoryId = repo.Id, Pipeline = pipeline.Steps,
                WorkflowId = pipeline.Id, WorkflowName = pipeline.Name,
                Status = x.Status, StepIndex = Math.Min(x.Step, pipeline.Steps.Count - 1), CreatedBy = "demo",
                CreatedAt = DateTimeOffset.UtcNow.AddMinutes(-(minutes += 17)), Slug = Slugify(x.Title),
            };
            if (x.Status == SessionStatus.NotStarted)
            {
                // Arrived from a GitHub issue and waits for someone to press Play.
                s.Slug = null;
                s.IssueNumber = 42;
                s.CreatedBy = "github:octocat";
            }
            s.Branch = $"factory/{s.Id}";
            for (var i = 0; i < pipeline.Steps.Count; i++)
                s.Steps[pipeline.Steps[i].AgentId] = i < s.StepIndex || x.Status == SessionStatus.Done ? StepStatus.Done
                    : i == s.StepIndex ? x.Current : StepStatus.Idle;
            if (x.Status == SessionStatus.Failed) s.Error = "Model deployment returned 429 (rate limited).";
            if (x.Pending == "findings" && s.CurrentAgentId is { } tester)
            {
                // Tester ran out of fix rounds and asks whether to accept what remains.
                s.VerificationRounds = 4;
                s.Verification = new VerificationState
                {
                    Verdict = "fail", AgentId = tester, Summary = "21 of 23 criteria pass; two keyboard and no-JavaScript issues remain.",
                    Findings =
                    [
                        new() { Criterion = "PBP-16 Pause", Severity = "medium", Steps = "Start a game, focus Pause, press Space.",
                            Expected = "The focused Pause button pauses the game.", Actual = "The piece hard-drops and the game keeps running." },
                        new() { Criterion = "PBP-21 No JavaScript", Severity = "medium", Steps = "Disable JavaScript and reload the page.",
                            Expected = "Game controls are hidden or disabled.", Actual = "Start and movement buttons look enabled and do nothing." },
                    ],
                };
                s.Pending = new PendingInteraction
                {
                    Kind = "approval", AgentId = tester, Purpose = PendingInteraction.Purposes.AcceptFindings,
                    Text = "Verification still reports fail after 4 round(s). Accept these findings as known issues, or request more fixes. Accepting does not start Deployment: the Tester then retests the current implementation and must report pass, and the Product Manager must decide ship for that same implementation.",
                };
            }
            else if (x.Pending != null && s.CurrentAgentId is { } agent)
                s.Pending = new PendingInteraction
                {
                    Kind = x.Pending, AgentId = agent,
                    Text = x.Pending == "approval" ? "Scope is ready for review: 3 must-have flows, out of scope: payroll integration. Approve?"
                        : "Should bookings be limited to the user's own floor, or across all buildings?",
                };
            await store.UpsertSessionAsync(s);
            await store.AddEventAsync(new() { SessionId = s.Id, Agent = "maintainer", Type = EventTypes.Start, Text = s.Request, Ts = s.CreatedAt });
            if (x.Status == SessionStatus.NotStarted) continue;
            var ts = s.CreatedAt;
            var completed = x.Status == SessionStatus.Done ? pipeline.Steps.Count : s.StepIndex;
            for (var i = 0; i <= Math.Min(completed, pipeline.Steps.Count - 1); i++)
            {
                var step = pipeline.Steps[i];
                await store.AddEventAsync(new() { SessionId = s.Id, Agent = "factory", Type = EventTypes.Handoff, To = step.AgentId,
                    Text = $"Perform your role as {step.AgentId} for this session.", Ts = ts = ts.AddSeconds(20) });
                if (i == completed) break;
                await store.AddEventAsync(new() { SessionId = s.Id, Agent = step.AgentId, Type = EventTypes.Artifact,
                    Text = $"Committed use-case/{s.Slug}/{step.AgentId}.md", Ts = ts = ts.AddSeconds(70) });
                await store.AddEventAsync(new() { SessionId = s.Id, Agent = step.AgentId, Type = EventTypes.Summary,
                    Text = $"{step.AgentId} finished; see use-case/{s.Slug}/{step.AgentId}.md.", Ts = ts = ts.AddSeconds(5) });
                if (step.Gate != GateKind.None)
                {
                    await store.AddEventAsync(new() { SessionId = s.Id, Agent = step.AgentId, Type = EventTypes.Decision, To = "maintainer",
                        Text = "Ready for review. Approve?", Outcome = "awaiting-approval", Ts = ts = ts.AddSeconds(2) });
                    await store.AddEventAsync(new() { SessionId = s.Id, Agent = "maintainer", Type = EventTypes.Decision, To = step.AgentId,
                        Text = "Approved. Looks good.", Ts = ts = ts.AddMinutes(3) });
                }
            }
            if (x.Status == SessionStatus.Done)
                await store.AddEventAsync(new() { SessionId = s.Id, Agent = "factory", Type = EventTypes.End, Text = "Done.", Outcome = "done", Ts = ts.AddSeconds(10) });
            if (x.Status == SessionStatus.Failed)
                await store.AddEventAsync(new() { SessionId = s.Id, Agent = s.CurrentAgentId ?? "factory", Type = EventTypes.Error, Text = s.Error!, Outcome = "failed", Ts = ts.AddSeconds(30) });
            if (s.Pending != null)
                await store.AddEventAsync(new() { SessionId = s.Id, Agent = s.Pending.AgentId, Type = s.Pending.Kind == "approval" ? EventTypes.Decision : EventTypes.Question,
                    Text = s.Pending.Text, To = "maintainer", Outcome = s.Pending.Kind == "approval" ? "awaiting-approval" : null });
            await store.UpsertArtifactAsync(new Artifact
            {
                SessionId = s.Id, Path = $"use-case/{s.Slug}/brief.md", Id = Artifact.MakeId($"use-case/{s.Slug}/brief.md"), Agent = "triage",
                Content = $"# {s.Title}\n\nDemo brief.",
            });
            await store.UpsertArtifactAsync(new Artifact
            {
                SessionId = s.Id, Path = $"use-case/{s.Slug}/index.html", Id = Artifact.MakeId($"use-case/{s.Slug}/index.html"), Agent = "developer",
                Content = $"<!doctype html><title>{s.Title}</title><h1>{s.Title}</h1><p>Demo prototype.</p>",
            });
            s.Artifacts = [$"use-case/{s.Slug}/brief.md", $"use-case/{s.Slug}/index.html"];
            s.Usage = DemoUsage(s, pipeline, completed);
            s.UsageTotals = s.Usage.Count > 0 ? UsageReport.Sum(s.Usage) : null;
            await store.UpsertSessionAsync(s);
        }
    }

    /// <summary>Illustrative usage: alternating Foundry and Copilot agents, one revision, and one call without reported credits.</summary>
    private static List<UsageRecord> DemoUsage(FactorySession s, PipelineDefinition pipeline, int completed)
    {
        var list = new List<UsageRecord>();
        var ts = s.CreatedAt;
        var seed = s.Title.Length;
        for (var i = 0; i <= Math.Min(completed, pipeline.Steps.Count - 1); i++)
        {
            var agent = pipeline.Steps[i].AgentId;
            var copilot = i % 2 == 1;
            var attempts = s.Title.StartsWith("Leave") && i == 2 ? 2 : 1;
            for (var a = 1; a <= attempts; a++)
            {
                long input = 6_000 + (seed * 137 + i * 911 + a * 53) % 9_000, output = 900 + (seed * 71 + i * 313) % 2_400;
                var outcome = i == completed && s.Status == SessionStatus.Failed ? "failed"
                    : i == completed && s.Pending != null ? (s.Pending.Kind == "approval" ? "done" : "question") : "done";
                var r = new UsageRecord
                {
                    AgentId = agent, Attempt = a, Reason = a > 1 ? "revision" : "run", Outcome = outcome,
                    Provider = copilot ? ModelProviders.Copilot : ModelProviders.Foundry,
                    Model = copilot ? (i % 4 == 1 ? "claude-sonnet-4.5" : "gpt-5") : "gpt-5-mini",
                    ReasoningEffort = copilot ? "medium" : null,
                    Calls = copilot ? 3 + i % 4 : 1, InputTokens = input, OutputTokens = output, TotalTokens = input + output,
                    CacheReadTokens = copilot ? input / 3 : null,
                    StartedAt = ts = ts.AddSeconds(90), DurationMs = 40_000 + i * 7_000,
                };
                if (copilot)
                {
                    var unreported = s.Title.StartsWith("Asset") && i == completed;
                    r.NanoAiu = unreported ? null : (input + output * 4) * 90_000;
                    r.CreditsStatus = unreported ? CreditsStatus.Unavailable : CreditsStatus.Complete;
                }
                list.Add(r);
            }
        }
        return list;
    }

    private static string Slugify(string title) =>
        string.Join('-', title.ToLowerInvariant().Split(' ', StringSplitOptions.RemoveEmptyEntries).Select(w => new string(w.Where(char.IsLetterOrDigit).ToArray())));
}
