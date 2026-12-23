using Factory.Core;

namespace Factory.Worker;

public sealed class AgentTurn
{
    public required AgentDefinition Agent { get; init; }
    public required FactorySession Session { get; init; }
    public required RepositoryConfig Repository { get; init; }
    public required string Instructions { get; init; }
    public required string Input { get; init; }
    public required IReadOnlyList<string> RoutableAgents { get; init; }
    /// <summary>Runners report model usage here as it arrives, so a failed turn still records what it consumed.</summary>
    public TurnUsage Usage { get; init; } = new();
}

/// <summary>Collects provider-reported usage per model for one agent turn. Thread-safe; SDK events arrive on other threads.</summary>
public sealed class TurnUsage
{
    private readonly Lock _gate = new();
    private readonly Dictionary<string, UsageRecord> _byModel = [];
    private readonly Dictionary<string, int> _creditCalls = [];
    private readonly Dictionary<string, bool> _partial = [];

    public void Add(string provider, string model, string? reasoningEffort, long? input, long? output, long? reasoning, long? cacheRead,
        long? total, long? nanoAiu = null, bool creditsPartial = false)
    {
        lock (_gate)
        {
            var key = $"{provider}|{model}";
            if (!_byModel.TryGetValue(key, out var r))
                _byModel[key] = r = new UsageRecord { Provider = provider, Model = model, ReasoningEffort = reasoningEffort };
            r.Calls++;
            r.InputTokens = Plus(r.InputTokens, input);
            r.OutputTokens = Plus(r.OutputTokens, output);
            r.ReasoningTokens = Plus(r.ReasoningTokens, reasoning);
            r.CacheReadTokens = Plus(r.CacheReadTokens, cacheRead);
            r.TotalTokens = Plus(r.TotalTokens, total ?? (input == null && output == null ? null : (input ?? 0) + (output ?? 0)));
            if (provider != ModelProviders.Copilot) return;
            r.NanoAiu = Plus(r.NanoAiu, nanoAiu);
            if (nanoAiu != null) _creditCalls[key] = _creditCalls.GetValueOrDefault(key) + 1;
            if (creditsPartial) _partial[key] = true;
            var reported = _creditCalls.GetValueOrDefault(key);
            r.CreditsStatus = reported == 0 ? CreditsStatus.Unavailable
                : reported == r.Calls && !_partial.GetValueOrDefault(key) ? CreditsStatus.Complete
                : CreditsStatus.Partial;
        }
    }

    public List<UsageRecord> Snapshot()
    {
        lock (_gate) return [.. _byModel.Values];
    }

    private static long? Plus(long? a, long? b) => b == null ? a : (a ?? 0) + b;
}

public sealed class AgentTurnResult
{
    public string Text { get; set; } = "";
    public string? Question { get; set; }
    public string? Blocked { get; set; }
    public string? RouteTo { get; set; }
    public string? RouteInstructions { get; set; }
    /// <summary>Structured verdict from <c>report_verification</c>; the orchestrator binds it to the implementation snapshot.</summary>
    public VerificationState? Verification { get; set; }
    /// <summary>Structured ship/hold from <c>report_delivery_decision</c>; the orchestrator binds it to the implementation snapshot.</summary>
    public DeliveryDecision? Delivery { get; set; }
    public Dictionary<string, string> Artifacts { get; } = [];
}

/// <summary>Runs one turn of one agent and persists its conversation checkpoint.</summary>
public interface IAgentRunner
{
    Task<AgentTurnResult> RunAsync(AgentTurn turn, McpToolSet tools, CancellationToken ct);
}
