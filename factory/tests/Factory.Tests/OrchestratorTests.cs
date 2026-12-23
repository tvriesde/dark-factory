using Factory.Core;
using Factory.Worker;
using Microsoft.Extensions.AI;
using Microsoft.Extensions.Logging.Abstractions;

namespace Factory.Tests;

public class OrchestratorTests
{
    private sealed class ScriptedRunner : IAgentRunner
    {
        private readonly Dictionary<string, Queue<Func<AgentTurn, AgentTurnResult>>> _scripts = [];
        public List<(string Agent, string Input)> Calls { get; } = [];

        public ScriptedRunner On(string agent, Func<AgentTurn, AgentTurnResult> step)
        {
            if (!_scripts.TryGetValue(agent, out var q)) _scripts[agent] = q = new();
            q.Enqueue(step);
            return this;
        }

        public Task<AgentTurnResult> RunAsync(AgentTurn turn, McpToolSet tools, CancellationToken ct)
        {
            Calls.Add((turn.Agent.Id, turn.Input));
            var result = _scripts.TryGetValue(turn.Agent.Id, out var q) && q.Count > 0
                ? q.Dequeue()(turn)
                : new AgentTurnResult { Text = $"{turn.Agent.Id} done" };
            return Task.FromResult(result);
        }
    }

    private sealed class FakeRepoWriter : IRepoWriter
    {
        public List<string> Commits { get; } = [];
        public Task EnsureBranchAsync(RepositoryConfig repo, string branch, CancellationToken ct) => Task.CompletedTask;
        public Task CommitFileAsync(RepositoryConfig repo, string branch, string path, string content, string message, CancellationToken ct)
        {
            Commits.Add($"{branch}:{path}");
            return Task.CompletedTask;
        }
    }

    private readonly InMemoryFactoryStore _store = new();
    private readonly InMemoryRunQueue _queue = new();
    private readonly ScriptedRunner _runner = new();
    private readonly FakeRepoWriter _writer = new();
    private readonly RepositoryConfig _repo = new() { Id = "o--r", Owner = "o", Name = "r", HasPat = true };

    private async Task<Orchestrator> SetupAsync(params (string Id, GateKind Gate, bool CanRoute)[] steps) =>
        await SetupAsync(new FactoryOptions { WebBaseUrl = "https://web" }, steps);

    private async Task<Orchestrator> SetupAsync(FactoryOptions options, params (string Id, GateKind Gate, bool CanRoute)[] steps)
    {
        foreach (var (id, _, canRoute) in steps)
        {
            // Mirrors the seeded Deployment agent: the role comes from the PR tool, not the id.
            List<string> tools = [.. canRoute ? ["factory:route_to"] : Array.Empty<string>(), .. id == "deployment" ? [AgentRoles.PullRequestTool] : Array.Empty<string>()];
            await _store.UpsertAgentAsync(new AgentDefinition { Id = id, Name = id, Prompt = "p", Tools = tools });
        }
        await _store.UpsertPipelineAsync(new PipelineDefinition
        {
            Steps = steps.Select(s => new PipelineStep { AgentId = s.Id, Gate = s.Gate }).ToList(),
        });
        await _store.UpsertRepositoryAsync(_repo);
        return new Orchestrator(_store, _runner, _writer, options,
            _ => McpToolSet.Empty(NullLogger.Instance), NullLogger<Orchestrator>.Instance);
    }

    private async Task<FactorySession> StartAsync(Orchestrator o)
    {
        var s = await Sessions.CreateAsync(_store, _repo, "Expense claims", "Build it", null, "me");
        Assert.True(await Sessions.StartAsync(_store, _queue, s, "me", "oid-me"));
        Assert.True(_queue.Messages.TryDequeue(out var msg));
        await o.ProcessAsync(msg!, default);
        return (await _store.GetSessionAsync(s.Id))!;
    }

