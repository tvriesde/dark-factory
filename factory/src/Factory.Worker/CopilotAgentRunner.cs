using System.Diagnostics;
using System.Text;
using System.Text.Json;
using Factory.Core;
using Microsoft.Copilot;
using Microsoft.Extensions.AI;

namespace Factory.Worker;

/// <summary>
/// Runs a factory agent on the GitHub Copilot SDK with the GitHub account of the user who started the session.
/// Each turn uses a fresh Copilot session; the conversation is kept in the factory checkpoint (Cosmos) and replayed,
/// so a turn can resume on any worker replica after a gate, even after scale to zero.
/// </summary>
public sealed class CopilotAgentRunner(
    CopilotClient client, GitHubUserTokens tokens, IFactoryStore store, FactoryOptions options, ILogger<CopilotAgentRunner> logger) : IAgentRunner
{
    private const int MaxHistoryChars = 60_000;
    private static readonly TimeSpan TurnTimeout = TimeSpan.FromMinutes(30);

    public async Task<AgentTurnResult> RunAsync(AgentTurn turn, McpToolSet mcp, CancellationToken ct)
    {
        var def = turn.Agent;
        if (!options.CopilotEnabled)
            throw new InvalidOperationException($"{def.Name} uses GitHub Copilot, but GitHub sign-in is not configured for this factory.");
        var ownerId = turn.Session.OwnerId;
        if (string.IsNullOrEmpty(ownerId))
            throw new InvalidOperationException($"{def.Name} uses GitHub Copilot, which runs with the GitHub account of whoever pressed Play, " +
                "but this session has no recorded starter. Switch the agent to Foundry, or start a new session.");
        var token = await tokens.GetAccessTokenAsync(ownerId, ct)
            ?? throw new InvalidOperationException($"{def.Name} uses GitHub Copilot, but {turn.Session.StartedBy ?? turn.Session.CreatedBy}'s GitHub connection is missing or expired. " +
                "Connect GitHub in the factory, then retry.");

        var result = new AgentTurnResult();
        var tools = (await AgentFrameworkRunner.BuildToolsAsync(turn, result, mcp, store, ct)).Select(t => (AIFunction)new PreApproved(t)).ToList();
        var allowed = tools.Select(t => t.Name).ToHashSet(StringComparer.Ordinal);
        var model = string.IsNullOrWhiteSpace(def.Model) ? ModelProviders.CopilotDefaultModel : def.Model.Trim();
        Activity.Current?.SetTag("gen_ai.provider.name", "github.copilot");
        Activity.Current?.SetTag("gen_ai.request.model", model);

        var checkpoint = await store.GetCheckpointAsync(turn.Session.Id, def.Id, ct);
        var history = Transcript.From(checkpoint?.State);

        var effort = string.IsNullOrWhiteSpace(def.ReasoningEffort) ? null : def.ReasoningEffort.Trim().ToLowerInvariant();
        var sessionOptions = new CreateSessionOptions
        {
            SessionId = $"df-{turn.Session.Id}-{def.Id}-{Guid.NewGuid():n}",
            Model = model,
            SystemMessage = new SystemMessageConfig { Mode = SystemMessageMode.Append, Content = turn.Instructions },
            Tools = new SessionToolOptions
            {
                Definitions = [.. tools],
                AvailableTools = [.. allowed.Select(n => "custom:" + n)],
            },
            // Refreshed above to outlive the turn; scoped to this session so concurrent users never share a token.
            GitHub = new SessionGitHubOptions { Token = token.Value },
            // No permission handler: the runtime denies anything that needs approval, so only the pre-approved factory tools run.
        };
        // Unset keeps the model's default effort.
        if (effort != null) sessionOptions.Inference = new SessionInferenceOptions { ReasoningEffort = effort };
        var session = await client.CreateSessionAsync(sessionOptions, ct);

        try
        {
            // Registered before sending; each model call reports its tokens and, when Copilot bills it, its AI credits.
            using var usage = session.On<AssistantUsageEvent>(e => RecordUsage(turn.Usage, e.Data, model, effort));
            var reply = await session.SendAndWaitAsync(new MessageOptions { Prompt = history.BuildPrompt(turn.Input) }, TurnTimeout, ct);
            result.Text = reply?.Data.Content ?? "";
        }
        finally
        {
            await session.DisposeAsync();
            try { await client.DeleteSessionAsync(session.SessionId, CancellationToken.None); }
            catch (Exception e) { logger.LogDebug(e, "Could not delete Copilot session {Session}", session.SessionId); }
        }

        history.Add(turn.Input, result.Text);
        await store.UpsertCheckpointAsync(new Checkpoint { SessionId = turn.Session.Id, AgentId = def.Id, State = history.ToJson() }, ct);
        return result;
    }

    internal static void RecordUsage(TurnUsage usage, AssistantUsageData d, string requestedModel, string? requestedEffort)
    {
        var status = d.AiCreditsStatus?.Value;
        // Missing billing is "unavailable", not zero: only a reported CopilotUsage counts as credits.
        long? nano = d.CopilotUsage is { } cu && status != "unavailable" ? (long)Math.Round(cu.TotalNanoAiu) : null;
        usage.Add(ModelProviders.Copilot, string.IsNullOrEmpty(d.Model) ? requestedModel : d.Model,
            string.IsNullOrEmpty(d.ReasoningEffort) ? requestedEffort : d.ReasoningEffort,
            ToLong(d.InputTokens), ToLong(d.OutputTokens), ToLong(d.ReasoningTokens), ToLong(d.CacheReadTokens), null,
            nano, creditsPartial: status == "partial");
    }

    private static long? ToLong(double? v) => v is { } x ? (long)Math.Round(x) : null;

    /// <summary>The agent's earlier turns in this session, bounded in size.</summary>
    public sealed class Transcript
    {
        public const string Kind = "copilot-transcript";
        public List<TurnEntry> Turns { get; set; } = [];

        public sealed record TurnEntry(string Input, string Output);

        public static Transcript From(JsonElement? state)
        {
            if (state is not { ValueKind: JsonValueKind.Object } s || !s.TryGetProperty("kind", out var k) || k.GetString() != Kind)
                return new Transcript();
            return s.Deserialize<Transcript>(FactoryJson.Options) ?? new Transcript();
        }

        public void Add(string input, string output)
        {
            Turns.Add(new TurnEntry(input, output));
            while (Turns.Count > 1 && Turns.Sum(t => t.Input.Length + t.Output.Length) > MaxHistoryChars) Turns.RemoveAt(0);
        }

        public string BuildPrompt(string input)
        {
            if (Turns.Count == 0) return input;
            var sb = new StringBuilder("## Your earlier turns in this session\n");
            sb.Append("Files you saved are still available through read_artifact.\n\n");
            foreach (var t in Turns)
                sb.Append("### Factory\n").Append(t.Input.Trim()).Append("\n\n### You\n").Append(t.Output.Trim()).Append("\n\n");
            return sb.Append("## New message from the factory\n").Append(input).ToString();
        }

        public JsonElement ToJson() => JsonSerializer.SerializeToElement(new { kind = Kind, turns = Turns }, FactoryJson.Options);
    }

    /// <summary>Marks a factory tool as approved up front (the SDK's <c>skip_permission</c> tool property).</summary>
    private sealed class PreApproved(AIFunction inner) : DelegatingAIFunction(inner)
    {
        public override IReadOnlyDictionary<string, object?> AdditionalProperties { get; } =
            new Dictionary<string, object?>(inner.AdditionalProperties) { ["skip_permission"] = true };
    }
}

/// <summary>Picks the runner for the agent's model provider.</summary>
public sealed class AgentRunnerRouter(IServiceProvider services) : IAgentRunner
{
    public Task<AgentTurnResult> RunAsync(AgentTurn turn, McpToolSet tools, CancellationToken ct) =>
        (ModelProviders.IsCopilot(turn.Agent)
            ? (IAgentRunner)services.GetRequiredService<CopilotAgentRunner>()
            : services.GetRequiredService<AgentFrameworkRunner>()).RunAsync(turn, tools, ct);
}
