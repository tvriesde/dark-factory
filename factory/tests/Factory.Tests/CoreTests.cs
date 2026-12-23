using System.Text;
using Factory.Core;
using Factory.Worker;

namespace Factory.Tests;

public class AgentMarkdownTests
{
    private const string Sample = """
        ---
        name: Triage
        description: Turn an issue into a brief.
        target: github-copilot
        tools: [read, search, edit, agent, github/issue_read]
        ---

        # Triage

        Do the triage.
        """;

    [Fact]
    public void Parse_maps_frontmatter_and_copilot_tools()
    {
        var a = AgentMarkdown.Parse("triage.agent.md", Sample, "gpt-x");

        Assert.Equal("triage", a.Id);
        Assert.Equal("Triage", a.Name);
        Assert.Equal("Turn an issue into a brief.", a.Description);
        Assert.Equal("gpt-x", a.Model);
        Assert.StartsWith("# Triage", a.Prompt);
        Assert.DoesNotContain("tools:", a.Prompt);
        Assert.True(a.CanRoute);
        Assert.Contains("factory:route_to", a.Tools);
        Assert.Contains("factory:save_artifact", a.Tools);
        Assert.Contains("github:get_file_contents", a.Tools);
        Assert.Contains("github:issue_read", a.Tools);
        Assert.Contains("factory:ask_user", a.Tools);
    }

    [Fact]
    public void Workflow_allows_only_one_coordinator()
    {
        AgentDefinition Agent(string id, params string[] tools) => new() { Id = id, Name = id, Tools = [.. tools] };
        var agents = new[] { Agent("triage", "factory:route_to"), Agent("lead", "factory:*"), Agent("developer", "factory:save_artifact") };
        PipelineDefinition Flow(params string[] ids) => new() { Name = "Flow", Steps = ids.Select(i => new PipelineStep { AgentId = i }).ToList() };

        Assert.Null(Workflows.Validate(Flow("triage", "developer"), agents));
        var error = Workflows.Validate(Flow("triage", "lead", "developer"), agents);
        Assert.Contains("2 coordinators (triage, lead)", error);
    }

    private static AgentDefinition A(string id, params string[] tools) => new() { Id = id, Name = id, Tools = [.. tools] };
    private static PipelineDefinition Flow(params string[] ids) =>
        new() { Id = "flow", Name = "Flow", Steps = ids.Select(i => new PipelineStep { AgentId = i }).ToList() };

    [Fact]
    public void Exported_agent_round_trips_without_factory_only_tools()
    {
        var tester = new AgentDefinition
        {
            Id = "tester", Name = "Tester", Description = "Verify: behaviour and \"accessibility\".", Enabled = true,
            Prompt = "# Tester\r\n\r\nCheck it.", Tools = ["github:get_file_contents", "factory:save_artifact", "github:get_issue"],
        };

        var md = AgentExport.Render(tester);
        Assert.Contains("tools: [read, edit, execute, github/issue_read, \"playwright/*\"]", md);
        Assert.DoesNotContain("factory", md.Split("---")[1]);
        Assert.True(AgentExport.IsGenerated(md));

        var back = AgentMarkdown.Parse("tester.agent.md", md, "m");
        Assert.Equal("Tester", back.Name);
        Assert.Equal(tester.Description, back.Description);
        Assert.Equal("# Tester\n\nCheck it.", back.Prompt.Replace("\r\n", "\n").Trim());
    }

    [Fact]
    public void Export_plan_never_overwrites_hand_written_files()
    {
        var agents = new[] { A("dev", "factory:save_artifact"), A("qa"), A("pm"), A("off") };
        foreach (var a in agents) a.Enabled = a.Id != "off";
        var existing = new Dictionary<string, string?>
        {
            [AgentExport.PathFor("qa")] = AgentExport.Render(agents[1]).Replace("\n", "\r\n"),
            [AgentExport.PathFor("pm")] = "---\nname: PM\n---\nMine.",
            [AgentExport.PathFor("gone")] = null,
        };

        var plan = AgentExport.Plan(Flow("dev", "qa", "pm", "off", "gone"), agents, existing).ToDictionary(f => f.AgentId, f => f.Status);
        Assert.Equal(AgentExport.Create, plan["dev"]);
        Assert.Equal(AgentExport.Unchanged, plan["qa"]);
        Assert.Equal(AgentExport.Skipped, plan["pm"]);
        Assert.Equal(AgentExport.Skipped, plan["off"]);
        Assert.Equal(AgentExport.Skipped, plan["gone"]);

        agents[1].Prompt = "Changed.";
        Assert.Equal(AgentExport.Update, AgentExport.Plan(Flow("qa"), agents, existing).Single().Status);
    }