    [Fact]
    public async Task New_sessions_wait_for_play_and_record_who_started_them()
    {
        await SetupAsync(("a", GateKind.None, false));
        var s = await Sessions.CreateAsync(_store, _repo, "From issue", "r", 7, "github:octo");

        Assert.Equal(SessionStatus.NotStarted, s.Status);
        Assert.Empty(_queue.Messages);

        Assert.True(await Sessions.StartAsync(_store, _queue, s, "alice@contoso.com", "oid-alice"));
        Assert.False(await Sessions.StartAsync(_store, _queue, (await _store.GetSessionAsync(s.Id))!, "bob@contoso.com", "oid-bob"));

        var started = (await _store.GetSessionAsync(s.Id))!;
        Assert.Equal((SessionStatus.Queued, "alice@contoso.com", "oid-alice"), (started.Status, started.StartedBy, started.OwnerId));
        Assert.Single(_queue.Messages);
    }

    private async Task<FactorySession> ReplyAsync(Orchestrator o, FactorySession s, string text, bool? approved = null)
    {
        await o.ProcessAsync(new RunMessage { SessionId = s.Id, Kind = "resume", InteractionId = s.Pending!.Id, Reply = text, Approved = approved }, default);
        return (await _store.GetSessionAsync(s.Id))!;
    }

    [Fact]
    public async Task Gates_pause_the_session_until_the_maintainer_approves()
    {
        var o = await SetupAsync(("a", GateKind.None, false), ("b", GateKind.ApproveAfter, false), ("c", GateKind.ApproveBefore, false));

        var s = await StartAsync(o);
        Assert.Equal(SessionStatus.Waiting, s.Status);
        Assert.Equal("b", s.Pending!.AgentId);
        Assert.Equal("approval", s.Pending.Kind);
        Assert.Equal(StepStatus.Done, s.Steps["a"]);
        Assert.Equal(StepStatus.Waiting, s.Steps["b"]);

        s = await ReplyAsync(o, s, "", approved: true);
        Assert.Equal("c", s.Pending!.AgentId);
        Assert.DoesNotContain(_runner.Calls, c => c.Agent == "c");

        s = await ReplyAsync(o, s, "", approved: true);
        Assert.Equal(SessionStatus.Done, s.Status);
        Assert.Null(s.Pending);
        Assert.All(s.Steps.Values, v => Assert.Equal(StepStatus.Done, v));
        Assert.Equal(["a", "b", "c"], _runner.Calls.Select(c => c.Agent));
    }

    [Fact]
    public async Task Saving_an_artifact_makes_it_available_to_the_preview_immediately()
    {
        var session = new FactorySession { Id = "preview-session", PreviewToken = "token" };
        var turn = new AgentTurn
        {
            Agent = new AgentDefinition { Id = "developer", Tools = ["factory:save_artifact"] },
            Session = session,
            Repository = _repo,
            Instructions = "",
            Input = "",
            RoutableAgents = [],
        };
        var functions = await AgentFrameworkRunner.BuildToolsAsync(
            turn, new AgentTurnResult(), McpToolSet.Empty(NullLogger.Instance), _store, default);
        var save = functions.Single(f => f.Name == "save_artifact");

        await save.InvokeAsync(new AIFunctionArguments
        {
            ["path"] = "use-case/pocket-block-puzzle/index.html",
            ["content"] = "<main>Preview</main>",
        });

        var artifact = await _store.GetArtifactAsync(session.Id, "use-case/pocket-block-puzzle/index.html");
        var persistedSession = await _store.GetSessionAsync(session.Id);
        Assert.Equal("<main>Preview</main>", artifact?.Content);
        Assert.Equal("pocket-block-puzzle", persistedSession?.Slug);
        Assert.Contains("use-case/pocket-block-puzzle/index.html", persistedSession!.Artifacts);
    }

