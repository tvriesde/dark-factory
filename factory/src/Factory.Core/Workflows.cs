using System.Text.RegularExpressions;

namespace Factory.Core;

/// <summary>Saved workflows (stored as <see cref="PipelineDefinition"/> documents) and the default used for new sessions.</summary>
public static partial class Workflows
{
    public const string FallbackName = "Full delivery";

    /// <summary>All workflows, default first. Older single-pipeline documents get a name and become the default when none is marked.</summary>
    public static async Task<List<PipelineDefinition>> ListAsync(IFactoryStore store, CancellationToken ct = default)
    {
        var list = (await store.ListPipelinesAsync(ct)).ToList();
        foreach (var w in list.Where(w => string.IsNullOrWhiteSpace(w.Name)))
            w.Name = w.Id == PipelineDefinition.DefaultId ? FallbackName : w.Id;
        var marked = list.FirstOrDefault(w => w.IsDefault)
            ?? list.FirstOrDefault(w => w.Id == PipelineDefinition.DefaultId)
            ?? list.OrderBy(w => w.Name, StringComparer.OrdinalIgnoreCase).FirstOrDefault();
        foreach (var w in list) w.IsDefault = ReferenceEquals(w, marked);
        return list.OrderByDescending(w => w.IsDefault).ThenBy(w => w.Name, StringComparer.OrdinalIgnoreCase).ToList();
    }

    public static async Task<PipelineDefinition?> GetDefaultAsync(IFactoryStore store, CancellationToken ct = default) =>
        (await ListAsync(store, ct)).FirstOrDefault();

    /// <summary>The named workflow, or the default when <paramref name="id"/> is empty.</summary>
    public static async Task<PipelineDefinition?> ResolveAsync(IFactoryStore store, string? id, CancellationToken ct = default) =>
        (await ListAsync(store, ct)).FirstOrDefault(w => string.IsNullOrWhiteSpace(id) ? w.IsDefault : w.Id == id);

    public static async Task SetDefaultAsync(IFactoryStore store, string id, CancellationToken ct = default)
    {
        foreach (var w in await ListAsync(store, ct))
        {
            w.IsDefault = w.Id == id;
            await store.UpsertPipelineAsync(w, ct);
        }
    }

    public static string? Validate(PipelineDefinition w, IReadOnlyCollection<AgentDefinition> agents)
    {
        w.Name = (w.Name ?? "").Trim();
        w.Description = (w.Description ?? "").Trim();
        if (w.Name.Length is 0 or > 80) return "Name is required (max 80 characters).";
        if (w.Description.Length > 500) return "Description is too long (max 500 characters).";
        if (w.Steps.Count == 0) return "Add at least one agent.";
        if (w.Steps.Any(x => agents.All(a => a.Id != x.AgentId))) return "Unknown agent in workflow.";
        if (w.Steps.Select(x => x.AgentId).Distinct().Count() != w.Steps.Count) return "Each agent may appear once.";
        return CoordinatorConflict(w, agents);
    }

    /// <summary>A workflow may have at most one coordinator (an agent with factory:route_to); null when it has zero or one.</summary>
    public static string? CoordinatorConflict(PipelineDefinition w, IEnumerable<AgentDefinition> agents)
    {
        var byId = agents.ToDictionary(a => a.Id);
        var coordinators = w.Steps.Select(s => byId.GetValueOrDefault(s.AgentId)).Where(a => a is { CanRoute: true }).Select(a => a!.Name).ToList();
        return coordinators.Count > 1
            ? $"Workflow {w.Name} would have {coordinators.Count} coordinators ({string.Join(", ", coordinators)}). A workflow can have only one agent with factory:route_to."
            : null;
    }

