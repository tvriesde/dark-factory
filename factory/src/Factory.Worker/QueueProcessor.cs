using System.Text.Json;
using Azure.Storage.Queues.Models;
using Factory.Core;

namespace Factory.Worker;

/// <summary>Consumes run messages from the Storage queue (KEDA scales this app from zero on queue length).</summary>
public sealed class QueueProcessor(
    StorageRunQueue queue, IFactoryStore store, IServiceProvider services, ILogger<QueueProcessor> logger, IConfiguration config)
    : BackgroundService
{
    private static readonly TimeSpan Visibility = TimeSpan.FromMinutes(5);
    private static readonly TimeSpan Lease = TimeSpan.FromMinutes(15);
    private readonly int _concurrency = int.TryParse(config["WORKER_CONCURRENCY"], out var c) ? c : 3;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await queue.Client.CreateIfNotExistsAsync(cancellationToken: stoppingToken);
        using var gate = new SemaphoreSlim(_concurrency);
        var running = new List<Task>();
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await gate.WaitAsync(stoppingToken);
                var msgs = await queue.Client.ReceiveMessagesAsync(1, Visibility, stoppingToken);
                if (msgs.Value.Length == 0)
                {
                    gate.Release();
                    await Task.Delay(TimeSpan.FromSeconds(3), stoppingToken);
                    continue;
                }
                var m = msgs.Value[0];
                running.Add(Task.Run(async () =>
                {
                    try { await HandleAsync(m, stoppingToken); }
                    finally { gate.Release(); }
                }, stoppingToken));
                running.RemoveAll(t => t.IsCompleted);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { break; }
            catch (Exception e)
            {
                logger.LogError(e, "Queue receive failed");
                await Task.Delay(TimeSpan.FromSeconds(10), stoppingToken);
            }
        }
        await Task.WhenAll(running);
    }

    private async Task HandleAsync(QueueMessage m, CancellationToken ct)
    {
        RunMessage? msg;
        try { msg = JsonSerializer.Deserialize<RunMessage>(m.MessageText, FactoryJson.Options); }
        catch (JsonException) { msg = null; }
        if (msg == null || string.IsNullOrEmpty(msg.SessionId))
        {
            await queue.Client.DeleteMessageAsync(m.MessageId, m.PopReceipt, ct);
            return;
        }

        var session = await store.GetSessionAsync(msg.SessionId, ct);
        var control = await store.GetControlAsync(msg.SessionId, ct);
        if (control.LeaseUntil > DateTimeOffset.UtcNow)
        {
            // Another replica is working on this session; retry later.
            await queue.Client.UpdateMessageAsync(m.MessageId, m.PopReceipt, visibilityTimeout: TimeSpan.FromSeconds(30), cancellationToken: ct);
            return;
        }
        if (session != null && m.DequeueCount > 5)
        {
            session.Status = SessionStatus.Failed;
            session.Error = "Run message failed repeatedly.";
            await store.UpsertSessionAsync(session, ct);
            await queue.Client.DeleteMessageAsync(m.MessageId, m.PopReceipt, ct);
            return;
        }
        await store.SetLeaseAsync(msg.SessionId, DateTimeOffset.UtcNow + Lease, ct);

        var receipt = m.PopReceipt;
        using var renewCts = CancellationTokenSource.CreateLinkedTokenSource(ct);
        var renew = Task.Run(async () =>
        {
            while (!renewCts.IsCancellationRequested)
            {
                await Task.Delay(Visibility / 2, renewCts.Token);
                var r = await queue.Client.UpdateMessageAsync(m.MessageId, receipt, visibilityTimeout: Visibility, cancellationToken: renewCts.Token);
                receipt = r.Value.PopReceipt;
                await store.SetLeaseAsync(msg.SessionId, DateTimeOffset.UtcNow + Lease, renewCts.Token);
            }
        }, renewCts.Token);

        try
        {
            using var scope = services.CreateScope();
            await scope.ServiceProvider.GetRequiredService<Orchestrator>().ProcessAsync(msg, ct, redelivered: m.DequeueCount > 1);
        }
        finally
        {
            renewCts.Cancel();
            try { await renew; } catch (OperationCanceledException) { }
            catch (Exception e) { logger.LogWarning(e, "Lease renewal failed"); }
            await store.SetLeaseAsync(msg.SessionId, null, CancellationToken.None);
        }
        await queue.Client.DeleteMessageAsync(m.MessageId, receipt, CancellationToken.None);
    }
}