    [Fact]
    public async Task Deployment_without_edit_can_append_the_session_log_but_no_other_file()
    {
        var session = new FactorySession { Id = "deploy-log", Slug = "pocket-block-puzzle" };
        var turn = new AgentTurn
        {
            Agent = new AgentDefinition { Id = "ship", Tools = [AgentRoles.PullRequestTool] },
            Session = session,
            Repository = _repo,
            Instructions = "",
            Input = "",
            RoutableAgents = [],
        };
        var result = new AgentTurnResult();
        var save = (await AgentFrameworkRunner.BuildToolsAsync(turn, result, McpToolSet.Empty(NullLogger.Instance), _store, default))
            .Single(f => f.Name == "save_artifact");

        var log = await save.InvokeAsync(new AIFunctionArguments
        {
            ["path"] = "use-case/pocket-block-puzzle/sessions/issue-39.jsonl",
            ["content"] = "{}\n",
        });
        var page = await save.InvokeAsync(new AIFunctionArguments
        {
            ["path"] = "use-case/pocket-block-puzzle/index.html",
            ["content"] = "<main>changed</main>",
        });

        Assert.StartsWith("Saved", log?.ToString());
        Assert.StartsWith("Rejected", page?.ToString());
        Assert.Equal(["use-case/pocket-block-puzzle/sessions/issue-39.jsonl"], result.Artifacts.Keys);
    }

    [Fact]
    public async Task Report_verification_tool_requires_findings_for_failures_and_none_for_a_pass()
    {
        var result = new AgentTurnResult();
        var turn = new AgentTurn
        {
            Agent = new AgentDefinition { Id = "tester", Tools = [] }, Session = new FactorySession(), Repository = _repo,
            Instructions = "", Input = "", RoutableAgents = [],
        };
        var report = (await AgentFrameworkRunner.BuildToolsAsync(turn, result, McpToolSet.Empty(NullLogger.Instance), _store, default))
            .Single(f => f.Name == "report_verification");
        var finding = System.Text.Json.JsonDocument.Parse("""[{"criterion":"PBP-21","severity":"medium","steps":"Disable JS","expected":"Disabled","actual":"Enabled"}]""").RootElement;

        Assert.Contains("Rejected", (await report.InvokeAsync(new AIFunctionArguments { ["verdict"] = "fail", ["summary"] = "x" }))?.ToString());
        Assert.Contains("Rejected", (await report.InvokeAsync(new AIFunctionArguments { ["verdict"] = "pass", ["summary"] = "x", ["findings"] = finding }))?.ToString());
        Assert.Null(result.Verification);

        await report.InvokeAsync(new AIFunctionArguments { ["verdict"] = "FAIL", ["summary"] = "1 open", ["findings"] = finding });
        Assert.Equal(("fail", "PBP-21", "Disable JS"), (result.Verification!.Verdict, result.Verification.Findings[0].Criterion, result.Verification.Findings[0].Steps));
    }

    [Fact]
    public async Task Report_delivery_decision_is_a_product_manager_tool_that_needs_ship_or_hold_with_a_reason()
    {
        async Task<IList<AIFunction>> ToolsFor(string agentId, AgentTurnResult r) =>
            await AgentFrameworkRunner.BuildToolsAsync(new AgentTurn
            {
                Agent = new AgentDefinition { Id = agentId, Tools = [] }, Session = new FactorySession(), Repository = _repo,
                Instructions = "", Input = "", RoutableAgents = [],
            }, r, McpToolSet.Empty(NullLogger.Instance), _store, default);
        var result = new AgentTurnResult();
        var decide = (await ToolsFor("product-manager", result)).Single(f => f.Name == "report_delivery_decision");

        Assert.DoesNotContain(await ToolsFor("developer", new()), f => f.Name == "report_delivery_decision");
        Assert.Contains("Rejected", (await decide.InvokeAsync(new AIFunctionArguments { ["decision"] = "approve", ["reason"] = "ok" }))?.ToString());
        Assert.Contains("Rejected", (await decide.InvokeAsync(new AIFunctionArguments { ["decision"] = "ship", ["reason"] = " " }))?.ToString());
        Assert.Null(result.Delivery);

        await decide.InvokeAsync(new AIFunctionArguments { ["decision"] = "Ship", ["reason"] = "Must-haves met" });
        Assert.Equal(("ship", "Must-haves met"), (result.Delivery!.Decision, result.Delivery.Reason));
    }

