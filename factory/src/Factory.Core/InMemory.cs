using System.Collections.Concurrent;
using System.Text.Json;

namespace Factory.Core;

/// <summary>Process-local store for tests and offline development (FACTORY_DEV_INMEMORY=true). Documents are cloned like a real database.</summary>
public sealed class InMemoryFactoryStore : IFactoryStore
{
    private readonly ConcurrentDictionary<string, AgentDefinition> _agents = new();
    private readonly ConcurrentDictionary<string, RepositoryConfig> _repos = new();
    private readonly ConcurrentDictionary<string, FactorySession> _sessions = new();
    private readonly ConcurrentDictionary<string, Artifact> _artifacts = new();
    private readonly ConcurrentDictionary<string, Checkpoint> _checkpoints = new();
    private readonly ConcurrentDictionary<string, SessionControl> _controls = new();
    private readonly ConcurrentQueue<SessionEvent> _events = new();
    private readonly ConcurrentDictionary<string, PipelineDefinition> _pipelines = new();

    /// <summary>Raised with ("session", FactorySession) or ("event", SessionEvent) after writes.</summary>
    public event Action<string, object>? Changed;

    private static T Clone<T>(T value) => JsonSerializer.Deserialize<T>(JsonSerializer.Serialize(value, FactoryJson.Options), FactoryJson.Options)!;

    public Task<IReadOnlyList<AgentDefinition>> ListAgentsAsync(CancellationToken ct = default) =>
        Task.FromResult<IReadOnlyList<AgentDefinition>>(_agents.Values.Select(Clone).ToList());
    public Task<AgentDefinition?> GetAgentAsync(string id, CancellationToken ct = default) =>
        Task.FromResult(_agents.TryGetValue(id, out var a) ? Clone(a) : null);
    public Task UpsertAgentAsync(AgentDefinition agent, CancellationToken ct = default) { _agents[agent.Id] = Clone(agent); return Task.CompletedTask; }
    public Task DeleteAgentAsync(string id, CancellationToken ct = default) { _agents.TryRemove(id, out _); return Task.CompletedTask; }

    public Task<IReadOnlyList<PipelineDefinition>> ListPipelinesAsync(CancellationToken ct = default) =>
        Task.FromResult<IReadOnlyList<PipelineDefinition>>(_pipelines.Values.Select(Clone).ToList());
    public Task<PipelineDefinition?> GetPipelineAsync(string id, CancellationToken ct = default) =>
        Task.FromResult(_pipelines.TryGetValue(id, out var p) ? Clone(p) : null);
    public Task UpsertPipelineAsync(PipelineDefinition pipeline, CancellationToken ct = default) { _pipelines[pipeline.Id] = Clone(pipeline); return Task.CompletedTask; }
    public Task DeletePipelineAsync(string id, CancellationToken ct = default) { _pipelines.TryRemove(id, out _); return Task.CompletedTask; }

    public Task<IReadOnlyList<RepositoryConfig>> ListRepositoriesAsync(CancellationToken ct = default) =>
        Task.FromResult<IReadOnlyList<RepositoryConfig>>(_repos.Values.Select(Clone).ToList());
    public Task<RepositoryConfig?> GetRepositoryAsync(string id, CancellationToken ct = default) =>
        Task.FromResult(_repos.TryGetValue(id, out var r) ? Clone(r) : null);
    public Task UpsertRepositoryAsync(RepositoryConfig repo, CancellationToken ct = default) { _repos[repo.Id] = Clone(repo); return Task.CompletedTask; }
    public Task DeleteRepositoryAsync(string id, CancellationToken ct = default) { _repos.TryRemove(id, out _); return Task.CompletedTask; }

    public Task<IReadOnlyList<FactorySession>> ListSessionsAsync(int take, CancellationToken ct = default) =>
        Task.FromResult<IReadOnlyList<FactorySession>>(_sessions.Values.OrderByDescending(s => s.CreatedAt).Take(take).Select(Clone).ToList());
    public Task<IReadOnlyList<FactorySession>> ListActiveSessionsAsync(CancellationToken ct = default) =>
        Task.FromResult<IReadOnlyList<FactorySession>>(_sessions.Values.Where(s => Workflows.IsInProgress(s.Status)).Select(Clone).ToList());
    public Task<IReadOnlyList<UsageHistoryEntry>> ListUsageAsync(DateOnly from, DateOnly until, CancellationToken ct = default) =>
        Task.FromResult<IReadOnlyList<UsageHistoryEntry>>(_sessions.Values
            .SelectMany(s => s.Usage
                .Where(u => DateOnly.FromDateTime(u.StartedAt.UtcDateTime) >= from && DateOnly.FromDateTime(u.StartedAt.UtcDateTime) < until)
                .Select(u => new UsageHistoryEntry(s.Id, s.Title, s.WorkflowId, s.WorkflowName, Clone(u))))
            .ToList());
    public Task<FactorySession?> GetSessionAsync(string id, CancellationToken ct = default) =>
        Task.FromResult(_sessions.TryGetValue(id, out var s) ? Clone(s) : null);
    public Task UpsertSessionAsync(FactorySession session, CancellationToken ct = default)
    {
        session.UpdatedAt = DateTimeOffset.UtcNow;
        _sessions[session.Id] = Clone(session);
        Changed?.Invoke("session", Clone(session));
        return Task.CompletedTask;
    }

