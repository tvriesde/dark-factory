namespace Factory.Core;

public interface IFactoryStore
{
    Task<IReadOnlyList<AgentDefinition>> ListAgentsAsync(CancellationToken ct = default);
    Task<AgentDefinition?> GetAgentAsync(string id, CancellationToken ct = default);
    Task UpsertAgentAsync(AgentDefinition agent, CancellationToken ct = default);
    Task DeleteAgentAsync(string id, CancellationToken ct = default);

    Task<IReadOnlyList<PipelineDefinition>> ListPipelinesAsync(CancellationToken ct = default);
    Task<PipelineDefinition?> GetPipelineAsync(string id, CancellationToken ct = default);
    Task UpsertPipelineAsync(PipelineDefinition pipeline, CancellationToken ct = default);
    Task DeletePipelineAsync(string id, CancellationToken ct = default);

    Task<IReadOnlyList<RepositoryConfig>> ListRepositoriesAsync(CancellationToken ct = default);
    Task<RepositoryConfig?> GetRepositoryAsync(string id, CancellationToken ct = default);
    Task UpsertRepositoryAsync(RepositoryConfig repo, CancellationToken ct = default);
    Task DeleteRepositoryAsync(string id, CancellationToken ct = default);

    Task<IReadOnlyList<FactorySession>> ListSessionsAsync(int take, CancellationToken ct = default);
    /// <summary>Sessions that are queued, running or waiting for a maintainer.</summary>
    Task<IReadOnlyList<FactorySession>> ListActiveSessionsAsync(CancellationToken ct = default);
    Task<IReadOnlyList<UsageHistoryEntry>> ListUsageAsync(DateOnly from, DateOnly until, CancellationToken ct = default);
    Task<FactorySession?> GetSessionAsync(string id, CancellationToken ct = default);
    Task UpsertSessionAsync(FactorySession session, CancellationToken ct = default);

    Task AddEventAsync(SessionEvent evt, CancellationToken ct = default);
    Task<IReadOnlyList<SessionEvent>> ListEventsAsync(string sessionId, CancellationToken ct = default);

    Task UpsertArtifactAsync(Artifact artifact, CancellationToken ct = default);
    Task<Artifact?> GetArtifactAsync(string sessionId, string path, CancellationToken ct = default);
    Task<IReadOnlyList<Artifact>> ListArtifactsAsync(string sessionId, CancellationToken ct = default);

    Task<Checkpoint?> GetCheckpointAsync(string sessionId, string agentId, CancellationToken ct = default);
    Task UpsertCheckpointAsync(Checkpoint checkpoint, CancellationToken ct = default);

    Task<SessionControl> GetControlAsync(string sessionId, CancellationToken ct = default);
    Task SetLeaseAsync(string sessionId, DateTimeOffset? until, CancellationToken ct = default);
    Task RequestCancelAsync(string sessionId, CancellationToken ct = default);
}