    [Fact]
    public async Task Developer_runtime_instructions_explain_factory_browser_access_without_a_shell()
    {
        var o = await SetupAsync(("developer", GateKind.None, false));
        var session = await Sessions.CreateAsync(_store, _repo, "Puzzle", "Fix the layout", null, "me");
        session.Slug = "pocket-block-puzzle";
        session.PreviewToken = "preview-token";

        var instructions = o.BuildInstructions(
            (await _store.GetAgentAsync("developer"))!, session, _repo, ["developer"]);

        Assert.Contains("no local shell or command execution", instructions);
        Assert.Contains("https://web/preview/" + session.Id + "/preview-token/use-case/pocket-block-puzzle/index.html", instructions);
        Assert.Contains("instead of reporting blocked only because it is unverified", instructions);
    }

    [Fact]
    public async Task Rejected_approve_after_reruns_the_agent_with_feedback()
    {
        var o = await SetupAsync(("a", GateKind.ApproveAfter, false));
        var s = await StartAsync(o);

        s = await ReplyAsync(o, s, "Add a summary table", approved: false);

        Assert.Equal(2, _runner.Calls.Count);
        Assert.Contains("Add a summary table", _runner.Calls[1].Input);
        Assert.Equal("approval", s.Pending!.Kind);
    }

    [Fact]
    public async Task Usage_is_recorded_per_attempt_and_missing_copilot_credits_are_not_counted_as_zero()
    {
        var o = await SetupAsync(("a", GateKind.ApproveAfter, false));
        _runner.On("a", t =>
        {
            t.Usage.Add(ModelProviders.Copilot, "gpt-5", "high", 100, 20, null, null, null, nanoAiu: 1_500_000_000);
            t.Usage.Add(ModelProviders.Copilot, "gpt-5", "high", 50, 10, null, null, null, nanoAiu: 500_000_000);
            return new AgentTurnResult { Text = "v1" };
        }).On("a", t =>
        {
            t.Usage.Add(ModelProviders.Copilot, "gpt-5", "high", 70, 5, null, null, null, nanoAiu: null);
            t.Usage.Add(ModelProviders.Foundry, "gpt-5-mini", null, 30, 3, null, null, 33);
            return new AgentTurnResult { Text = "v2" };
        });
        var s = await StartAsync(o);
        s = await ReplyAsync(o, s, "Shorter please", approved: false);

        var report = UsageReport.Build(s);
        Assert.Equal([(1, "run", CreditsStatus.Complete), (2, "revision", CreditsStatus.Unavailable)],
            report.Attempts.Select(a => (a.Attempt, a.Reason, a.Totals.CreditsStatus)));
        Assert.Equal((150L, 30L, 2_000_000_000L), (report.Attempts[0].Totals.InputTokens!.Value, report.Attempts[0].Totals.OutputTokens!.Value,
            report.Attempts[0].Totals.NanoAiu!.Value));
        Assert.Null(report.Attempts[1].Totals.NanoAiu);
        Assert.Equal((CreditsStatus.Partial, 2_000_000_000L, 288L), (report.Totals.CreditsStatus, report.Totals.NanoAiu!.Value, report.Totals.TotalTokens!.Value));
        Assert.Equal(CreditsStatus.NotApplicable, report.ByProvider.Single(p => p.Key == ModelProviders.Foundry).Totals.CreditsStatus);
        Assert.Equal(report.Totals.TotalTokens, s.UsageTotals!.TotalTokens);
    }

    [Fact]
    public async Task Question_is_answered_back_to_the_asking_agent_and_artifacts_are_committed()
    {
        _runner
            .On("a", _ => new AgentTurnResult { Question = "Which currency?" })
            .On("a", t =>
            {
                var r = new AgentTurnResult { Text = "Brief saved" };
                r.Artifacts["use-case/expense-claims/brief.md"] = "# Brief";
                return r;
            });
        var o = await SetupAsync(("a", GateKind.None, false), ("b", GateKind.None, false));

        var s = await StartAsync(o);
        Assert.Equal("Which currency?", s.Pending!.Text);

        s = await ReplyAsync(o, s, "EUR");

        Assert.Equal(SessionStatus.Done, s.Status);
        Assert.Contains("Maintainer answer: EUR", _runner.Calls[1].Input);
        Assert.Equal("expense-claims", s.Slug);
        Assert.Contains($"{s.Branch}:use-case/expense-claims/brief.md", _writer.Commits);
        Assert.NotNull(await _store.GetArtifactAsync(s.Id, "use-case/expense-claims/brief.md"));
    }