    [Fact]
    public void Roles_come_from_effective_tools_including_built_in_extras()
    {
        var tester = A("tester");
        Assert.Equal(["verifier", "browser"], AgentRoles.Detect(tester).Select(r => r.Role));
        Assert.Contains("always grants `factory:report_verification`", AgentRoles.Detect(tester)[0].Reason);
        Assert.Contains("factory:report_verification", AgentRoles.BuiltInTools(tester));

        var qa = A("qa", "factory:report_verification");
        Assert.Equal(["verifier"], AgentRoles.Detect(qa).Select(r => r.Role));
        Assert.Contains("is enabled", AgentRoles.Detect(qa)[0].Reason);
        Assert.Contains("You are the verifier", AgentRoles.RuntimeInstructions(qa, new(["qa"], "o/r", "main", "b", "<url>/", 3)));
        Assert.DoesNotContain("You are the verifier", AgentRoles.RuntimeInstructions(A("writer"), new(["writer"], "o/r", "main", "b", "<url>/", 3)));
    }

    [Fact]
    public void Deployment_is_told_ci_validates_pages_instead_of_blocking_on_scripts()
    {
        var ship = AgentRoles.RuntimeInstructions(A("ship", AgentRoles.PullRequestTool), new(["ship"], "o/r", "main", "b", "<url>/", 3));
        Assert.Contains("Do not run `scripts/build_pages.py`", ship);
        Assert.Contains("do not report blocked because you cannot run them", ship);
        Assert.Contains("`Check Pages build`", ship);
        Assert.Contains("do not block on it", ship);
        Assert.Contains("Before opening the PR, append your `summary`", ship);
        Assert.DoesNotContain("skip the session-log entry", ship);
        Assert.Contains("factory:save_artifact", AgentRoles.BuiltInTools(A("ship", AgentRoles.PullRequestTool)));
        Assert.DoesNotContain("factory:save_artifact", AgentRoles.BuiltInTools(A("writer")));
        Assert.DoesNotContain("build_pages.py", AgentRoles.RuntimeInstructions(A("writer"), new(["writer"], "o/r", "main", "b", "<url>/", 3)));
    }

    [Fact]
    public void Agents_used_by_runs_in_progress_are_locked()
    {
        var agents = new[] { A("dev"), A("qa", AgentRoles.VerificationTool), A("pm", AgentRoles.DeliveryTool), A("ship", AgentRoles.PullRequestTool), A("other") };
        FactorySession Run(SessionStatus status, params string[] ids) =>
            new() { Title = "Run", Status = status, Pipeline = Flow(ids).Steps };

        Assert.NotNull(Workflows.AgentLock("dev", A("dev"), agents, [Run(SessionStatus.Waiting, "dev", "qa")]));
        Assert.Null(Workflows.AgentLock("other", A("other"), agents, [Run(SessionStatus.Running, "dev", "qa")]));
        Assert.Null(Workflows.AgentLock("dev", A("dev"), agents, [Run(SessionStatus.Failed, "dev"), Run(SessionStatus.Done, "dev")]));

        // A run with Deployment but no reviewer step relies on the factory's reviewer (pm): pm is locked, and so is adding a new reviewer that sorts first.
        var deploy = Run(SessionStatus.Queued, "dev", "qa", "ship");
        Assert.NotNull(Workflows.AgentLock("pm", null, agents, [deploy]));
        Assert.NotNull(Workflows.AgentLock("a-reviewer", A("a-reviewer", AgentRoles.DeliveryTool), agents, [deploy]));
        Assert.Null(Workflows.AgentLock("z-reviewer", A("z-reviewer", AgentRoles.DeliveryTool), agents, [deploy]));
    }

    [Fact]
    public void Workflows_with_errors_are_blocked()
    {
        var agents = new[] { A("dev"), A("qa", AgentRoles.VerificationTool), A("ship", AgentRoles.PullRequestTool) };
        Assert.Contains("can't run", Workflows.Blocker(Flow("dev", "ship"), agents));
        Assert.Null(Workflows.Blocker(Flow("dev", "qa"), agents));
    }

    [Fact]
    public void Deployment_is_recognized_only_by_the_pull_request_tool()
    {
        Assert.False(AgentRoles.IsDeployment(A("deployment")));
        Assert.Empty(AgentRoles.BuiltInTools(A("deployment")));

        var release = A("release", AgentRoles.PullRequestTool);
        Assert.True(AgentRoles.IsDeployment(release));
        Assert.Contains("`github:create_pull_request` is enabled", Assert.Single(AgentRoles.Detect(release)).Reason);

        Assert.Contains(AgentRoles.PullRequestTool, AgentMarkdown.MapTools("deployment", []));
    }

