namespace Factory.Core;

/// <summary>One model's recorded consumption in a session attempt, with its workflow and session context.</summary>
public sealed record UsageHistoryEntry(string SessionId, string SessionTitle, string? WorkflowId, string? WorkflowName, UsageRecord Usage);

/// <summary>Usage summed over records. Null counts mean no record reported them; credits follow <see cref="CreditsStatus"/>.</summary>
public sealed class UsageTotals
{
    public int Attempts { get; set; }
    public int Calls { get; set; }
    public long? InputTokens { get; set; }
    public long? OutputTokens { get; set; }
    public long? ReasoningTokens { get; set; }
    public long? CacheReadTokens { get; set; }
    public long? TotalTokens { get; set; }
    public long? NanoAiu { get; set; }
    public string CreditsStatus { get; set; } = Core.CreditsStatus.NotApplicable;
}

public sealed class UsageGroup
{
    public string Key { get; set; } = "";
    public UsageTotals Totals { get; set; } = new();
}

public sealed class UsageAttempt
{
    public string AgentId { get; set; } = "";
    public int Attempt { get; set; }
    public string Reason { get; set; } = "";
    public string Outcome { get; set; } = "";
    public DateTimeOffset StartedAt { get; set; }
    public double? DurationMs { get; set; }
    public UsageTotals Totals { get; set; } = new();
    public List<UsageRecord> Models { get; set; } = [];
}

public sealed class SessionUsageReport
{
    public string SessionId { get; set; } = "";
    public string Title { get; set; } = "";
    public string? WorkflowId { get; set; }
    public string? WorkflowName { get; set; }
    public UsageTotals Totals { get; set; } = new();
    public List<UsageGroup> ByAgent { get; set; } = [];
    public List<UsageGroup> ByModel { get; set; } = [];
    public List<UsageGroup> ByProvider { get; set; } = [];
    public List<UsageAttempt> Attempts { get; set; } = [];
}

public static class UsageReport
{
    public static UsageTotals Sum(IReadOnlyCollection<UsageRecord> records)
    {
        var copilot = records.Where(r => r.CreditsStatus != CreditsStatus.NotApplicable).ToList();
        var withCredits = copilot.Where(r => r.NanoAiu != null).ToList();
        return new UsageTotals
        {
            Attempts = records.Select(r => (r.AgentId, r.Attempt)).Distinct().Count(),
            Calls = records.Sum(r => r.Calls),
            InputTokens = SumOrNull(records, r => r.InputTokens),
            OutputTokens = SumOrNull(records, r => r.OutputTokens),
            ReasoningTokens = SumOrNull(records, r => r.ReasoningTokens),
            CacheReadTokens = SumOrNull(records, r => r.CacheReadTokens),
            TotalTokens = SumOrNull(records, r => r.TotalTokens),
            NanoAiu = withCredits.Count == 0 ? null : withCredits.Sum(r => r.NanoAiu!.Value),
            CreditsStatus = copilot.Count == 0 ? CreditsStatus.NotApplicable
                : withCredits.Count == 0 ? CreditsStatus.Unavailable
                : copilot.All(r => r.CreditsStatus == CreditsStatus.Complete) ? CreditsStatus.Complete
                : CreditsStatus.Partial,
        };
    }

    public static SessionUsageReport Build(FactorySession s)
    {
        var u = s.Usage;
        return new SessionUsageReport
        {
            SessionId = s.Id,
            Title = s.Title,
            WorkflowId = s.WorkflowId,
            WorkflowName = s.WorkflowName,
            Totals = Sum(u),
            ByAgent = Group(u, r => r.AgentId),
            ByModel = Group(u, r => r.Model),
            ByProvider = Group(u, r => r.Provider),
            Attempts = u.GroupBy(r => (r.AgentId, r.Attempt))
                .Select(g => new UsageAttempt
                {
                    AgentId = g.Key.AgentId, Attempt = g.Key.Attempt,
                    Reason = g.First().Reason, Outcome = g.First().Outcome,
                    StartedAt = g.Min(r => r.StartedAt), DurationMs = g.Max(r => r.DurationMs),
                    Totals = Sum([.. g]), Models = [.. g],
                })
                .OrderBy(a => a.StartedAt).ToList(),
        };
    }

    private static List<UsageGroup> Group(List<UsageRecord> records, Func<UsageRecord, string> key) =>
        records.GroupBy(key)
            .Select(g => new UsageGroup { Key = g.Key, Totals = Sum([.. g]) })
            .OrderByDescending(g => g.Totals.TotalTokens ?? 0).ToList();

    private static long? SumOrNull(IEnumerable<UsageRecord> records, Func<UsageRecord, long?> f)
    {
        long? total = null;
        foreach (var r in records)
            if (f(r) is { } v) total = (total ?? 0) + v;
        return total;
    }
}