    [Fact]
    public async Task Blocked_agent_is_resolved_by_the_coordinator_routing_back()
    {
        _runner
            .On("tester", _ => new AgentTurnResult { Blocked = "Submit button does nothing" })
            .On("triage", _ => new AgentTurnResult { Text = "triage done" })
            .On("triage", _ => new AgentTurnResult { RouteTo = "developer", RouteInstructions = "Fix the submit handler" })
            .On("tester", _ => Verdict("pass"));
        var o = await SetupAsync(("triage", GateKind.None, true), ("developer", GateKind.None, false), ("tester", GateKind.None, false));

        var s = await StartAsync(o);

        Assert.Equal(SessionStatus.Done, s.Status);
        Assert.Equal(["triage", "developer", "tester", "triage", "developer", "tester"], _runner.Calls.Select(c => c.Agent));
        Assert.Contains("Fix the submit handler", _runner.Calls[4].Input);
        Assert.Equal(StepStatus.Done, s.Steps["triage"]);
    }

    [Fact]
    public async Task Cancel_request_stops_before_the_next_agent()
    {
        var o = await SetupAsync(("a", GateKind.None, false));
        var s = await Sessions.CreateAsync(_store, _repo, "t", "r", null, "me");
        await Sessions.StartAsync(_store, _queue, s, "me", "oid-me");
        await _store.RequestCancelAsync(s.Id);

        _queue.Messages.TryDequeue(out var msg);
        await o.ProcessAsync(msg!, default);

        Assert.Equal(SessionStatus.Cancelled, (await _store.GetSessionAsync(s.Id))!.Status);
        Assert.Empty(_runner.Calls);
    }

    [Fact]
    public async Task Stale_reply_for_an_old_interaction_is_ignored()
    {
        var o = await SetupAsync(("a", GateKind.ApproveAfter, false));
        var s = await StartAsync(o);

        await o.ProcessAsync(new RunMessage { SessionId = s.Id, Kind = "resume", InteractionId = "old", Approved = true }, default);

        Assert.Equal(SessionStatus.Waiting, (await _store.GetSessionAsync(s.Id))!.Status);
    }

    [Fact]
    public async Task Redelivered_message_resumes_a_step_whose_worker_stopped()
    {
        var o = await SetupAsync(("a", GateKind.ApproveAfter, false), ("b", GateKind.None, false));
        var s = await StartAsync(o);
        var resume = new RunMessage { SessionId = s.Id, Kind = "resume", InteractionId = s.Pending!.Id, Approved = true };

        // The first worker saved the approval and started "b", then stopped before "b" finished.
        s.Pending = null;
        s.Status = SessionStatus.Running;
        s.Steps["a"] = StepStatus.Done;
        s.Steps["b"] = StepStatus.Running;
        s.StepIndex = 1;
        await _store.UpsertSessionAsync(s);

        await o.ProcessAsync(resume, default, redelivered: true);

        s = (await _store.GetSessionAsync(s.Id))!;
        Assert.Equal(SessionStatus.Done, s.Status);
        Assert.Equal(["a", "b"], _runner.Calls.Select(c => c.Agent));
    }

    private const string Game = "use-case/puzzle/game.js";

    private static readonly VerificationFinding SpaceFinding = new()
    {
        Criterion = "PBP-16 Pause", Severity = "medium", Steps = "Focus Pause, press Space",
        Expected = "Game pauses", Actual = "Piece hard-drops",
    };

    private static AgentTurnResult Verdict(string verdict, params VerificationFinding[] findings) => new()
    {
        Text = $"verification {verdict}",
        Verification = new VerificationState { Verdict = verdict, Summary = $"{findings.Length} open", Findings = [.. findings] },
    };

    private static AgentTurnResult Implement(string content)
    {
        var r = new AgentTurnResult { Text = "implemented" };
        r.Artifacts[Game] = content;
        return r;
    }

    private static AgentTurnResult Decide(string decision) => new()
    {
        Text = $"delivery {decision}",
        Delivery = new DeliveryDecision { Decision = decision, Reason = decision == "ship" ? "All must-haves met" : "Must-have PBP-21 is unmet" },
    };

