namespace Factory.Core;

public static class ToolCatalog
{
    public static readonly string[] Known =
    [
        "factory:save_artifact", "factory:ask_user", "factory:report_blocked",         "factory:route_to", "factory:report_verification", "factory:report_delivery_decision",
        "github:get_file_contents", "github:search_code", "github:search_repositories", "github:list_branches",
        "github:list_commits", "github:get_commit", "github:issue_read", "github:get_issue",
        "github:search_pull_requests", "github:list_pull_requests", "github:pull_request_read",
        "github:create_pull_request", "github:create_branch", "github:create_or_update_file", "github:push_files",
        "github:*", "playwright:*",
    ];
}

public static class Sessions
{
    /// <summary>Creates a session with a snapshot of a workflow (the default unless <paramref name="workflowId"/> is given). It waits for someone to press Play.</summary>
    public static async Task<FactorySession> CreateAsync(IFactoryStore store, RepositoryConfig repo,
        string title, string request, int? issueNumber, string createdBy, CancellationToken ct = default, string? workflowId = null)
    {
        var workflow = await Workflows.ResolveAsync(store, workflowId, ct)
            ?? throw new InvalidOperationException(string.IsNullOrWhiteSpace(workflowId) ? "No workflow configured." : $"Unknown workflow '{workflowId}'.");
        var session = new FactorySession
        {
            Title = title.Length > 200 ? title[..200] : title,
            Request = request.Length > 20_000 ? request[..20_000] : request,
            RepositoryId = repo.Id,
            IssueNumber = issueNumber,
            CreatedBy = createdBy,
            Status = SessionStatus.NotStarted,
        };
        session.Branch = $"factory/{session.Id}";
        Workflows.Assign(session, workflow);
        await store.UpsertSessionAsync(session, ct);
        await store.AddEventAsync(new SessionEvent
        {
            SessionId = session.Id, Agent = "maintainer", Type = EventTypes.Start,
            Text = (issueNumber != null ? $"Created from issue #{issueNumber}" : "Created from the factory UI") + $" with workflow {workflow.Name}. Waiting for Play.",
        }, ct);
        return session;
    }

    /// <summary>Switches a session that has not started yet to another workflow.</summary>
    public static async Task<bool> ChangeWorkflowAsync(IFactoryStore store, FactorySession session, PipelineDefinition workflow,
        string changedBy, CancellationToken ct = default)
    {
        if (session.Status != SessionStatus.NotStarted) return false;
        if (session.WorkflowId == workflow.Id) return true;
        Workflows.Assign(session, workflow);
        await store.UpsertSessionAsync(session, ct);
        await store.AddEventAsync(new SessionEvent
        {
            SessionId = session.Id, Agent = "maintainer", Type = EventTypes.User, Text = $"{changedBy} chose workflow {workflow.Name}.",
        }, ct);
        return true;
    }

    /// <summary>Play: records who started the session (their GitHub connection serves Copilot agents) and queues it.</summary>
    public static async Task<bool> StartAsync(IFactoryStore store, IRunQueue queue, FactorySession session,
        string startedBy, string? ownerId, CancellationToken ct = default)
    {
        if (session.Status != SessionStatus.NotStarted) return false;
        session.Status = SessionStatus.Queued;
        session.StartedBy = startedBy;
        session.StartedAt = DateTimeOffset.UtcNow;
        session.OwnerId = ownerId;
        await store.UpsertSessionAsync(session, ct);
        await store.AddEventAsync(new SessionEvent
        {
            SessionId = session.Id, Agent = "maintainer", Type = EventTypes.Handoff, To = "factory", Text = $"Started by {startedBy}.",
        }, ct);
        await queue.EnqueueAsync(new RunMessage { SessionId = session.Id, Kind = "start" }, ct);
        return true;
    }

    /// <summary>Names of enabled agents in the session's pipeline that run on GitHub Copilot.</summary>
    public static async Task<List<string>> CopilotAgentsAsync(IFactoryStore store, FactorySession session, CancellationToken ct = default)
    {
        var names = new List<string>();
        foreach (var step in session.Pipeline)
            if (await store.GetAgentAsync(step.AgentId, ct) is { Enabled: true } a && ModelProviders.IsCopilot(a)) names.Add(a.Name);
        return names;
    }
}