    [Fact]
    public void Analyze_reports_missing_gate_roles_and_where_the_delivery_reviewer_comes_from()
    {
        var agents = new[] { A("developer"), A("qa", "factory:report_verification"), A("deployment", AgentRoles.PullRequestTool), A("product-manager") };

        var broken = Workflows.Analyze(Flow("developer", "deployment"), agents);
        Assert.Contains(broken.Issues, i => i.Code == "no-verifier" && i.Severity == WorkflowIssue.Error);
        Assert.Equal(WorkflowCheck.FromFactory, broken.DeliveryReviewerSource);

        var ok = Workflows.Analyze(Flow("developer", "qa", "product-manager", "deployment"), agents);
        Assert.DoesNotContain(ok.Issues, i => i.Severity == WorkflowIssue.Error);
        Assert.Contains(ok.Issues, i => i.Code == "verifier-no-browser" && i.AgentId == "qa");
        Assert.Equal(("qa", "product-manager", WorkflowCheck.InWorkflow), (ok.Verifier, ok.DeliveryReviewer, ok.DeliveryReviewerSource));

        var noReviewer = Workflows.Analyze(Flow("developer", "qa", "deployment"), agents.Where(a => a.Id != "product-manager").ToList());
        Assert.Contains(noReviewer.Issues, i => i.Code == "no-delivery-reviewer");
    }

    [Fact]
    public void Impact_shows_what_turning_off_verification_would_break()
    {
        var agents = new[] { A("developer"), A("qa", "factory:report_verification", "playwright:*"), A("deployment", AgentRoles.PullRequestTool), A("product-manager") };
        var workflows = new[] { Flow("developer", "qa", "deployment"), new PipelineDefinition { Id = "other", Name = "Other", Steps = [new() { AgentId = "developer" }] } };

        var impact = Assert.Single(Workflows.Impact(A("qa", "playwright:*"), agents, workflows));
        Assert.Equal((2, "Flow"), (impact.Step!.Value, impact.Name));
        Assert.Contains(impact.Added, i => i.Code == "no-verifier");
        Assert.Empty(impact.Resolved);
    }

    public class UsageHistoryTests
    {
        [Fact]
        public async Task History_filters_by_run_date_not_session_creation_and_preserves_usage_context()
        {
            var store = new InMemoryFactoryStore();
            await store.UpsertSessionAsync(new FactorySession
            {
                Id = "older-session",
                Title = "Old request, recent run",
                CreatedAt = new DateTimeOffset(2026, 9, 1, 0, 0, 0, TimeSpan.Zero),
                WorkflowId = "prototype",
                WorkflowName = "Prototype",
                Usage =
                [
                    new UsageRecord { StartedAt = new DateTimeOffset(2026, 12, 19, 23, 59, 59, TimeSpan.Zero) },
                    new UsageRecord { StartedAt = new DateTimeOffset(2026, 12, 20, 0, 0, 0, TimeSpan.Zero),
                        AgentId = "tester", Attempt = 2, Model = "model", Provider = "copilot",
                        CreditsStatus = CreditsStatus.Unavailable, TotalTokens = 420 },
                    new UsageRecord { StartedAt = new DateTimeOffset(2026, 12, 21, 0, 0, 0, TimeSpan.Zero) },
                ],
            });

            var row = Assert.Single(await store.ListUsageAsync(new DateOnly(2026, 12, 20), new DateOnly(2026, 12, 21)));
            Assert.Equal(("older-session", "prototype", "tester", 2), (row.SessionId, row.WorkflowId, row.Usage.AgentId, row.Usage.Attempt));
            Assert.Equal(420, row.Usage.TotalTokens);
            Assert.Null(row.Usage.NanoAiu);
            Assert.Equal(CreditsStatus.Unavailable, row.Usage.CreditsStatus);
        }
    }

    [Fact]
    public void Tester_gets_playwright_and_wildcards_are_honoured()
    {
        var tools = AgentMarkdown.MapTools("tester", ["read"]);
        Assert.True(AgentMarkdown.IsToolAllowed(tools, "playwright", "browser_navigate"));
        Assert.False(AgentMarkdown.IsToolAllowed(tools, "github", "create_pull_request"));
    }

    [Fact]
    public void Developer_gets_playwright_and_wildcards_are_honoured()
    {
        var tools = AgentMarkdown.EffectiveTools("developer", ["factory:save_artifact"]);
        Assert.True(AgentMarkdown.IsToolAllowed(tools, "playwright", "browser_navigate"));
        Assert.False(AgentMarkdown.IsToolAllowed(tools, "github", "create_pull_request"));
    }

