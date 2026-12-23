using System.Diagnostics;
using System.Text.Json;
using Azure.Core;
using Azure.Identity;
using Azure.Security.KeyVault.Secrets;
using Azure.Storage.Queues;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Factory.Core;

public sealed class FactoryOptions
{
    public string CosmosEndpoint { get; set; } = "";
    public string CosmosDatabase { get; set; } = "factory";
    public string QueueServiceUri { get; set; } = "";
    public string QueueName { get; set; } = "runs";
    public string KeyVaultUri { get; set; } = "";
    public string FoundryEndpoint { get; set; } = "";
    public List<string> Models { get; set; } = [];
    public string GitHubMcpUrl { get; set; } = "https://api.githubcopilot.com/mcp/";
    public string PlaywrightMcpUrl { get; set; } = "";
    public string WebBaseUrl { get; set; } = "";
    public string AppInsightsResourceId { get; set; } = "";
    /// <summary>Client id of the GitHub App users authorize for Copilot; its secret lives in Key Vault. Empty disables Copilot agents.</summary>
    public string GitHubOAuthClientId { get; set; } = "";
    public bool CopilotEnabled => !string.IsNullOrEmpty(GitHubOAuthClientId);
    public bool TraceSensitiveData { get; set; }
    public int MaxIterations { get; set; } = 40;
    /// <summary>Failed Tester rounds the Developer gets before the maintainer decides on the open findings.</summary>
    public int MaxVerificationRounds { get; set; } = 3;
    /// <summary>Local development without Azure: in-memory store, secrets and queue.</summary>
    public bool DevInMemory { get; set; }
    public string DefaultModel => Models.FirstOrDefault() ?? "";

    public static FactoryOptions FromConfiguration(IConfiguration c) => new()
    {
        CosmosEndpoint = c["COSMOS_ENDPOINT"] ?? "",
        CosmosDatabase = c["COSMOS_DATABASE"] ?? "factory",
        QueueServiceUri = c["QUEUE_SERVICE_URI"] ?? "",
        QueueName = c["QUEUE_NAME"] ?? "runs",
        KeyVaultUri = c["KEYVAULT_URI"] ?? "",
        FoundryEndpoint = c["FOUNDRY_ENDPOINT"] ?? "",
        Models = (c["FOUNDRY_DEPLOYMENTS"] ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).ToList(),
        GitHubMcpUrl = c["GITHUB_MCP_URL"] is { Length: > 0 } g ? g : "https://api.githubcopilot.com/mcp/",
        PlaywrightMcpUrl = c["PLAYWRIGHT_MCP_URL"] ?? "",
        WebBaseUrl = (c["WEB_BASE_URL"] ?? "").TrimEnd('/'),
        AppInsightsResourceId = c["APPINSIGHTS_RESOURCE_ID"] ?? "",
        GitHubOAuthClientId = (c["GITHUB_OAUTH_CLIENT_ID"] ?? "").Trim(),
        TraceSensitiveData = bool.TryParse(c["TRACE_SENSITIVE_DATA"], out var b) && b,
        MaxIterations = int.TryParse(c["MAX_ITERATIONS"], out var i) ? i : 40,
        MaxVerificationRounds = int.TryParse(c["MAX_VERIFICATION_ROUNDS"], out var vr) && vr > 0 ? vr : 3,
        DevInMemory = bool.TryParse(c["FACTORY_DEV_INMEMORY"], out var dev) && dev,
    };
}

public interface ISecretStore
{
    Task<string?> GetAsync(string name, CancellationToken ct = default);
    Task SetAsync(string name, string value, CancellationToken ct = default);
    Task DeleteAsync(string name, CancellationToken ct = default);
}

public sealed class KeyVaultSecretStore(SecretClient client) : ISecretStore
{
    public async Task<string?> GetAsync(string name, CancellationToken ct = default)
    {
        try { return (await client.GetSecretAsync(name, cancellationToken: ct)).Value.Value; }
        catch (Azure.RequestFailedException e) when (e.Status == 404) { return null; }
    }

    public async Task SetAsync(string name, string value, CancellationToken ct = default)
    {
        try
        {
            await client.SetSecretAsync(name, value, ct);
        }
        catch (Azure.RequestFailedException e) when (e.Status == 409)
        {
            // The name is held by a soft-deleted secret (e.g. after a disconnect); recover it, then write the new value.
            var recovery = await client.StartRecoverDeletedSecretAsync(name, ct);
            await recovery.WaitForCompletionAsync(ct);
            await client.SetSecretAsync(name, value, ct);
        }
    }

    public async Task DeleteAsync(string name, CancellationToken ct = default)
    {
        try { await client.StartDeleteSecretAsync(name, ct); }
        catch (Azure.RequestFailedException e) when (e.Status == 404) { }
    }
}

public interface IRunQueue
{
    Task EnqueueAsync(RunMessage message, CancellationToken ct = default);
}

public sealed class StorageRunQueue(QueueClient client) : IRunQueue
{
    public QueueClient Client => client;

    public Task EnqueueAsync(RunMessage message, CancellationToken ct = default) =>
        client.SendMessageAsync(JsonSerializer.Serialize(message, FactoryJson.Options), ct);
}

public static class FactoryTelemetry
{
    public const string SourceName = "DarkFactory";
    public const string AgentSourceName = "DarkFactory.Agents";
    public static readonly ActivitySource Source = new(SourceName);
    public static readonly string[] AllSources = [SourceName, AgentSourceName, "*Microsoft.Agents.AI*", "*Microsoft.Extensions.AI*"];
}

public static class ServiceCollectionExtensions
{
    public static IServiceCollection AddFactoryCore(this IServiceCollection services, IConfiguration configuration)
    {
        var options = FactoryOptions.FromConfiguration(configuration);
        services.AddSingleton(options);
        services.AddSingleton(sp => new GitHubUserTokens(sp.GetRequiredService<ISecretStore>(), options,
            new HttpClient { Timeout = TimeSpan.FromSeconds(30) }));
        if (options.DevInMemory)
        {
            services.AddSingleton<InMemoryFactoryStore>();
            services.AddSingleton<IFactoryStore>(sp => sp.GetRequiredService<InMemoryFactoryStore>());
            services.AddSingleton<ISecretStore, InMemorySecretStore>();
            services.AddSingleton<InMemoryRunQueue>();
            services.AddSingleton<IRunQueue>(sp => sp.GetRequiredService<InMemoryRunQueue>());
            return services;
        }
        services.AddSingleton<TokenCredential>(_ => new DefaultAzureCredential());
        services.AddSingleton<IFactoryStore>(sp =>
            new CosmosFactoryStore(options.CosmosEndpoint, options.CosmosDatabase, sp.GetRequiredService<TokenCredential>()));
        services.AddSingleton(sp => (CosmosFactoryStore)sp.GetRequiredService<IFactoryStore>());
        services.AddSingleton<ISecretStore>(sp =>
            new KeyVaultSecretStore(new SecretClient(new Uri(options.KeyVaultUri), sp.GetRequiredService<TokenCredential>())));
        services.AddSingleton(sp => new StorageRunQueue(new QueueServiceClient(new Uri(options.QueueServiceUri),
            sp.GetRequiredService<TokenCredential>()).GetQueueClient(options.QueueName)));
        services.AddSingleton<IRunQueue>(sp => sp.GetRequiredService<StorageRunQueue>());
        return services;
    }
}
