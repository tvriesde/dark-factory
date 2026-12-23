using System.Net;
using System.Text.Json;
using System.Text.Json.Serialization;
using Azure.Core;
using Microsoft.Azure.Cosmos;

namespace Factory.Core;

public static class Containers
{
    public const string Agents = "agents", Pipelines = "pipelines", Repositories = "repositories",
        Sessions = "sessions", Events = "events", Artifacts = "artifacts", Checkpoints = "checkpoints";
}

public static class FactoryJson
{
    public static readonly JsonSerializerOptions Options = Create();

    private static JsonSerializerOptions Create()
    {
        var o = new JsonSerializerOptions(JsonSerializerDefaults.Web)
        {
            DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
        };
        o.Converters.Add(new JsonStringEnumConverter());
        return o;
    }
}

public sealed class CosmosFactoryStore : IFactoryStore
{
    private readonly Database _db;

    public CosmosFactoryStore(string endpoint, string database, TokenCredential credential)
    {
        var client = new CosmosClient(endpoint, credential, new CosmosClientOptions
        {
            UseSystemTextJsonSerializerWithOptions = FactoryJson.Options,
            ApplicationName = "dark-factory",
        });
        _db = client.GetDatabase(database);
    }

    public Container Container(string name) => _db.GetContainer(name);

    private async Task<T?> ReadAsync<T>(string container, string id, string pk, CancellationToken ct) where T : class
    {
        try
        {
            var r = await Container(container).ReadItemAsync<T>(id, new PartitionKey(pk), cancellationToken: ct);
            return r.Resource;
        }
        catch (CosmosException e) when (e.StatusCode == HttpStatusCode.NotFound)
        {
            return null;
        }
    }

    private async Task<IReadOnlyList<T>> QueryAsync<T>(string container, QueryDefinition q, string? pk, CancellationToken ct, int? max = null)
    {
        var options = new QueryRequestOptions();
        if (pk != null) options.PartitionKey = new PartitionKey(pk);
        if (max != null) options.MaxItemCount = max;
        var it = Container(container).GetItemQueryIterator<T>(q, requestOptions: options);
        var list = new List<T>();
        while (it.HasMoreResults)
        {
            list.AddRange(await it.ReadNextAsync(ct));
            if (max != null && list.Count >= max) break;
        }
        return list;
    }

    private async Task DeleteAsync(string container, string id, string pk, CancellationToken ct)
    {
        try { await Container(container).DeleteItemAsync<object>(id, new PartitionKey(pk), cancellationToken: ct); }
        catch (CosmosException e) when (e.StatusCode == HttpStatusCode.NotFound) { }
    }

    private static QueryDefinition All(string orderBy = "") => new($"SELECT * FROM c {orderBy}");

    public Task<IReadOnlyList<AgentDefinition>> ListAgentsAsync(CancellationToken ct = default) =>
        QueryAsync<AgentDefinition>(Containers.Agents, All(), null, ct);
    public Task<AgentDefinition?> GetAgentAsync(string id, CancellationToken ct = default) =>
        ReadAsync<AgentDefinition>(Containers.Agents, id, id, ct);
    public Task UpsertAgentAsync(AgentDefinition agent, CancellationToken ct = default) =>
        Container(Containers.Agents).UpsertItemAsync(agent, new PartitionKey(agent.Id), cancellationToken: ct);
    public Task DeleteAgentAsync(string id, CancellationToken ct = default) => DeleteAsync(Containers.Agents, id, id, ct);

    public Task<IReadOnlyList<PipelineDefinition>> ListPipelinesAsync(CancellationToken ct = default) =>
        QueryAsync<PipelineDefinition>(Containers.Pipelines, All(), null, ct);
    public Task<PipelineDefinition?> GetPipelineAsync(string id, CancellationToken ct = default) =>
        ReadAsync<PipelineDefinition>(Containers.Pipelines, id, id, ct);
    public Task UpsertPipelineAsync(PipelineDefinition p, CancellationToken ct = default) =>
        Container(Containers.Pipelines).UpsertItemAsync(p, new PartitionKey(p.Id), cancellationToken: ct);
    public Task DeletePipelineAsync(string id, CancellationToken ct = default) => DeleteAsync(Containers.Pipelines, id, id, ct);

    public Task<IReadOnlyList<RepositoryConfig>> ListRepositoriesAsync(CancellationToken ct = default) =>
        QueryAsync<RepositoryConfig>(Containers.Repositories, All(), null, ct);
    public Task<RepositoryConfig?> GetRepositoryAsync(string id, CancellationToken ct = default) =>
        ReadAsync<RepositoryConfig>(Containers.Repositories, id, id, ct);
    public Task UpsertRepositoryAsync(RepositoryConfig r, CancellationToken ct = default) =>
        Container(Containers.Repositories).UpsertItemAsync(r, new PartitionKey(r.Id), cancellationToken: ct);
    public Task DeleteRepositoryAsync(string id, CancellationToken ct = default) => DeleteAsync(Containers.Repositories, id, id, ct);