    /// <summary>
    /// What the orchestrator will do with this workflow: which agents fill the tool-derived roles, and which problems would stop
    /// or weaken a run. Mirrors the orchestrator's rules so misconfiguration is visible before a run spends tokens.
    /// </summary>
    public static WorkflowCheck Analyze(PipelineDefinition w, IReadOnlyCollection<AgentDefinition> agents)
    {
        var byId = agents.GroupBy(a => a.Id).ToDictionary(g => g.Key, g => g.Last());
        var check = new WorkflowCheck();
        var active = new List<(int Index, AgentDefinition Agent)>();
        for (var i = 0; i < w.Steps.Count; i++)
        {
            var id = w.Steps[i].AgentId;
            if (byId.GetValueOrDefault(id) is not { } a)
                check.Issues.Add(new(WorkflowIssue.Error, "unknown-agent", id, $"Step {i + 1} uses an agent that no longer exists ({id})."));
            else if (!a.Enabled)
                check.Issues.Add(new(WorkflowIssue.Warning, "disabled", id, $"{a.Name} is disabled, so step {i + 1} is skipped."));
            else
                active.Add((i, a));
        }

        if (CoordinatorConflict(w, byId.Values) is { } conflict)
            check.Issues.Add(new(WorkflowIssue.Error, "coordinators", null, conflict));
        check.Coordinator = active.Select(x => x.Agent).FirstOrDefault(AgentRoles.IsCoordinator)?.Name;

        foreach (var (_, v) in active.Where(x => AgentRoles.IsVerifier(x.Agent) && !AgentRoles.HasBrowser(x.Agent)))
            check.Issues.Add(new(WorkflowIssue.Warning, "verifier-no-browser", v.Id,
                $"{v.Name} verifies without browser tools (playwright), so it cannot open the prototype to check it."));
        foreach (var (i, v) in active.Where(x => AgentRoles.IsVerifier(x.Agent) && x.Index == 0))
            check.Issues.Add(new(WorkflowIssue.Warning, "verifier-first", v.Id,
                $"{v.Name} is the first step, so failed findings have no earlier agent to fix them and go straight to you."));

        var deployment = active.FirstOrDefault(x => AgentRoles.IsDeployment(x.Agent));
        check.HasDeployment = deployment.Agent != null;
        var verifier = deployment.Agent == null ? null
            : active.Where(x => x.Index < deployment.Index).Select(x => x.Agent).LastOrDefault(AgentRoles.IsVerifier);
        check.Verifier = verifier?.Name ?? active.Select(x => x.Agent).FirstOrDefault(AgentRoles.IsVerifier)?.Name;
        if (deployment.Agent is { } dep && verifier == null)
            check.Issues.Add(new(WorkflowIssue.Error, "no-verifier", dep.Id,
                $"No enabled verifier (an agent with factory:report_verification) runs before {dep.Name}, so {dep.Name} will refuse to start."));

        if (active.Select(x => x.Agent).FirstOrDefault(AgentRoles.IsDeliveryReviewer) is { } inWorkflow)
            (check.DeliveryReviewer, check.DeliveryReviewerSource) = (inWorkflow.Name, WorkflowCheck.InWorkflow);
        else if (byId.Values.Where(a => a.Enabled && AgentRoles.IsDeliveryReviewer(a)).OrderBy(a => a.Id).FirstOrDefault() is { } fromFactory)
            (check.DeliveryReviewer, check.DeliveryReviewerSource) = (fromFactory.Name, WorkflowCheck.FromFactory);
        if (deployment.Agent is { } d && check.DeliveryReviewer == null)
            check.Issues.Add(new(WorkflowIssue.Error, "no-delivery-reviewer", d.Id,
                $"No enabled agent has factory:report_delivery_decision, so nobody can decide ship or hold and {d.Name} will never start."));
        return check;
    }

    /// <summary>Why this workflow can't be saved or run (its Analyze errors), or null when it has none.</summary>
    public static string? Blocker(PipelineDefinition w, IReadOnlyCollection<AgentDefinition> agents)
    {
        var errors = Analyze(w, agents).Issues.Where(i => i.Severity == WorkflowIssue.Error).Select(i => i.Message).Distinct().ToList();
        return errors.Count == 0 ? null : $"Workflow {(string.IsNullOrWhiteSpace(w.Name) ? w.Id : w.Name)} can't run: {string.Join(" ", errors)}";
    }

    /// <summary>The workflow snapshot a session runs, as a definition that <see cref="Analyze"/> can check.</summary>
    public static PipelineDefinition FromSession(FactorySession s) =>
        new() { Id = s.WorkflowId ?? "", Name = s.WorkflowName ?? s.WorkflowId ?? "", Steps = s.Pipeline };

    public static bool IsInProgress(SessionStatus status) => status is SessionStatus.Queued or SessionStatus.Running or SessionStatus.Waiting;

    /// <summary>
    /// Why creating, saving or deleting agent <paramref name="agentId"/> must wait (null when it may change now). Runs in progress read agent
    /// definitions live, so an agent is locked while it is a step of such a run, or when it is (or would become) the factory-wide delivery
    /// reviewer of a run that has no reviewer step. <paramref name="after"/> is the new definition, or null for a delete.
    /// </summary>
    public static string? AgentLock(string agentId, AgentDefinition? after, IReadOnlyCollection<AgentDefinition> agents, IEnumerable<FactorySession> sessions)
    {
        var name = after?.Name is { Length: > 0 } n ? n : agents.FirstOrDefault(a => a.Id == agentId)?.Name ?? agentId;
        var changed = agents.Where(a => a.Id != agentId).Concat(after is null ? [] : [after]).ToList();
        static string? Fallback(IEnumerable<AgentDefinition> all) =>
            all.Where(a => a.Enabled && AgentRoles.IsDeliveryReviewer(a)).OrderBy(a => a.Id).FirstOrDefault()?.Id;
        foreach (var s in sessions.Where(s => IsInProgress(s.Status)))
        {
            var state = s.Status == SessionStatus.Waiting ? "waiting for you" : "in progress";
            if (s.Pipeline.Any(p => p.AgentId == agentId))
                return $"{name} is a step in \"{s.Title}\", which is {state}. Wait until that run finishes or cancel it, then change the agent.";
            var check = Analyze(FromSession(s), agents);
            if (check.HasDeployment && check.DeliveryReviewerSource == WorkflowCheck.FromFactory
                && (Fallback(agents) == agentId || Fallback(changed) != Fallback(agents)))
                return $"This change would affect who decides ship or hold for \"{s.Title}\", which is {state}. Wait until that run finishes or cancel it.";
        }
        return null;
    }

