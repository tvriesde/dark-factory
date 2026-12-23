using Factory.Core;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Azure.Cosmos;

namespace Factory.Web;

public sealed class FactoryHub : Hub;

/// <summary>Development-mode broadcaster fed by the in-memory store.</summary>
public sealed class InMemoryBroadcaster(InMemoryFactoryStore store, IHubContext<FactoryHub> hub) : IHostedService
{
    private void OnChanged(string method, object item) => _ = hub.Clients.All.SendAsync(method, item);
    public Task StartAsync(CancellationToken ct) { store.Changed += OnChanged; return Task.CompletedTask; }
    public Task StopAsync(CancellationToken ct) { store.Changed -= OnChanged; return Task.CompletedTask; }
}

/// <summary>Streams session and event changes from the Cosmos change feed to connected browsers.</summary>
public sealed class ChangeFeedBroadcaster(CosmosFactoryStore store, IHubContext<FactoryHub> hub, ILogger<ChangeFeedBroadcaster> logger)
    : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        await Task.WhenAll(
            PumpAsync<FactorySession>(Containers.Sessions, "session", ct),
            PumpAsync<SessionEvent>(Containers.Events, "event", ct));
    }

    private async Task PumpAsync<T>(string container, string method, CancellationToken ct)
    {
        while (!ct.IsCancellationRequested)
        {
            try
            {
                var it = store.Container(container).GetChangeFeedIterator<T>(ChangeFeedStartFrom.Now(), ChangeFeedMode.LatestVersion);
                while (it.HasMoreResults && !ct.IsCancellationRequested)
                {
                    var page = await it.ReadNextAsync(ct);
                    if (page.StatusCode == System.Net.HttpStatusCode.NotModified)
                    {
                        await Task.Delay(TimeSpan.FromSeconds(1), ct);
                        continue;
                    }
                    foreach (var item in page) await hub.Clients.All.SendAsync(method, item, ct);
                }
            }
            catch (OperationCanceledException) when (ct.IsCancellationRequested) { return; }
            catch (Exception e)
            {
                logger.LogWarning(e, "Change feed for {Container} failed; restarting", container);
                await Task.Delay(TimeSpan.FromSeconds(10), ct);
            }
        }
    }
}
