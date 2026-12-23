using Factory.Core;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Factory.Web;

/// <summary>The UTC window (exclusive end) and the model usage recorded in it.</summary>
public sealed record UsageHistoryResponse(DateOnly From, DateOnly Until, IReadOnlyList<UsageHistoryEntry> Entries);

internal interface IUsageHistory
{
    Task<UsageHistoryResponse> GetAsync(int days, CancellationToken ct);
}

internal sealed class UsageHistory(IFactoryStore store) : IUsageHistory
{
    public async Task<UsageHistoryResponse> GetAsync(int days, CancellationToken ct)
    {
        var until = DateOnly.FromDateTime(DateTime.UtcNow).AddDays(1);
        var from = until.AddDays(-days);
        return new(from, until, await store.ListUsageAsync(from, until, ct));
    }
}

internal static class UsageEndpoints
{
    public static void MapUsageHistory(this RouteGroupBuilder api) =>
        api.MapGet("/usage", async Task<Results<Ok<UsageHistoryResponse>, ProblemHttpResult>> (
            int? days, IUsageHistory usage, CancellationToken ct) =>
        {
            var window = days ?? 30;
            if (window is not (7 or 30 or 90))
                return TypedResults.Problem("Choose a usage window of 7, 30, or 90 days.", statusCode: 400);
            return TypedResults.Ok(await usage.GetAsync(window, ct));
        })
        .WithName("GetUsageHistory")
        .WithSummary("Get recorded model usage across sessions for a UTC date window.");
}
