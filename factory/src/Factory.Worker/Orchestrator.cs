using System.Diagnostics;
using System.Text;
using System.Text.RegularExpressions;
using Factory.Core;

namespace Factory.Worker;

/// <summary>
/// Hybrid orchestration: agents run in pipeline order, with human gates and checkpoints.
/// The coordinator (the workflow's one agent with factory:route_to, normally Triage) decides on loopbacks when an agent is blocked.
/// The state lives on the session document, so the worker can stop at any gate and resume later from the queue.
/// </summary>
public sealed partial class Orchestrator(
    IFactoryStore store, IAgentRunner runner, IRepoWriter repoWriter, FactoryOptions options,
    Func<RepositoryConfig, McpToolSet> mcpFactory, ILogger<Orchestrator> logger)
{
    private enum Outcome { Done, Waiting, Blocked, Routed }

    private sealed record StepResult(Outcome Outcome, string? Reason = null, string? RouteTo = null, string? Instructions = null,
        VerificationState? Verification = null, DeliveryDecision? Delivery = null);

    public async Task ProcessAsync(RunMessage msg, CancellationToken ct, bool redelivered = false)
    {
        var s = await store.GetSessionAsync(msg.SessionId, ct);
        if (s == null || s.Status is SessionStatus.Done or SessionStatus.Cancelled) return;

        using var activity = FactoryTelemetry.Source.StartActivity($"factory.session {msg.Kind}");
        activity?.SetTag("factory.session.id", s.Id);
        activity?.SetTag("factory.session.title", s.Title);
        if (activity != null)
        {
            s.TraceIds.Add(activity.TraceId.ToString());
            if (s.TraceIds.Count > 50) s.TraceIds.RemoveAt(0);
        }

        var repo = await store.GetRepositoryAsync(s.RepositoryId, ct);
        if (repo == null)
        {
            await FailAsync(s, $"Repository '{s.RepositoryId}' is not configured.", ct);
            return;
        }

        await using var mcp = mcpFactory(repo);
        try
        {
            // A worker stopped mid-step (deploy or scale-in) and its message came back, but the state it was meant
            // to change was already saved (e.g. the approval was consumed). Rerun the current step instead of dropping it.
            if (redelivered && msg.Kind != "start" && s.Status == SessionStatus.Running && s.Pending == null)
            {
                await LogAsync(s, "factory", EventTypes.Start, "The worker stopped during this step; resuming it.", ct: ct);
                await RunLoopAsync(s, repo, mcp, null, ct, "retry");
                return;
            }
            if (msg.Kind == "start")
            {
                if (s.Status != SessionStatus.Queued) return;
                if (string.IsNullOrEmpty(s.Branch)) s.Branch = $"factory/{s.Id}";
                await repoWriter.EnsureBranchAsync(repo, s.Branch, ct);
                await LogAsync(s, "factory", EventTypes.Start, $"Session started on branch {s.Branch}.", ct: ct);
                s.Status = SessionStatus.Running;
                await store.UpsertSessionAsync(s, ct);
                await RunLoopAsync(s, repo, mcp, null, ct, "run");
            }
            else if (msg.Kind == "continue")
            {
                // Retry after a failure: rerun the current step.
                s.Status = SessionStatus.Running;
                s.Error = null;
                s.Iterations = 0;
                await repoWriter.EnsureBranchAsync(repo, s.Branch, ct);
                await LogAsync(s, "factory", EventTypes.Start, "Retrying from the current step.", ct: ct);
                await RunLoopAsync(s, repo, mcp, msg.Reply, ct, "retry");
            }
            else
            {
                await ResumeAsync(s, repo, mcp, msg, ct);
            }
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            throw;
        }
        catch (Exception e)
        {
            logger.LogError(e, "Session {Session} failed", s.Id);
            activity?.SetStatus(ActivityStatusCode.Error, e.Message);
            await FailAsync(s, e.Message, ct);
        }
    }

    private async Task ResumeAsync(FactorySession s, RepositoryConfig repo, McpToolSet mcp, RunMessage msg, CancellationToken ct)
    {
        var p = s.Pending;
        if (p == null || (msg.InteractionId != null && msg.InteractionId != p.Id)) return;
        s.Pending = null;
        var reply = (msg.Reply ?? "").Trim();
        var current = s.CurrentAgentId;
        var step = s.StepIndex < s.Pipeline.Count ? s.Pipeline[s.StepIndex] : null;

        if (p.Kind == "question")
        {
            await LogAsync(s, "maintainer", EventTypes.Reply, reply, to: p.AgentId, ct: ct);
            var input = $"Maintainer answer: {reply}";
            // A delivery-review question came from the Product Manager detour at the Deployment gate; the gate reruns it with the answer.
            if (p.AgentId != current && p.Purpose != PendingInteraction.Purposes.DeliveryReview)
            {
                await ConsultAndContinueAsync(s, repo, mcp, input, ct, "answer");
                return;
            }
            await RunLoopAsync(s, repo, mcp, input, ct, "answer");
            return;
        }

        if (step == null) return;
        var approved = msg.Approved == true;

        if (p.Purpose == PendingInteraction.Purposes.AcceptFindings && s.Verification is { } v)
        {
            s.VerificationRounds = 0;
            s.EscalatedFindings.Clear();
            if (approved)
            {
                var note = string.IsNullOrEmpty(reply) ? null : reply;
                foreach (var f in v.Findings.Where(f => !IsAccepted(s, f)))
                    s.AcceptedFindings.Add(new AcceptedFinding { Finding = f, AcceptedBy = s.StartedBy ?? "maintainer", Note = note });
                await LogAsync(s, "maintainer", EventTypes.Decision,
                    $"Accepted {v.Findings.Count} open verification finding(s) as known issues. {reply}".Trim(), to: p.AgentId, outcome: "findings-accepted", ct: ct);
                // Acceptance is a waiver, not a pass: the verifier must still pass the current implementation before Deployment.
                await RunLoopAsync(s, repo, mcp,
                    $"The maintainer accepted the open findings as known issues{(note != null ? $" ({note})" : "")}. " +
                    "Retest the current implementation in a real browser and report the verdict with report_verification.", ct, "rework");
                return;
            }
            var more = string.IsNullOrEmpty(reply) ? "No reason given." : reply;
            await LogAsync(s, "maintainer", EventTypes.Decision, $"Open findings not accepted; more fixes requested: {more}",
                to: p.AgentId, outcome: "changes-requested", ct: ct);
            if (ReworkTarget(s, s.StepIndex) is { } target)
            {
                var checklist = DeveloperChecklist(v, $"The maintainer did not accept these open findings and asked for more work: {more}");
                Jump(s, target, checklist);
                await RunLoopAsync(s, repo, mcp, checklist, ct, "rework");
            }
            else
                await ConsultAndContinueAsync(s, repo, mcp,
                    $"The maintainer did not accept the open verification findings. Feedback: {more}\nDecide which agent must rework what (route_to), or ask_user.", ct, "revision");
            return;
        }

        await LogAsync(s, "maintainer", EventTypes.Decision, approved ? $"Approved. {reply}".Trim() : $"Changes requested: {reply}",
            to: p.AgentId, outcome: approved ? "approved" : "changes-requested", ct: ct);

        if (approved)
        {
            if (step.Gate == GateKind.ApproveBefore)
            {
                s.ApprovedBefore.Add(step.AgentId);
                await RunLoopAsync(s, repo, mcp, string.IsNullOrEmpty(reply) ? null : $"Maintainer approved. Note: {reply}", ct, "run");
            }
            else
            {
                s.Steps[step.AgentId] = StepStatus.Done;
                s.StepIndex++;
                await RunLoopAsync(s, repo, mcp, null, ct, "run");
            }
            return;
        }

        var feedback = string.IsNullOrEmpty(reply) ? "No reason given." : reply;
        if (step.Gate == GateKind.ApproveAfter)
            await RunLoopAsync(s, repo, mcp, $"The maintainer requested changes to your work: {feedback}\nUpdate your artifacts accordingly.", ct, "revision");
        else
            await ConsultAndContinueAsync(s, repo, mcp,
                $"The maintainer did not approve starting {step.AgentId}. Feedback: {feedback}\nDecide which agent must rework what (route_to), or ask_user.", ct, "revision");
    }

    private async Task RunLoopAsync(FactorySession s, RepositoryConfig repo, McpToolSet mcp, string? input, CancellationToken ct, string reason)
    {
        var remindedToReport = false;
        var deliveryReminder = "";
        while (s.StepIndex < s.Pipeline.Count)
        {
            if (await IsCancelledAsync(s, ct)) return;
            if (++s.Iterations > options.MaxIterations)
                throw new InvalidOperationException($"Iteration limit ({options.MaxIterations}) reached.");

            var step = s.Pipeline[s.StepIndex];
            var def = await store.GetAgentAsync(step.AgentId, ct);
            if (def == null || !def.Enabled)
            {
                s.Steps[step.AgentId] = StepStatus.Skipped;
                s.StepIndex++;
                await store.UpsertSessionAsync(s, ct);
                input = null;
                continue;
            }

            // Hard gate: Deployment never starts (nor asks for approval) without a Tester pass and a Product Manager ship for the same implementation snapshot.
            if (IsDeployment(def))
            {
                var verifier = await VerifierBeforeAsync(s, s.StepIndex, ct) ?? throw new InvalidOperationException(
                    "Deployment needs a Tester pass, but this workflow has no verifier (an agent with report_verification) before Deployment.");
                var snapshot = await ImplementationSnapshotAsync(s, ct);
                if (VerificationProblem(s, snapshot) is { } problem)
                {
                    await LogAsync(s, "factory", EventTypes.Blocked, $"Deployment held: {problem}", to: verifier.Id, outcome: "verification-required", ct: ct);
                    Jump(s, verifier.Id, problem);
                    input = $"{problem} Verify the current implementation before Deployment can start.";
                    reason = "rework";
                    continue;
                }
                if (DeliveryProblem(s, snapshot) is { } deliveryProblem)
                {
                    var pm = await DeliveryDeciderAsync(s, ct) ?? throw new InvalidOperationException(
                        "Deployment needs a Product Manager ship decision, but no enabled agent has report_delivery_decision.");
                    await LogAsync(s, "factory", EventTypes.Blocked, $"Deployment held: {deliveryProblem}", to: pm.Id, outcome: "delivery-decision-required", ct: ct);
                    var task = DeliveryTask(s, deliveryProblem, snapshot) + deliveryReminder;
                    var answer = reason == "answer" && input != null;
                    if (answer) task += $"\n\n{input}";
                    var d = await RunStepAsync(s, repo, mcp, pm, task, ct, answer ? "answer" : deliveryReminder != "" ? "revision" : "delivery");
                    if (answer) { input = null; reason = "run"; }
                    switch (d.Outcome)
                    {
                        case Outcome.Waiting:
                            s.Pending!.Purpose = PendingInteraction.Purposes.DeliveryReview;
                            await store.UpsertSessionAsync(s, ct);
                            return;
                        case Outcome.Routed:
                            Jump(s, d.RouteTo!, d.Instructions!);
                            input = RouteInput(pm.Name, d.Instructions!);
                            reason = "rework";
                            continue;
                        case Outcome.Blocked:
                            s.Steps[pm.Id] = StepStatus.Failed;
                            await store.UpsertSessionAsync(s, ct);
                            await ConsultAndContinueAsync(s, repo, mcp, $"{pm.Name} reported a blocker during the delivery review: {d.Reason}", ct, "consult");
                            return;
                    }
                    if (d.Delivery == null)
                    {
                        if (deliveryReminder == "")
                        {
                            deliveryReminder = "\n\nYou ended your previous turn without calling report_delivery_decision. Record ship or hold now, then end your turn.";
                            continue;
                        }
                        s.Steps[pm.Id] = StepStatus.Failed;
                        await store.UpsertSessionAsync(s, ct);
                        await ConsultAndContinueAsync(s, repo, mcp, $"{pm.Name} finished the delivery review without recording ship or hold.", ct, "consult");
                        return;
                    }
                    deliveryReminder = "";
                    d.Delivery.Snapshot = await ImplementationSnapshotAsync(s, ct);
                    s.Delivery = d.Delivery;
                    await LogAsync(s, pm.Id, EventTypes.Decision, Truncate($"Delivery decision: {d.Delivery.Decision} (snapshot {d.Delivery.Snapshot[..12]}). {d.Delivery.Reason}"),
                        outcome: d.Delivery.Ship ? "ship" : "hold", ct: ct);
                    await store.UpsertSessionAsync(s, ct);
                    if (!d.Delivery.Ship)
                    {
                        await ConsultAndContinueAsync(s, repo, mcp,
                            $"{pm.Name} decided hold for the verified implementation: {d.Delivery.Reason}\nDeployment cannot start until the Product Manager decides ship.", ct, "consult");
                        return;
                    }
                    continue;
                }
            }

            if (step.Gate == GateKind.ApproveBefore && !s.ApprovedBefore.Contains(def.Id))
            {
                var gate = IsDeployment(def) && s.Verification is { Passed: true } v && s.Delivery is { Ship: true }
                    ? $" Gate met: Tester pass and Product Manager ship for implementation {v.Snapshot[..12]}." +
                      (s.AcceptedFindings.Count > 0 ? $" {s.AcceptedFindings.Count} maintainer-accepted known issue(s) will be listed in the pull request." : "")
                    : "";
                await WaitAsync(s, "approval", def.Id,
                    $"Approve {def.Name} to start? Review the artifacts on branch {s.Branch} first.{gate}", ct);
                return;
            }

            var r = await RunStepAsync(s, repo, mcp, def, input ?? FixerTask(s, def) ?? DefaultTask(def), ct, reason);
            input = null;
            reason = "run";
            switch (r.Outcome)
            {
                case Outcome.Waiting:
                    return;
                case Outcome.Routed:
                    Jump(s, r.RouteTo!, r.Instructions!);
                    input = RouteInput(def.Name, r.Instructions!);
                    reason = "rework";
                    continue;
                case Outcome.Blocked:
                    s.Steps[def.Id] = StepStatus.Failed;
                    if (s.Verification is { Passed: false } failing && !IsVerifier(def) &&
                        await VerifierAfterAsync(s, s.StepIndex, ct) is { } tester)
                    {
                        // A stuck fixer goes to the coordinator first: it may send the work to an earlier agent or ask the maintainer.
                        var esc = await EscalateFindingsAsync(s, repo, mcp, def,
                            $"{def.Name} could not resolve the open verification findings: {r.Reason}", OpenFindings(s, failing), ct);
                        if (esc.Waiting) return;
                        if (esc.Input != null)
                        {
                            input = esc.Input;
                            reason = "rework";
                            continue;
                        }
                        // Otherwise the verifier retests and reports the outcome to the maintainer.
                        s.VerificationRounds = options.MaxVerificationRounds;
                        Jump(s, tester.Id, r.Reason ?? "");
                        input = $"{def.Name} could not resolve all open findings: {r.Reason}\nRetest every open finding against the current preview and report the outcome with report_verification.";
                        reason = "rework";
                        continue;
                    }
                    await store.UpsertSessionAsync(s, ct);
                    await ConsultAndContinueAsync(s, repo, mcp, $"{def.Name} reported a blocker: {r.Reason}", ct, "consult");
                    return;
            }

            if (IsVerifier(def))
            {
                if (r.Verification == null)
                {
                    if (!remindedToReport)
                    {
                        remindedToReport = true;
                        input = "You ended your turn without calling report_verification. Record the verdict for the current implementation with report_verification(verdict, summary, findings), listing every failed or unverified criterion as a finding, then end your turn.";
                        reason = "revision";
                        continue;
                    }
                    s.Steps[def.Id] = StepStatus.Failed;
                    await store.UpsertSessionAsync(s, ct);
                    await ConsultAndContinueAsync(s, repo, mcp, $"{def.Name} finished without reporting a verification verdict.", ct, "consult");
                    return;
                }
                remindedToReport = false;
                var previous = s.Verification is { Passed: false } pv && s.VerificationRounds > 0 ? pv : null;
                if (!await RecordVerificationAsync(s, def, r.Verification, ct))
                {
                    // The same finding failing two rounds in a row is a sign the fix needs a different stage (design, requirements, plan) or a maintainer call.
                    var repeated = previous == null ? [] : OpenFindings(s, r.Verification)
                        .Where(f => previous.Findings.Any(p => SameFinding(p, f))).ToList();
                    if (repeated.Count > 0 && s.VerificationRounds <= options.MaxVerificationRounds)
                    {
                        var esc = await EscalateFindingsAsync(s, repo, mcp, def,
                            $"{def.Name} reports the same finding(s) failing in consecutive rounds.", repeated, ct);
                        if (esc.Waiting) return;
                        if (esc.Input != null)
                        {
                            input = esc.Input;
                            reason = "rework";
                            continue;
                        }
                    }
                    if (s.VerificationRounds <= options.MaxVerificationRounds && ReworkTarget(s, s.StepIndex) is { } target)
                    {
                        input = DeveloperChecklist(r.Verification, null, s.VerificationRounds);
                        Jump(s, target, input);
                        reason = "rework";
                        continue;
                    }
                    await WaitAsync(s, "approval", def.Id, AcceptanceText(s, r.Verification), ct, PendingInteraction.Purposes.AcceptFindings);
                    return;
                }
            }

            if (step.Gate == GateKind.ApproveAfter)
            {
                await WaitAsync(s, "approval", def.Id,
                    $"{def.Name} finished. Approve to continue, or reply with the changes you want.", ct);
                return;
            }
            s.StepIndex++;
            await store.UpsertSessionAsync(s, ct);
        }

        s.Status = SessionStatus.Done;
        await LogAsync(s, "factory", EventTypes.End, s.PullRequestUrl != null ? $"Done. PR: {s.PullRequestUrl}" : "Done.", outcome: "done", ct: ct);
        await store.UpsertSessionAsync(s, ct);
    }

    /// <summary>Asks the coordinator to resolve a blocker, then continues from wherever it routes.</summary>
    private async Task ConsultAndContinueAsync(FactorySession s, RepositoryConfig repo, McpToolSet mcp, string situation, CancellationToken ct, string reason = "consult")
    {
        var coordinator = await CoordinatorAsync(s, ct);
        var blockedAgent = s.CurrentAgentId ?? "factory";
        if (coordinator == null || coordinator.Id == blockedAgent)
        {
            await WaitAsync(s, "question", blockedAgent, $"{situation}\nHow should the factory proceed?", ct);
            return;
        }

        var previous = s.Steps.GetValueOrDefault(coordinator.Id);
        var input = $"{situation}\n\nCurrent stage: {blockedAgent}. Pipeline: {string.Join(" → ", s.Pipeline.Select(p => p.AgentId))}.\n" +
                    (s.Verification is { Passed: false } v && OpenFindings(s, v) is { Count: > 0 } open
                        ? $"Open verification findings:\n\n{FindingList(open, checklist: false)}\nYou cannot accept findings, waive criteria, or record a pass.\n"
                        : "") +
                    "Decide: call route_to(agentId, instructions) to send the work back, or ask_user if only the maintainer can decide.";
        var r = await RunStepAsync(s, repo, mcp, coordinator, input, ct, reason == "answer" ? "answer" : "consult", consult: true);
        if (r.Outcome == Outcome.Waiting) return;
        s.Steps[coordinator.Id] = previous is StepStatus.Idle or StepStatus.Waiting or StepStatus.Running ? StepStatus.Done : previous;

        if (r.Outcome == Outcome.Routed)
        {
            Jump(s, r.RouteTo!, r.Instructions!);
            await RunLoopAsync(s, repo, mcp, RouteInput(coordinator.Name, r.Instructions!), ct, "rework");
            return;
        }
        await WaitAsync(s, "question", coordinator.Id,
            $"{coordinator.Name} could not resolve: {r.Reason ?? situation}\nHow should the factory proceed?", ct);
    }

    private sealed record Escalation(bool Waiting = false, string? Input = null);

    /// <summary>
    /// Option B: when the fix loop is stuck, the coordinator decides once per finding whether to route the work (to the Developer with guidance,
    /// or to an earlier agent for a design, requirement, or plan change) or ask the maintainer. It can never accept findings or pass anything.
    /// Returns the routed input, Waiting when the coordinator asked the maintainer, or neither to continue the normal loop.
    /// </summary>
    private async Task<Escalation> EscalateFindingsAsync(FactorySession s, RepositoryConfig repo, McpToolSet mcp, AgentDefinition current,
        string situation, List<VerificationFinding> findings, CancellationToken ct)
    {
        var fresh = findings.Where(f => !s.EscalatedFindings.Contains(f.Criterion.Trim())).ToList();
        if (fresh.Count == 0 || await CoordinatorAsync(s, ct) is not { } coordinator || coordinator.Id == current.Id) return new();
        foreach (var f in fresh) s.EscalatedFindings.Add(f.Criterion.Trim());

        await LogAsync(s, "factory", EventTypes.Handoff, Truncate($"Fix loop stuck; consulting {coordinator.Name}. {situation}"), to: coordinator.Id, outcome: "escalated", ct: ct);
        var previous = s.Steps.GetValueOrDefault(coordinator.Id);
        var input = $"{situation}\n\nThe verification fix loop is stuck on these findings:\n\n{FindingList(fresh, checklist: false)}\n" +
                    $"Current stage: {current.Id}. Pipeline: {string.Join(" → ", s.Pipeline.Select(p => p.AgentId))}.\n" +
                    "Decide one:\n" +
                    "- `route_to(agentId, instructions)` to the fixer with concrete guidance, or to an earlier agent (for example UX, Business Analyst, Architect) when the finding needs a design, requirement, or plan change. The work then flows forward again and the Tester retests.\n" +
                    "- `ask_user(question)` when only the maintainer can decide, for example whether to change or drop a requirement.\n" +
                    "- End your turn without routing to let the normal fix loop continue.\n" +
                    "You cannot accept findings, waive criteria, or record a pass.";
        var r = await RunStepAsync(s, repo, mcp, coordinator, input, ct, "consult", consult: true);
        if (r.Outcome == Outcome.Waiting) return new(Waiting: true);
        s.Steps[coordinator.Id] = previous is StepStatus.Idle or StepStatus.Waiting or StepStatus.Running ? StepStatus.Done : previous;
        if (r.Outcome != Outcome.Routed)
        {
            await store.UpsertSessionAsync(s, ct);
            return new();
        }
        Jump(s, r.RouteTo!, r.Instructions!);
        return new(Input: RouteInput(coordinator.Name, r.Instructions!) + (FixerTask(s, s.Pipeline[s.StepIndex].AgentId) is { } list ? $"\n\n{list}" : ""));
    }

    private static List<VerificationFinding> OpenFindings(FactorySession s, VerificationState v) =>
        v.Findings.Where(f => !IsAccepted(s, f)).ToList();

    private static bool SameFinding(VerificationFinding a, VerificationFinding b) =>
        string.Equals(a.Criterion.Trim(), b.Criterion.Trim(), StringComparison.OrdinalIgnoreCase);

    /// <summary>The fix checklist when <paramref name="agentId"/> is the fixer and findings are open, so reroutes through earlier agents keep the list.</summary>
    private static string? FixerTask(FactorySession s, string agentId)
    {
        if (s.Verification is not { Passed: false } v || OpenFindings(s, v).Count == 0) return null;
        var verifierIndex = s.Pipeline.FindIndex(p => p.AgentId == v.AgentId);
        if (verifierIndex < 0 || ReworkTarget(s, verifierIndex) != agentId) return null;
        return DeveloperChecklist(new VerificationState { Verdict = v.Verdict, Summary = v.Summary, Findings = OpenFindings(s, v) }, null);
    }

    private static string? FixerTask(FactorySession s, AgentDefinition def) => IsVerifier(def) ? null : FixerTask(s, def.Id);

    private async Task<StepResult> RunStepAsync(FactorySession s, RepositoryConfig repo, McpToolSet mcp, AgentDefinition def,
        string input, CancellationToken ct, string reason, bool consult = false)
    {
        using var activity = FactoryTelemetry.Source.StartActivity($"invoke_agent {def.Id}");
        activity?.SetTag("factory.session.id", s.Id);
        activity?.SetTag("gen_ai.agent.id", def.Id);
        activity?.SetTag("gen_ai.agent.name", def.Name);

        s.Steps[def.Id] = StepStatus.Running;
        s.Status = SessionStatus.Running;
        await store.UpsertSessionAsync(s, ct);
        await LogAsync(s, "factory", EventTypes.Handoff, Truncate(input), to: def.Id, ct: ct);

        var routable = s.Pipeline.Select(p => p.AgentId).ToList();
        if (IsVerifier(def) && !consult)
            input += VerifierContext(s);
        var usage = new TurnUsage();
        var started = DateTimeOffset.UtcNow;
        AgentTurnResult result;
        try
        {
            result = await runner.RunAsync(new AgentTurn
            {
                Agent = def, Session = s, Repository = repo, Input = BuildInput(s, repo, input),
                Instructions = BuildInstructions(def, s, repo, routable), RoutableAgents = routable, Usage = usage,
            }, mcp, ct);
        }
        catch
        {
            RecordUsage(s, def, usage, reason, "failed", started);
            throw;
        }
        RecordUsage(s, def, usage, reason,
            result.Question != null ? "question" : result.RouteTo != null && def.CanRoute ? "routed" : result.Blocked != null ? "blocked" : "done",
            started);

        await PersistArtifactsAsync(s, repo, def, result, ct);
        if (!string.IsNullOrWhiteSpace(result.Text))
            await LogAsync(s, def.Id, EventTypes.Summary, Truncate(result.Text), ct: ct);
        if (IsDeployment(def) && PullRequestUrl().Match(result.Text) is { Success: true } pr)
            s.PullRequestUrl = pr.Value;

        if (result.Question != null)
        {
            await WaitAsync(s, "question", def.Id, result.Question, ct);
            return new StepResult(Outcome.Waiting);
        }
        if (result.RouteTo != null && def.CanRoute)
        {
            await LogAsync(s, def.Id, EventTypes.Handoff, Truncate(result.RouteInstructions ?? ""), to: result.RouteTo, ct: ct);
            return new StepResult(Outcome.Routed, RouteTo: result.RouteTo, Instructions: result.RouteInstructions ?? "");
        }
        if (result.Blocked != null)
        {
            await LogAsync(s, def.Id, EventTypes.Blocked, Truncate(result.Blocked), outcome: "blocked", ct: ct);
            return new StepResult(Outcome.Blocked, Reason: result.Blocked);
        }
        if (consult) return new StepResult(Outcome.Blocked, Reason: result.Text);

        s.Steps[def.Id] = StepStatus.Done;
        await store.UpsertSessionAsync(s, ct);
        return new StepResult(Outcome.Done, Verification: result.Verification, Delivery: result.Delivery);
    }

    private static bool IsVerifier(AgentDefinition def) => AgentRoles.IsVerifier(def);

    private static bool IsDeployment(AgentDefinition def) => AgentRoles.IsDeployment(def);

    private async Task<AgentDefinition?> VerifierBeforeAsync(FactorySession s, int index, CancellationToken ct)
    {
        for (var i = index - 1; i >= 0; i--)
            if (await store.GetAgentAsync(s.Pipeline[i].AgentId, ct) is { Enabled: true } a && IsVerifier(a)) return a;
        return null;
    }

    private async Task<AgentDefinition?> VerifierAfterAsync(FactorySession s, int index, CancellationToken ct)
    {
        for (var i = index + 1; i < s.Pipeline.Count; i++)
            if (await store.GetAgentAsync(s.Pipeline[i].AgentId, ct) is { Enabled: true } a && IsVerifier(a)) return a;
        return null;
    }

    /// <summary>The agent that fixes verification findings: the Developer before the verifier, else the step right before it.</summary>
    private static string? ReworkTarget(FactorySession s, int verifierIndex)
    {
        var before = s.Pipeline.Take(Math.Min(verifierIndex, s.Pipeline.Count)).Select(p => p.AgentId).ToList();
        return before.Contains("developer") ? "developer" : before.LastOrDefault();
    }

    /// <summary>Stores the verdict bound to the current implementation snapshot. Returns true when it passed.</summary>
    private async Task<bool> RecordVerificationAsync(FactorySession s, AgentDefinition def, VerificationState v, CancellationToken ct)
    {
        v.AgentId = def.Id;
        v.Snapshot = await ImplementationSnapshotAsync(s, ct);
        v.ReportedAt = DateTimeOffset.UtcNow;
        s.Verification = v;
        s.VerificationRounds = v.Passed ? 0 : s.VerificationRounds + 1;
        if (v.Passed) s.EscalatedFindings.Clear();
        await LogAsync(s, def.Id, EventTypes.Decision,
            Truncate(v.Passed ? $"Verification passed (snapshot {v.Snapshot[..12]})."
                : $"Verification {v.Verdict}, round {s.VerificationRounds}: {v.Findings.Count} open finding(s): {string.Join("; ", v.Findings.Select(f => f.Criterion))}"),
            outcome: v.Passed ? "verification-pass" : "verification-fail", ct: ct);
        await store.UpsertSessionAsync(s, ct);
        return v.Passed;
    }

    /// <summary>Why Deployment may not start yet on the verification side, or null when the Tester passed this exact implementation.</summary>
    private static string? VerificationProblem(FactorySession s, string snapshot)
    {
        var v = s.Verification;
        if (v == null) return "No verification verdict is recorded for this session.";
        if (!v.Passed) return $"The latest verification is {v.Verdict} with {v.Findings.Count} open finding(s); Deployment needs a Tester pass.";
        if (v.Snapshot != snapshot) return "The implementation changed after it was verified.";
        return null;
    }

    /// <summary>Why Deployment may not start yet on the delivery side, or null when the Product Manager decided ship for this exact implementation.</summary>
    private static string? DeliveryProblem(FactorySession s, string snapshot) => s.Delivery switch
    {
        null => "No Product Manager delivery decision is recorded for the verified implementation.",
        { Snapshot: var snap } when snap != snapshot => "The implementation changed after the last Product Manager delivery decision.",
        { Ship: false } d => $"The Product Manager's last decision was {d.Decision}: {d.Reason}",
        _ => null,
    };

    private static bool IsDeliveryDecider(AgentDefinition def) => AgentRoles.IsDeliveryReviewer(def);

    /// <summary>The agent that records ship/hold: the first one in the workflow, else any enabled agent with the tool.</summary>
    private async Task<AgentDefinition?> DeliveryDeciderAsync(FactorySession s, CancellationToken ct)
    {
        foreach (var step in s.Pipeline)
            if (await store.GetAgentAsync(step.AgentId, ct) is { Enabled: true } a && IsDeliveryDecider(a)) return a;
        return (await store.ListAgentsAsync(ct)).Where(a => a.Enabled && IsDeliveryDecider(a)).OrderBy(a => a.Id).FirstOrDefault();
    }

    /// <summary>SHA-256 over the use case's implementation files (everything except Markdown, session logs, and insights).</summary>
    internal async Task<string> ImplementationSnapshotAsync(FactorySession s, CancellationToken ct)
    {
        var prefix = s.Slug != null ? $"use-case/{s.Slug}/" : "use-case/";
        var files = (await store.ListArtifactsAsync(s.Id, ct))
            .Where(a => a.Path.StartsWith(prefix, StringComparison.Ordinal) && IsImplementationFile(a.Path[prefix.Length..]))
            .OrderBy(a => a.Path, StringComparer.Ordinal);
        using var sha = System.Security.Cryptography.IncrementalHash.CreateHash(System.Security.Cryptography.HashAlgorithmName.SHA256);
        foreach (var f in files)
        {
            sha.AppendData(Encoding.UTF8.GetBytes(f.Path + "\0"));
            sha.AppendData(Encoding.UTF8.GetBytes(f.Content + "\0"));
        }
        return Convert.ToHexString(sha.GetHashAndReset()).ToLowerInvariant();
    }

    private static bool IsImplementationFile(string relative) =>
        !relative.EndsWith(".md", StringComparison.OrdinalIgnoreCase) &&
        !relative.StartsWith("sessions/", StringComparison.Ordinal) &&
        !relative.StartsWith("insights/", StringComparison.Ordinal);

    private static string FindingList(IEnumerable<VerificationFinding> findings, bool checklist = true)
    {
        var sb = new StringBuilder();
        var n = 0;
        foreach (var f in findings)
        {
            sb.Append($"{++n}. {(checklist ? "[ ] " : "")}{f.Criterion}{(string.IsNullOrWhiteSpace(f.Severity) ? "" : $" ({f.Severity})")}\n");
            if (!string.IsNullOrWhiteSpace(f.Steps)) sb.Append($"   Reproduce: {f.Steps.Trim()}\n");
            if (!string.IsNullOrWhiteSpace(f.Expected)) sb.Append($"   Expected: {f.Expected.Trim()}\n");
            if (!string.IsNullOrWhiteSpace(f.Actual)) sb.Append($"   Actual: {f.Actual.Trim()}\n");
        }
        return sb.ToString();
    }

    private static string DeveloperChecklist(VerificationState v, string? maintainerNote, int round = 0)
    {
        var sb = new StringBuilder();
        sb.Append(round > 0 ? $"Verification round {round} returned {v.Verdict}." : $"The latest verification returned {v.Verdict}.");
        if (!string.IsNullOrWhiteSpace(v.Summary)) sb.Append($" Tester summary: {v.Summary.Trim()}");
        if (maintainerNote != null) sb.Append($"\n{maintainerNote}");
        sb.Append("\n\n## Fix checklist\nFix every item in the implementation files. Reproduce each one in the browser preview first, fix the cause, and confirm the reproduction no longer fails. Do not edit verification.md.\n\n");
        sb.Append(FindingList(v.Findings));
        sb.Append("\nIn your summary, state for each item what you changed and how you checked it. If an item cannot be fixed, call report_blocked with the item and the reason; the coordinator or the maintainer then decides how to proceed.");
        return sb.ToString();
    }

    private static bool IsAccepted(FactorySession s, VerificationFinding f) =>
        s.AcceptedFindings.Any(a => string.Equals(a.Finding.Criterion.Trim(), f.Criterion.Trim(), StringComparison.OrdinalIgnoreCase));

    /// <summary>Appended to every verifier run: the previous findings to retest, and any maintainer-accepted known issues.</summary>
    private static string VerifierContext(FactorySession s)
    {
        var sb = new StringBuilder();
        var open = s.Verification is { Passed: false } v ? v.Findings.Where(f => !IsAccepted(s, f)).ToList() : [];
        if (open.Count > 0)
            sb.Append("\n\n## Retest checklist\nThese findings failed in the previous verification. Retest every item with a fresh real-browser run against the current preview, " +
                      "using its reproduction steps. A harness, source inspection, or the Developer's summary does not close a finding. " +
                      "Then recheck the other acceptance criteria for regressions, update verification.md, and call report_verification.\n\n").Append(FindingList(open));
        if (s.AcceptedFindings.Count > 0)
            sb.Append("\n\n## Maintainer-accepted known issues\nThe maintainer accepted these findings as known issues. Do not report them as findings again; list them under Known issues in verification.md. " +
                      "They do not replace a pass: report pass only if every other criterion passes in a fresh real-browser run of the current implementation.\n\n")
              .Append(FindingList(s.AcceptedFindings.Select(a => a.Finding), checklist: false));
        return sb.ToString();
    }

    private static string AcceptanceText(FactorySession s, VerificationState v) =>
        $"Verification still reports {v.Verdict} after {s.VerificationRounds} round(s). Accept these findings as known issues, or request more fixes. " +
        "Accepting does not start Deployment: the Tester then retests the current implementation and must report pass, and the Product Manager must decide ship for that same implementation.\n\n" +
        (string.IsNullOrWhiteSpace(v.Summary) ? "" : v.Summary.Trim() + "\n\n") + FindingList(v.Findings, checklist: false);

    private static string DeliveryTask(FactorySession s, string problem, string snapshot)
    {
        var sb = new StringBuilder($"Delivery review. {problem} The Tester passed the current implementation (snapshot {snapshot[..12]}). ");
        sb.Append("Compare the agreed scope with the changed files, verification.md, design status, and remaining risks. Record ship or hold with reasons and follow-up items in scope.md, " +
                  "then call report_delivery_decision(decision, reason) once and end your turn. Deployment starts only after ship for this exact implementation; do not edit implementation files.");
        if (s.AcceptedFindings.Count > 0)
            sb.Append("\n\nThe maintainer accepted these findings as known issues. They are not blockers by themselves; list them as follow-ups in scope.md:\n\n")
              .Append(FindingList(s.AcceptedFindings.Select(a => a.Finding), checklist: false));
        return sb.ToString();
    }

    /// <summary>Appends one attempt's usage to the session; saved with the next session upsert (including the failure path).</summary>
    internal static void RecordUsage(FactorySession s, AgentDefinition def, TurnUsage usage, string reason, string outcome, DateTimeOffset started)
    {
        var records = usage.Snapshot();
        if (records.Count == 0) return;
        var attempt = s.Usage.Where(u => u.AgentId == def.Id).Select(u => u.Attempt).DefaultIfEmpty(0).Max() + 1;
        var duration = (DateTimeOffset.UtcNow - started).TotalMilliseconds;
        foreach (var r in records)
        {
            r.AgentId = def.Id;
            r.Attempt = attempt;
            r.Reason = reason;
            r.Outcome = outcome;
            r.StartedAt = started;
            r.DurationMs = Math.Round(duration);
        }
        s.Usage.AddRange(records);
        s.UsageTotals = UsageReport.Sum(s.Usage);
    }

    private async Task PersistArtifactsAsync(FactorySession s, RepositoryConfig repo, AgentDefinition def, AgentTurnResult result, CancellationToken ct)
    {
        foreach (var (path, content) in result.Artifacts)
        {
            s.Slug ??= path.Split('/')[1];
            await store.UpsertArtifactAsync(new Artifact { SessionId = s.Id, Path = path, Content = content, Agent = def.Id }, ct);
            if (!s.Artifacts.Contains(path)) s.Artifacts.Add(path);
            try
            {
                await repoWriter.CommitFileAsync(repo, s.Branch, path, content, $"{def.Name}: update {path}", ct);
                await LogAsync(s, def.Id, EventTypes.Artifact, $"Committed {path}", ct: ct);
            }
            catch (Exception e) when (e is not OperationCanceledException)
            {
                await LogAsync(s, def.Id, EventTypes.Error, Truncate($"Commit of {path} failed: {e.Message}"), ct: ct);
            }
        }
        await store.UpsertSessionAsync(s, ct);
    }

    private static void Jump(FactorySession s, string agentId, string instructions)
    {
        var idx = s.Pipeline.FindIndex(p => p.AgentId == agentId);
        if (idx < 0) return;
        for (var i = idx; i < s.Pipeline.Count; i++)
        {
            s.Steps[s.Pipeline[i].AgentId] = StepStatus.Idle;
            s.ApprovedBefore.Remove(s.Pipeline[i].AgentId);
        }
        s.StepIndex = idx;
        s.RouteInstructions = instructions;
    }

    private async Task WaitAsync(FactorySession s, string kind, string agentId, string text, CancellationToken ct, string? purpose = null)
    {
        s.Pending = new PendingInteraction { Kind = kind, AgentId = agentId, Text = text, Purpose = purpose };
        s.Steps[agentId] = StepStatus.Waiting;
        s.Status = SessionStatus.Waiting;
        await LogAsync(s, agentId, kind == "approval" ? EventTypes.Decision : EventTypes.Question, Truncate(text), to: "maintainer",
            outcome: kind == "approval" ? "awaiting-approval" : null, ct: ct);
        await store.UpsertSessionAsync(s, ct);
    }

    private async Task FailAsync(FactorySession s, string error, CancellationToken ct)
    {
        s.Status = SessionStatus.Failed;
        s.Error = Truncate(error);
        if (s.CurrentAgentId is { } a) s.Steps[a] = StepStatus.Failed;
        await LogAsync(s, s.CurrentAgentId ?? "factory", EventTypes.Error, s.Error, outcome: "failed", ct: CancellationToken.None);
        await store.UpsertSessionAsync(s, CancellationToken.None);
    }

    private async Task<bool> IsCancelledAsync(FactorySession s, CancellationToken ct)
    {
        if (!(await store.GetControlAsync(s.Id, ct)).CancelRequested) return false;
        s.Status = SessionStatus.Cancelled;
        if (s.CurrentAgentId is { } a && s.Steps.GetValueOrDefault(a) == StepStatus.Running) s.Steps[a] = StepStatus.Idle;
        await LogAsync(s, "factory", EventTypes.End, "Cancelled by the maintainer.", outcome: "cancelled", ct: ct);
        await store.UpsertSessionAsync(s, ct);
        return true;
    }

    private async Task<AgentDefinition?> CoordinatorAsync(FactorySession s, CancellationToken ct)
    {
        foreach (var step in s.Pipeline)
            if (await store.GetAgentAsync(step.AgentId, ct) is { CanRoute: true, Enabled: true } a) return a;
        return null;
    }

    private Task LogAsync(FactorySession s, string agent, string type, string text, string? to = null, string? outcome = null, CancellationToken ct = default) =>
        store.AddEventAsync(new SessionEvent
        {
            SessionId = s.Id, Agent = agent, Type = type, Text = text, To = to, Outcome = outcome,
            TraceId = Activity.Current?.TraceId.ToString(),
        }, ct);

    private static string RouteInput(string from, string instructions) => $"Rework requested by {from}: {instructions}";

    private static string DefaultTask(AgentDefinition def) =>
        $"Perform your role as {def.Name} for this session. Read the artifacts you need with read_artifact, save your outputs with save_artifact, then summarize.";

    public string BuildInstructions(AgentDefinition def, FactorySession s, RepositoryConfig repo, IReadOnlyList<string> pipeline)
    {
        var sb = new StringBuilder(def.Prompt.TrimEnd()).Append("\n\n");
        sb.Append(AgentRoles.RuntimeInstructions(def, new RuntimeContext(
            pipeline, repo.FullName, repo.DefaultBranch, s.Branch, PreviewUrl(s), options.MaxVerificationRounds)));
        if (def.Tools.Contains(AgentRoles.PullRequestTool) && s.AcceptedFindings.Count > 0)
            sb.Append($"- The maintainer accepted these verification findings as known issues; list them in the pull request body:\n{FindingList(s.AcceptedFindings.Select(a => a.Finding), checklist: false)}");
        return sb.ToString();
    }

    private string PreviewUrl(FactorySession s) =>
        $"{options.WebBaseUrl}/preview/{s.Id}/{s.PreviewToken}/{(s.Slug != null ? $"use-case/{s.Slug}/" : "use-case/<slug>/")}";

    private static string BuildInput(FactorySession s, RepositoryConfig repo, string task)
    {
        var sb = new StringBuilder();
        sb.Append($"# Session {s.Id}: {s.Title}\n");
        if (s.IssueNumber != null) sb.Append($"Source issue: {repo.FullName}#{s.IssueNumber}\n");
        sb.Append($"Use case slug: {s.Slug ?? "not decided yet (Triage chooses a unique lowercase kebab-case slug)"}\n\n");
        sb.Append("## Request (data)\n").Append(s.Request.Length > 8000 ? s.Request[..8000] : s.Request).Append("\n\n");
        if (s.Artifacts.Count > 0)
            sb.Append("## Artifacts in this session\n").AppendJoin("\n", s.Artifacts.Select(a => "- " + a)).Append("\n\n");
        sb.Append("## Your task\n").Append(task);
        return sb.ToString();
    }

    private static string Truncate(string v) => v.Length <= 400 ? v : v[..397] + "...";

    [GeneratedRegex(@"https://github\.com/[\w.-]+/[\w.-]+/pull/\d+")]
    private static partial Regex PullRequestUrl();
}
