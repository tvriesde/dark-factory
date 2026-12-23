using Factory.Core;
using Microsoft.Extensions.AI;
using ModelContextProtocol.Client;

namespace Factory.Worker;

/// <summary>MCP clients for one orchestrator run (GitHub per repository PAT, Playwright shared and internal).</summary>
public sealed class McpToolSet : IAsyncDisposable
{
    private readonly Dictionary<string, IList<McpClientTool>> _tools = [];
    private readonly List<McpClient> _clients = [];
    private readonly FactoryOptions _options;
    private readonly ISecretStore? _secrets;
    private readonly RepositoryConfig? _repo;
    private readonly ILogger _logger;

    public McpToolSet(FactoryOptions options, ISecretStore? secrets, RepositoryConfig? repo, ILogger logger)
    {
        _options = options;
        _secrets = secrets;
        _repo = repo;
        _logger = logger;
    }

    public static McpToolSet Empty(ILogger logger) => new(new FactoryOptions(), null, null, logger);

    public async Task<IReadOnlyList<AIFunction>> GetToolsAsync(IReadOnlyCollection<string> allowed, CancellationToken ct)
    {
        var result = new List<AIFunction>();
        foreach (var server in allowed.Select(a => a.Split(':')[0]).Where(s => s is "github" or "playwright").Distinct())
        {
            var tools = await LoadAsync(server, ct);
            result.AddRange(tools.Where(t => AgentMarkdown.IsToolAllowed(allowed, server, t.Name)));
        }
        return result;
    }

    private async Task<IList<McpClientTool>> LoadAsync(string server, CancellationToken ct)
    {
        if (_tools.TryGetValue(server, out var cached)) return cached;
        IList<McpClientTool> tools = [];
        try
        {
            var transport = server switch
            {
                "github" when _repo != null && _secrets != null => new HttpClientTransport(new HttpClientTransportOptions
                {
                    Name = "github",
                    Endpoint = new Uri(_options.GitHubMcpUrl),
                    TransportMode = HttpTransportMode.StreamableHttp,
                    AdditionalHeaders = new Dictionary<string, string>
                    {
                        ["Authorization"] = "Bearer " + (await _secrets.GetAsync(_repo.PatSecretName, ct)
                            ?? throw new InvalidOperationException($"No GitHub token configured for {_repo.FullName}.")),
                    },
                }),
                "playwright" when !string.IsNullOrEmpty(_options.PlaywrightMcpUrl) => new HttpClientTransport(new HttpClientTransportOptions
                {
                    Name = "playwright",
                    Endpoint = new Uri(_options.PlaywrightMcpUrl),
                    TransportMode = HttpTransportMode.StreamableHttp,
                    ConnectionTimeout = TimeSpan.FromSeconds(120), // allow a cold start from zero replicas
                }),
                _ => null,
            };
            if (transport != null)
            {
                var client = await McpClient.CreateAsync(transport, cancellationToken: ct);
                _clients.Add(client);
                tools = await client.ListToolsAsync(cancellationToken: ct);
            }
        }
        catch (Exception e) when (e is not OperationCanceledException)
        {
            _logger.LogWarning(e, "MCP server {Server} unavailable; continuing without its tools", server);
        }
        _tools[server] = tools;
        return tools;
    }

    public async ValueTask DisposeAsync()
    {
        foreach (var c in _clients) await c.DisposeAsync();
    }
}