    /// <summary>How saving <paramref name="draft"/> would change each workflow: issues it introduces or fixes, and role hand-overs.</summary>
    public static List<WorkflowImpact> Impact(AgentDefinition draft, IReadOnlyCollection<AgentDefinition> agents, IEnumerable<PipelineDefinition> workflows)
    {
        var after = agents.Where(a => a.Id != draft.Id).Append(draft).ToList();
        var result = new List<WorkflowImpact>();
        foreach (var w in workflows)
        {
            var was = Analyze(w, agents);
            var now = Analyze(w, after);
            static string Key(WorkflowIssue i) => $"{i.Code}|{i.AgentId}";
            var added = now.Issues.Where(i => was.Issues.All(x => Key(x) != Key(i))).ToList();
            var resolved = was.Issues.Where(i => now.Issues.All(x => Key(x) != Key(i))).ToList();
            if (now.HasDeployment && was.DeliveryReviewer != null && now.DeliveryReviewer != null && was.DeliveryReviewer != now.DeliveryReviewer)
                added.Add(new(WorkflowIssue.Info, "delivery-reviewer-changes", draft.Id,
                    $"The delivery reviewer would change from {was.DeliveryReviewer} to {now.DeliveryReviewer}."));
            var step = w.Steps.FindIndex(s => s.AgentId == draft.Id);
            if (step < 0 && added.Count == 0 && resolved.Count == 0) continue;
            result.Add(new WorkflowImpact(w.Id, string.IsNullOrWhiteSpace(w.Name) ? w.Id : w.Name, step < 0 ? null : step + 1, added, resolved));
        }
        return result;
    }

    /// <summary>Kebab-case id derived from the name, made unique against <paramref name="taken"/>.</summary>
    public static string NewId(string name, ICollection<string> taken)
    {
        var slug = NonSlug().Replace(name.ToLowerInvariant(), "-").Trim('-');
        if (slug.Length > 40) slug = slug[..40].Trim('-');
        if (slug.Length == 0) slug = "workflow";
        var id = slug;
        for (var i = 2; taken.Contains(id); i++) id = $"{slug}-{i}";
        return id;
    }

    /// <summary>Replaces a not-yet-started session's agent snapshot with <paramref name="workflow"/>.</summary>
    public static void Assign(FactorySession session, PipelineDefinition workflow)
    {
        if (session.Status != SessionStatus.NotStarted) throw new InvalidOperationException("The workflow can only change before Play.");
        session.WorkflowId = workflow.Id;
        session.WorkflowName = workflow.Name;
        session.Pipeline = workflow.Steps.Select(p => new PipelineStep { AgentId = p.AgentId, Gate = p.Gate }).ToList();
        session.StepIndex = 0;
        session.Steps = session.Pipeline.ToDictionary(p => p.AgentId, _ => StepStatus.Idle);
        session.ApprovedBefore.Clear();
        session.Verification = null;
        session.VerificationRounds = 0;
        session.EscalatedFindings.Clear();
    }

    [GeneratedRegex("[^a-z0-9]+")]
    private static partial Regex NonSlug();
}

/// <summary>A workflow problem: errors stop a run, warnings weaken it, info explains a role hand-over.</summary>
public sealed record WorkflowIssue(string Severity, string Code, string? AgentId, string Message)
{
    public const string Error = "error";
    public const string Warning = "warning";
    public const string Info = "info";
}

public sealed class WorkflowCheck
{
    public const string InWorkflow = "workflow";
    public const string FromFactory = "factory";
    public List<WorkflowIssue> Issues { get; } = [];
    public bool HasDeployment { get; set; }
    public string? Coordinator { get; set; }
    public string? Verifier { get; set; }
    public string? DeliveryReviewer { get; set; }
    /// <summary>"workflow" when a step has report_delivery_decision, "factory" when another enabled agent is picked, null when none.</summary>
    public string? DeliveryReviewerSource { get; set; }
}

public sealed record WorkflowImpact(string WorkflowId, string Name, int? Step, List<WorkflowIssue> Added, List<WorkflowIssue> Resolved);