    private static AgentTurnResult Scope() => new() { Text = "scope ready" };

    private static readonly (string, GateKind, bool)[] DeliverySteps =
    [
        ("product-manager", GateKind.None, false), ("developer", GateKind.None, false),
        ("tester", GateKind.None, false), ("deployment", GateKind.ApproveBefore, false),
    ];

    [Fact]
    public async Task Failed_verification_loops_back_to_the_developer_and_deployment_needs_a_pass_and_a_ship_for_the_same_snapshot()
    {
        _runner.On("product-manager", _ => Scope()).On("product-manager", _ => Decide("ship"))
            .On("developer", _ => Implement("v1")).On("tester", _ => Verdict("fail", SpaceFinding))
            .On("developer", _ => Implement("v2")).On("tester", _ => Verdict("pass"));
        var o = await SetupAsync(DeliverySteps);

        var s = await StartAsync(o);

        Assert.Equal(["product-manager", "developer", "tester", "developer", "tester", "product-manager"], _runner.Calls.Select(c => c.Agent));
        Assert.Contains("Fix checklist", _runner.Calls[3].Input);
        Assert.Contains("Reproduce: Focus Pause, press Space", _runner.Calls[3].Input);
        Assert.Contains("Retest checklist", _runner.Calls[4].Input);
        Assert.Contains("fresh real-browser run", _runner.Calls[4].Input);
        Assert.Contains("Delivery review", _runner.Calls[5].Input);
        Assert.Equal(("approval", "deployment", null), (s.Pending!.Kind, s.Pending.AgentId, s.Pending.Purpose));
        Assert.Contains("Gate met: Tester pass and Product Manager ship", s.Pending.Text);
        Assert.Equal(s.Verification!.Snapshot, s.Delivery!.Snapshot);
        Assert.Equal(0, s.VerificationRounds);
    }

    [Fact]
    public async Task Unresolved_findings_go_to_the_maintainer_and_acceptance_sends_them_back_for_a_final_retest()
    {
        _runner.On("product-manager", _ => Scope()).On("product-manager", _ => Decide("ship"))
            .On("developer", _ => Implement("v1")).On("tester", _ => Verdict("fail", SpaceFinding))
            .On("developer", _ => Implement("v2")).On("tester", _ => Verdict("fail", SpaceFinding))
            .On("developer", _ => Implement("v3")).On("tester", _ => Verdict("fail", SpaceFinding))
            .On("developer", _ => Implement("v4")).On("tester", _ => Verdict("fail", SpaceFinding))
            .On("tester", _ => Verdict("pass"));
        var o = await SetupAsync(new FactoryOptions { WebBaseUrl = "https://web", MaxVerificationRounds = 1 }, DeliverySteps);

        var s = await StartAsync(o);
        Assert.Equal(("approval", "tester", PendingInteraction.Purposes.AcceptFindings), (s.Pending!.Kind, s.Pending.AgentId, s.Pending.Purpose));
        Assert.Contains("PBP-16 Pause", s.Pending.Text);
        Assert.Equal(5, _runner.Calls.Count);

        s = await ReplyAsync(o, s, "Space must pause", approved: false);
        Assert.Contains("Space must pause", _runner.Calls[5].Input);
        Assert.Equal(PendingInteraction.Purposes.AcceptFindings, s.Pending!.Purpose);

        s = await ReplyAsync(o, s, "Ship as known issue", approved: true);
        Assert.Equal(["tester", "product-manager"], _runner.Calls.Skip(9).Select(c => c.Agent));
        Assert.Contains("Maintainer-accepted known issues", _runner.Calls[9].Input);
        Assert.DoesNotContain("Retest checklist", _runner.Calls[9].Input);
        Assert.Contains("PBP-16 Pause", _runner.Calls[10].Input);
        Assert.Equal(("approval", "deployment"), (s.Pending!.Kind, s.Pending.AgentId));
        Assert.Contains("1 maintainer-accepted known issue", s.Pending.Text);
        Assert.Equal("Ship as known issue", s.AcceptedFindings.Single().Note);
        Assert.DoesNotContain(_runner.Calls, c => c.Agent == "deployment");
    }