    public Task AddEventAsync(SessionEvent evt, CancellationToken ct = default)
    {
        _events.Enqueue(Clone(evt));
        Changed?.Invoke("event", Clone(evt));
        return Task.CompletedTask;
    }
    public Task<IReadOnlyList<SessionEvent>> ListEventsAsync(string sessionId, CancellationToken ct = default) =>
        Task.FromResult<IReadOnlyList<SessionEvent>>(_events.Where(e => e.SessionId == sessionId).OrderBy(e => e.Ts).Select(Clone).ToList());

    public Task UpsertArtifactAsync(Artifact artifact, CancellationToken ct = default)
    {
        _artifacts[$"{artifact.SessionId}/{artifact.Path}"] = Clone(artifact);
        return Task.CompletedTask;
    }
    public Task<Artifact?> GetArtifactAsync(string sessionId, string path, CancellationToken ct = default) =>
        Task.FromResult(_artifacts.TryGetValue($"{sessionId}/{path}", out var a) ? Clone(a) : null);
    public Task<IReadOnlyList<Artifact>> ListArtifactsAsync(string sessionId, CancellationToken ct = default) =>
        Task.FromResult<IReadOnlyList<Artifact>>(_artifacts.Values.Where(a => a.SessionId == sessionId).OrderBy(a => a.Path).Select(Clone).ToList());

    public Task<Checkpoint?> GetCheckpointAsync(string sessionId, string agentId, CancellationToken ct = default) =>
        Task.FromResult(_checkpoints.TryGetValue(Checkpoint.MakeId(sessionId, agentId), out var c) ? c : null);
    public Task UpsertCheckpointAsync(Checkpoint checkpoint, CancellationToken ct = default)
    {
        checkpoint.Id = Checkpoint.MakeId(checkpoint.SessionId, checkpoint.AgentId);
        _checkpoints[checkpoint.Id] = checkpoint;
        return Task.CompletedTask;
    }

    public Task<SessionControl> GetControlAsync(string sessionId, CancellationToken ct = default) =>
        Task.FromResult(_controls.TryGetValue(sessionId, out var c) ? Clone(c)
            : new SessionControl { Id = SessionControl.MakeId(sessionId), SessionId = sessionId });
    public Task SetLeaseAsync(string sessionId, DateTimeOffset? until, CancellationToken ct = default)
    {
        _controls.AddOrUpdate(sessionId, _ => new() { Id = SessionControl.MakeId(sessionId), SessionId = sessionId, LeaseUntil = until },
            (_, c) => { c.LeaseUntil = until; return c; });
        return Task.CompletedTask;
    }
    public Task RequestCancelAsync(string sessionId, CancellationToken ct = default)
    {
        _controls.AddOrUpdate(sessionId, _ => new() { Id = SessionControl.MakeId(sessionId), SessionId = sessionId, CancelRequested = true },
            (_, c) => { c.CancelRequested = true; return c; });
        return Task.CompletedTask;
    }
}

public sealed class InMemorySecretStore : ISecretStore
{
    private readonly ConcurrentDictionary<string, string> _secrets = new();
    public Task<string?> GetAsync(string name, CancellationToken ct = default) => Task.FromResult(_secrets.TryGetValue(name, out var v) ? v : null);
    public Task SetAsync(string name, string value, CancellationToken ct = default) { _secrets[name] = value; return Task.CompletedTask; }
    public Task DeleteAsync(string name, CancellationToken ct = default) { _secrets.TryRemove(name, out _); return Task.CompletedTask; }
}

public sealed class InMemoryRunQueue : IRunQueue
{
    public ConcurrentQueue<RunMessage> Messages { get; } = new();
    public Task EnqueueAsync(RunMessage message, CancellationToken ct = default) { Messages.Enqueue(message); return Task.CompletedTask; }
}