    public Task<IReadOnlyList<FactorySession>> ListSessionsAsync(int take, CancellationToken ct = default) =>
        QueryAsync<FactorySession>(Containers.Sessions,
            new QueryDefinition("SELECT TOP @take * FROM c ORDER BY c.createdAt DESC").WithParameter("@take", take), null, ct);
    public Task<IReadOnlyList<FactorySession>> ListActiveSessionsAsync(CancellationToken ct = default) =>
        QueryAsync<FactorySession>(Containers.Sessions,
            new QueryDefinition("SELECT * FROM c WHERE c.status IN ('Queued', 'Running', 'Waiting')"), null, ct);
    public Task<IReadOnlyList<UsageHistoryEntry>> ListUsageAsync(DateOnly from, DateOnly until, CancellationToken ct = default) =>
        QueryAsync<UsageHistoryEntry>(Containers.Sessions, new QueryDefinition("""
            SELECT c.id AS sessionId, c.title AS sessionTitle, c.workflowId, c.workflowName, u AS usage
            FROM c JOIN u IN c.usage
            WHERE u.startedAt >= @from AND u.startedAt < @until
            """)
            .WithParameter("@from", from.ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture))
            .WithParameter("@until", until.ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture)), null, ct);
    public Task<FactorySession?> GetSessionAsync(string id, CancellationToken ct = default) =>
        ReadAsync<FactorySession>(Containers.Sessions, id, id, ct);
    public Task UpsertSessionAsync(FactorySession s, CancellationToken ct = default)
    {
        s.UpdatedAt = DateTimeOffset.UtcNow;
        return Container(Containers.Sessions).UpsertItemAsync(s, new PartitionKey(s.Id), cancellationToken: ct);
    }

    public Task AddEventAsync(SessionEvent e, CancellationToken ct = default) =>
        Container(Containers.Events).CreateItemAsync(e, new PartitionKey(e.SessionId), cancellationToken: ct);
    public Task<IReadOnlyList<SessionEvent>> ListEventsAsync(string sessionId, CancellationToken ct = default) =>
        QueryAsync<SessionEvent>(Containers.Events, All("ORDER BY c.ts"), sessionId, ct);

    public Task UpsertArtifactAsync(Artifact a, CancellationToken ct = default)
    {
        a.Id = Artifact.MakeId(a.Path);
        return Container(Containers.Artifacts).UpsertItemAsync(a, new PartitionKey(a.SessionId), cancellationToken: ct);
    }
    public Task<Artifact?> GetArtifactAsync(string sessionId, string path, CancellationToken ct = default) =>
        ReadAsync<Artifact>(Containers.Artifacts, Artifact.MakeId(path), sessionId, ct);
    public Task<IReadOnlyList<Artifact>> ListArtifactsAsync(string sessionId, CancellationToken ct = default) =>
        QueryAsync<Artifact>(Containers.Artifacts, All("ORDER BY c.path"), sessionId, ct);

    public Task<Checkpoint?> GetCheckpointAsync(string sessionId, string agentId, CancellationToken ct = default) =>
        ReadAsync<Checkpoint>(Containers.Checkpoints, Checkpoint.MakeId(sessionId, agentId), sessionId, ct);
    public Task UpsertCheckpointAsync(Checkpoint c, CancellationToken ct = default)
    {
        c.Id = Checkpoint.MakeId(c.SessionId, c.AgentId);
        return Container(Containers.Checkpoints).UpsertItemAsync(c, new PartitionKey(c.SessionId), cancellationToken: ct);
    }

    public async Task<SessionControl> GetControlAsync(string sessionId, CancellationToken ct = default) =>
        await ReadAsync<SessionControl>(Containers.Checkpoints, SessionControl.MakeId(sessionId), sessionId, ct)
        ?? new SessionControl { Id = SessionControl.MakeId(sessionId), SessionId = sessionId };

    public Task SetLeaseAsync(string sessionId, DateTimeOffset? until, CancellationToken ct = default) =>
        PatchControlAsync(sessionId, PatchOperation.Set("/leaseUntil", until), c => c.LeaseUntil = until, ct);

    public Task RequestCancelAsync(string sessionId, CancellationToken ct = default) =>
        PatchControlAsync(sessionId, PatchOperation.Set("/cancelRequested", true), c => c.CancelRequested = true, ct);

    private async Task PatchControlAsync(string sessionId, PatchOperation op, Action<SessionControl> apply, CancellationToken ct)
    {
        var container = Container(Containers.Checkpoints);
        var id = SessionControl.MakeId(sessionId);
        try
        {
            await container.PatchItemAsync<SessionControl>(id, new PartitionKey(sessionId), [op], cancellationToken: ct);
        }
        catch (CosmosException e) when (e.StatusCode == HttpStatusCode.NotFound)
        {
            var c = new SessionControl { Id = id, SessionId = sessionId };
            apply(c);
            await container.UpsertItemAsync(c, new PartitionKey(sessionId), cancellationToken: ct);
        }
    }
}