    [Fact]
    public async Task Accepted_findings_do_not_replace_a_tester_pass()
    {
        _runner.On("developer", _ => Implement("v1")).On("tester", _ => Verdict("fail", SpaceFinding)).On("tester", _ => Verdict("fail", SpaceFinding));
        var o = await SetupAsync(new FactoryOptions { WebBaseUrl = "https://web", MaxVerificationRounds = 0 }, DeliverySteps);
        var s = await StartAsync(o);

        s = await ReplyAsync(o, s, "", approved: true);

        Assert.Equal(["product-manager", "developer", "tester", "tester"], _runner.Calls.Select(c => c.Agent));
        Assert.Equal(PendingInteraction.Purposes.AcceptFindings, s.Pending!.Purpose);
        Assert.Null(s.Delivery);
    }

    [Fact]
    public async Task Product_manager_hold_stops_deployment_until_a_ship_for_the_verified_snapshot()
    {
        _runner.On("product-manager", _ => Scope()).On("product-manager", _ => Decide("hold")).On("product-manager", _ => Decide("ship"))
            .On("developer", _ => Implement("v1")).On("tester", _ => Verdict("pass"));
        var o = await SetupAsync(DeliverySteps);

        var s = await StartAsync(o);
        Assert.Equal(("question", "deployment"), (s.Pending!.Kind, s.Pending.AgentId));
        Assert.Contains("decided hold", s.Pending.Text);

        s = await ReplyAsync(o, s, "PBP-21 is a known issue; ship it");

        Assert.Contains("Maintainer answer: PBP-21 is a known issue", _runner.Calls[^1].Input);
        Assert.Equal(("approval", "deployment"), (s.Pending!.Kind, s.Pending.AgentId));
        Assert.True(s.Delivery!.Ship);
        Assert.DoesNotContain(_runner.Calls, c => c.Agent == "deployment");
    }

    private static readonly (string, GateKind, bool)[] CoordinatedSteps =
    [
        ("triage", GateKind.None, true), ("architect", GateKind.None, false),
        ("developer", GateKind.None, false), ("tester", GateKind.None, false),
    ];

    [Fact]
    public async Task Finding_that_fails_twice_goes_to_the_coordinator_which_can_route_it_upstream()
    {
        _runner.On("developer", _ => Implement("v1")).On("tester", _ => Verdict("fail", SpaceFinding))
            .On("developer", _ => Implement("v2")).On("tester", _ => Verdict("fail", SpaceFinding))
            .On("triage", _ => new AgentTurnResult { Text = "triage done" })
            .On("triage", _ => new AgentTurnResult { RouteTo = "architect", RouteInstructions = "Rebind hard drop away from Space" })
            .On("developer", _ => Implement("v3")).On("tester", _ => Verdict("pass"));
        var o = await SetupAsync(CoordinatedSteps);

        var s = await StartAsync(o);

        Assert.Equal(["triage", "architect", "developer", "tester", "developer", "tester", "triage", "architect", "developer", "tester"],
            _runner.Calls.Select(c => c.Agent));
        Assert.Contains("fix loop is stuck", _runner.Calls[6].Input);
        Assert.Contains("PBP-16 Pause", _runner.Calls[6].Input);
        Assert.Contains("cannot accept findings", _runner.Calls[6].Input);
        Assert.Contains("Rebind hard drop away from Space", _runner.Calls[7].Input);
        Assert.Contains("Fix checklist", _runner.Calls[8].Input);
        Assert.Equal(SessionStatus.Done, s.Status);
        Assert.Empty(s.EscalatedFindings);
    }

    [Fact]
    public async Task Coordinator_is_consulted_once_per_stuck_finding_and_the_normal_loop_continues_without_a_route()
    {
        _runner.On("tester", _ => Verdict("fail", SpaceFinding)).On("tester", _ => Verdict("fail", SpaceFinding))
            .On("tester", _ => Verdict("fail", SpaceFinding)).On("tester", _ => Verdict("fail", SpaceFinding));
        var o = await SetupAsync(CoordinatedSteps);

        var s = await StartAsync(o);

        Assert.Equal(2, _runner.Calls.Count(c => c.Agent == "triage"));
        Assert.Equal(4, _runner.Calls.Count(c => c.Agent == "tester"));
        Assert.Equal(PendingInteraction.Purposes.AcceptFindings, s.Pending!.Purpose);
    }