    [Fact]
    public async Task Seeder_imports_repo_agents_once_with_default_pipeline_and_gates()
    {
        var dir = FindRepoAgentsDir();
        var store = new InMemoryFactoryStore();

        var added = await Seeder.SeedAsync(store, dir, "gpt-x");
        Assert.Equal(Directory.GetFiles(dir, "*.agent.md").Length, added);

        var edited = (await store.GetAgentAsync("developer"))!;
        edited.Prompt = "edited";
        await store.UpsertAgentAsync(edited);
        Assert.Equal(0, await Seeder.SeedAsync(store, dir, "gpt-x"));
        Assert.Equal("edited", (await store.GetAgentAsync("developer"))!.Prompt);

        var pipeline = (await Workflows.GetDefaultAsync(store))!;
        Assert.Equal("triage", pipeline.Steps[0].AgentId);
        Assert.Equal("deployment", pipeline.Steps[^1].AgentId);
        Assert.Equal(GateKind.ApproveBefore, pipeline.Steps[^1].Gate);
        Assert.Equal(GateKind.ApproveAfter, pipeline.Steps.Single(s => s.AgentId == "product-manager").Gate);
    }

    [Fact]
    public async Task Sessions_use_the_default_workflow_and_can_switch_only_before_play()
    {
        var store = new InMemoryFactoryStore();
        // A legacy single pipeline document without name or default flag.
        await store.UpsertPipelineAsync(new PipelineDefinition { Steps = [new() { AgentId = "triage" }, new() { AgentId = "developer", Gate = GateKind.ApproveAfter }] });
        await store.UpsertPipelineAsync(new PipelineDefinition { Id = "quick", Name = "Quick", Steps = [new() { AgentId = "developer" }] });
        var repo = new RepositoryConfig { Id = "o--r", Owner = "o", Name = "r" };

        var s = await Sessions.CreateAsync(store, repo, "T", "R", 7, "github:octocat");
        Assert.Equal(PipelineDefinition.DefaultId, s.WorkflowId);
        Assert.Equal(Workflows.FallbackName, s.WorkflowName);
        Assert.Equal(["triage", "developer"], s.Pipeline.Select(p => p.AgentId));

        await Workflows.SetDefaultAsync(store, "quick");
        Assert.Equal("quick", (await Sessions.CreateAsync(store, repo, "T2", "R", null, "me")).WorkflowId);

        var full = (await store.GetPipelineAsync(PipelineDefinition.DefaultId))!;
        Assert.True(await Sessions.ChangeWorkflowAsync(store, s, (await store.GetPipelineAsync("quick"))!, "me"));
        Assert.Equal(["developer"], s.Steps.Keys);
        s.Status = SessionStatus.Running;
        Assert.False(await Sessions.ChangeWorkflowAsync(store, s, full, "me"));
        Assert.Equal("quick", s.WorkflowId);
    }

    private static string FindRepoAgentsDir()
    {
        for (var d = new DirectoryInfo(AppContext.BaseDirectory); d != null; d = d.Parent)
        {
            var candidate = Path.Combine(d.FullName, ".github", "agents");
            if (Directory.Exists(candidate)) return candidate;
        }
        throw new DirectoryNotFoundException(".github/agents not found");
    }
}

public class SecurityTests
{
    [Fact]
    public void Webhook_signature_must_match_body_and_secret()
    {
        var body = Encoding.UTF8.GetBytes("{\"zen\":\"hi\"}");
        var sig = "sha256=" + Convert.ToHexString(System.Security.Cryptography.HMACSHA256.HashData(Encoding.UTF8.GetBytes("s3cret"), body)).ToLowerInvariant();

        Assert.True(GitHubWebhook.IsValidSignature(body, sig, "s3cret"));
        Assert.False(GitHubWebhook.IsValidSignature(body, sig, "other"));
        Assert.False(GitHubWebhook.IsValidSignature(Encoding.UTF8.GetBytes("{}"), sig, "s3cret"));
        Assert.False(GitHubWebhook.IsValidSignature(body, null, "s3cret"));
        Assert.False(GitHubWebhook.IsValidSignature(body, "sha256=zz", "s3cret"));
    }

    [Theory]
    [InlineData("use-case/expense-claims/index.html", null, true)]
    [InlineData("/use-case/expense-claims/docs/brief.md", "expense-claims", true)]
    [InlineData("use-case/expense-claims/../../.github/workflows/x.yml", null, false)]
    [InlineData(".github/workflows/x.yml", null, false)]
    [InlineData("use-case/Expense/index.html", null, false)]
    [InlineData("use-case/expense-claims", null, false)]
    [InlineData("use-case/other/index.html", "expense-claims", false)]
    public void Artifact_paths_are_confined_to_the_session_use_case(string path, string? slug, bool ok) =>
        Assert.Equal(ok, AgentFrameworkRunner.ValidateArtifactPath(path, slug) == null);
}