    [Fact]
    public async Task Blocked_fixer_goes_to_the_coordinator_which_can_ask_the_maintainer()
    {
        _runner.On("tester", _ => Verdict("fail", SpaceFinding)).On("tester", _ => Verdict("pass"))
            .On("developer", _ => Implement("v1"))
            .On("developer", _ => new AgentTurnResult { Blocked = "Space conflicts with hard drop" })
            .On("triage", _ => new AgentTurnResult { Text = "triage done" })
            .On("triage", _ => new AgentTurnResult { Question = "Should Space pause or hard-drop?" })
            .On("triage", _ => new AgentTurnResult { RouteTo = "architect", RouteInstructions = "Space pauses; move hard drop to Enter" });
        var o = await SetupAsync(CoordinatedSteps);

        var s = await StartAsync(o);
        Assert.Equal(("question", "triage"), (s.Pending!.Kind, s.Pending.AgentId));
        Assert.Contains("could not resolve the open verification findings", _runner.Calls[^1].Input);

        s = await ReplyAsync(o, s, "Space pauses");

        Assert.Contains("Open verification findings", _runner.Calls[6].Input);
        Assert.Equal(["architect", "developer", "tester"], _runner.Calls.Skip(7).Select(c => c.Agent));
        Assert.Contains("Fix checklist", _runner.Calls[8].Input);
    }

    [Fact]
    public async Task Developer_that_cannot_fix_findings_hands_back_to_the_tester_who_reports_to_the_maintainer()
    {
        _runner.On("developer", _ => Implement("v1")).On("tester", _ => Verdict("fail", SpaceFinding))
            .On("developer", _ => new AgentTurnResult { Blocked = "Native Space activation conflicts with hard drop" })
            .On("tester", _ => Verdict("fail", SpaceFinding));
        var o = await SetupAsync(DeliverySteps);

        var s = await StartAsync(o);

        Assert.Equal(["product-manager", "developer", "tester", "developer", "tester"], _runner.Calls.Select(c => c.Agent));
        Assert.Contains("could not resolve all open findings", _runner.Calls[4].Input);
        Assert.Equal(PendingInteraction.Purposes.AcceptFindings, s.Pending!.Purpose);
    }

    [Fact]
    public async Task Deployment_is_held_when_the_implementation_changed_after_verification_and_ship()
    {
        _runner.On("product-manager", _ => Scope()).On("product-manager", _ => Decide("ship")).On("product-manager", _ => Decide("ship"))
            .On("developer", _ => Implement("v1")).On("tester", _ => Verdict("pass")).On("tester", _ => Verdict("pass"));
        var o = await SetupAsync(DeliverySteps);
        var s = await StartAsync(o);
        Assert.Equal("deployment", s.Pending!.AgentId);
        var shipped = s.Delivery!.Snapshot;

        await _store.UpsertArtifactAsync(new Artifact { SessionId = s.Id, Path = Game, Content = "edited", Agent = "developer" });
        s = await ReplyAsync(o, s, "", approved: true);

        Assert.Equal(["tester", "product-manager"], _runner.Calls.Skip(4).Select(c => c.Agent));
        Assert.Contains("changed after it was verified", _runner.Calls[4].Input);
        Assert.Contains("changed after the last Product Manager delivery decision", _runner.Calls[5].Input);
        Assert.NotEqual(shipped, s.Delivery!.Snapshot);
        Assert.Equal(("approval", "deployment"), (s.Pending!.Kind, s.Pending.AgentId));
        Assert.DoesNotContain(_runner.Calls, c => c.Agent == "deployment");

        s = await ReplyAsync(o, s, "", approved: true);
        Assert.Equal(SessionStatus.Done, s.Status);
        Assert.Equal("deployment", _runner.Calls[^1].Agent);
    }
}