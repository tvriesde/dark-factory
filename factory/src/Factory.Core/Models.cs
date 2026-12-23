using System.Text.Json;
using System.Text.Json.Serialization;

namespace Factory.Core;

[JsonConverter(typeof(JsonStringEnumConverter<StepStatus>))]
public enum StepStatus { Idle, Running, Waiting, Done, Failed, Skipped }

[JsonConverter(typeof(JsonStringEnumConverter<SessionStatus>))]
public enum SessionStatus { NotStarted, Queued, Running, Waiting, Done, Failed, Cancelled }

[JsonConverter(typeof(JsonStringEnumConverter<GateKind>))]
public enum GateKind { None, ApproveAfter, ApproveBefore }

public static class ModelProviders
{
    public const string Foundry = "foundry";
    /// <summary>GitHub Copilot SDK, billed to the GitHub account of the user who started the session.</summary>
    public const string Copilot = "copilot";
    /// <summary>Copilot Fusion (formerly "hydrafusion"): Copilot routes each request across its models.</summary>
    public const string CopilotDefaultModel = "fusion";

    public static bool IsCopilot(AgentDefinition a) => string.Equals(a.Provider, Copilot, StringComparison.OrdinalIgnoreCase);

    /// <summary>Reasoning effort levels the Copilot SDK accepts; each model supports a subset.</summary>
    public static readonly string[] ReasoningEfforts = ["none", "low", "medium", "high", "xhigh", "max"];
}

public static class CreditsStatus
{
    /// <summary>Every model call reported its Copilot AI-credit charge.</summary>
    public const string Complete = "complete";
    /// <summary>Some calls reported credits; the total is a floor.</summary>
    public const string Partial = "partial";
    /// <summary>Copilot did not report credits. Never treat this as zero.</summary>
    public const string Unavailable = "unavailable";
    /// <summary>The provider does not bill in Copilot credits (Foundry).</summary>
    public const string NotApplicable = "notApplicable";
}

/// <summary>
/// Model consumption of one agent attempt with one model, exactly as the provider reported it.
/// Null counts mean "not reported", never zero.
/// </summary>
public sealed class UsageRecord
{
    public string AgentId { get; set; } = "";
    /// <summary>1-based run number of this agent in the session.</summary>
    public int Attempt { get; set; }
    /// <summary>run | retry | answer | revision | rework | consult</summary>
    public string Reason { get; set; } = "run";
    /// <summary>done | question | blocked | routed | failed</summary>
    public string Outcome { get; set; } = "done";
    public string Provider { get; set; } = "";
    public string Model { get; set; } = "";
    public string? ReasoningEffort { get; set; }
    public int Calls { get; set; }
    public long? InputTokens { get; set; }
    public long? OutputTokens { get; set; }
    public long? ReasoningTokens { get; set; }
    public long? CacheReadTokens { get; set; }
    public long? TotalTokens { get; set; }
    /// <summary>Copilot AI credits in nano-AIU (1 credit = 1,000,000,000 nano-AIU), summed over calls that reported them.</summary>
    public long? NanoAiu { get; set; }
    public string CreditsStatus { get; set; } = Core.CreditsStatus.NotApplicable;
    public DateTimeOffset StartedAt { get; set; } = DateTimeOffset.UtcNow;
    public double? DurationMs { get; set; }
}

public sealed class AgentDefinition
{
    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
    public string Description { get; set; } = "";
    public string Prompt { get; set; } = "";
    public string Provider { get; set; } = ModelProviders.Foundry;
    public string Model { get; set; } = "";
    public double? Temperature { get; set; }
    public int? MaxOutputTokens { get; set; }
    /// <summary>Copilot only: none | low | medium | high | xhigh | max. Null uses the model's default.</summary>
    public string? ReasoningEffort { get; set; }
    public List<string> Tools { get; set; } = [];
    public bool Enabled { get; set; } = true;
    /// <summary>Coordinator: derived from the factory:route_to tool, so the role and the tool can never disagree.</summary>
    public bool CanRoute => AgentMarkdown.IsToolAllowed(Tools, "factory", "route_to");
    public string Source { get; set; } = "user";
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public sealed class PipelineStep
{
    public string AgentId { get; set; } = "";
    public GateKind Gate { get; set; }
}

/// <summary>A saved workflow: a named sequence of agents with approval gates. Exactly one is the default for new sessions.</summary>
public sealed class PipelineDefinition
{
    public const string DefaultId = "default";
    public string Id { get; set; } = DefaultId;
    public string Name { get; set; } = "";
    public string Description { get; set; } = "";
    public bool IsDefault { get; set; }
    public List<PipelineStep> Steps { get; set; } = [];
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public sealed class RepositoryConfig
{
    public string Id { get; set; } = "";
    public string Owner { get; set; } = "";
    public string Name { get; set; } = "";
    public string DefaultBranch { get; set; } = "main";
    public string PatSecretName { get; set; } = "";
    public string WebhookSecretName { get; set; } = "";
    public bool HasPat { get; set; }
    public bool StartFromIssues { get; set; } = true;
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;

    public string FullName => $"{Owner}/{Name}";

    public static string MakeId(string owner, string name) =>
        $"{owner}--{name}".ToLowerInvariant();
}

public sealed class PendingInteraction
{
    public string Id { get; set; } = Guid.NewGuid().ToString("n");
    public string Kind { get; set; } = "question"; // question | approval
    public string AgentId { get; set; } = "";
    public string Text { get; set; } = "";
    /// <summary>Why the factory waits: a pipeline gate (null), <see cref="Purposes.AcceptFindings"/>, or a <see cref="Purposes.DeliveryReview"/> question.</summary>
    public string? Purpose { get; set; }
    public DateTimeOffset AskedAt { get; set; } = DateTimeOffset.UtcNow;

    public static class Purposes
    {
        public const string AcceptFindings = "accept-findings";
        public const string DeliveryReview = "delivery-review";
    }
}

public sealed class VerificationFinding
{
    public string Criterion { get; set; } = "";
    public string Severity { get; set; } = "";
    public string Steps { get; set; } = "";
    public string Expected { get; set; } = "";
    public string Actual { get; set; } = "";
}

/// <summary>The latest structured verdict from the verifier, bound to the implementation snapshot it tested.</summary>
public sealed class VerificationState
{
    public string Verdict { get; set; } = ""; // pass | fail | blocked
    public string Summary { get; set; } = "";
    public string AgentId { get; set; } = "";
    public List<VerificationFinding> Findings { get; set; } = [];
    /// <summary>SHA-256 of the implementation files when the verdict was reported.</summary>
    public string Snapshot { get; set; } = "";
    public DateTimeOffset ReportedAt { get; set; } = DateTimeOffset.UtcNow;

    public bool Passed => Verdict == "pass";
}

/// <summary>A finding the maintainer accepted as a known issue. It is excluded from the retest; it never replaces a Tester pass.</summary>
public sealed class AcceptedFinding
{
    public VerificationFinding Finding { get; set; } = new();
    public string AcceptedBy { get; set; } = "";
    public DateTimeOffset AcceptedAt { get; set; } = DateTimeOffset.UtcNow;
    public string? Note { get; set; }
}

/// <summary>The Product Manager's structured ship/hold decision, bound to the implementation snapshot it reviewed.</summary>
public sealed class DeliveryDecision
{
    public string Decision { get; set; } = ""; // ship | hold
    public string Reason { get; set; } = "";
    public string AgentId { get; set; } = "";
    public string Snapshot { get; set; } = "";
    public DateTimeOffset DecidedAt { get; set; } = DateTimeOffset.UtcNow;

    public bool Ship => Decision == "ship";
}

public sealed class FactorySession
{
    public string Id { get; set; } = Guid.NewGuid().ToString("n")[..12];
    public string Title { get; set; } = "";
    public string Request { get; set; } = "";
    public string RepositoryId { get; set; } = "";
    public int? IssueNumber { get; set; }
    public string Branch { get; set; } = "";
    public string? Slug { get; set; }
    public SessionStatus Status { get; set; } = SessionStatus.NotStarted;
    public int StepIndex { get; set; }
    /// <summary>Workflow the <see cref="Pipeline"/> snapshot was taken from.</summary>
    public string? WorkflowId { get; set; }
    public string? WorkflowName { get; set; }
    public List<PipelineStep> Pipeline { get; set; } = [];
    public Dictionary<string, StepStatus> Steps { get; set; } = [];
    public HashSet<string> ApprovedBefore { get; set; } = [];
    public PendingInteraction? Pending { get; set; }
    public string? RouteInstructions { get; set; }
    public VerificationState? Verification { get; set; }
    /// <summary>Failed verification rounds since the last pass, acceptance, or maintainer request for more fixes.</summary>
    public int VerificationRounds { get; set; }
    /// <summary>Finding criteria already escalated to the coordinator in this fix cycle, so each stuck finding is escalated once.</summary>
    public HashSet<string> EscalatedFindings { get; set; } = new(StringComparer.OrdinalIgnoreCase);
    public List<AcceptedFinding> AcceptedFindings { get; set; } = [];
    public DeliveryDecision? Delivery { get; set; }
    public List<string> Artifacts { get; set; } = [];
    public List<string> TraceIds { get; set; } = [];
    /// <summary>Provider-reported model usage per agent attempt and model.</summary>
    public List<UsageRecord> Usage { get; set; } = [];
    /// <summary>Denormalized sum of <see cref="Usage"/> so the board can show it without the records.</summary>
    public UsageTotals? UsageTotals { get; set; }
    public string PreviewToken { get; set; } = Guid.NewGuid().ToString("n");
    public string? PullRequestUrl { get; set; }
    public string? Error { get; set; }
    public int Iterations { get; set; }
    public string CreatedBy { get; set; } = "";
    /// <summary>Who pressed Play; GitHub Copilot agents run with this user's GitHub connection.</summary>
    public string? StartedBy { get; set; }
    public DateTimeOffset? StartedAt { get; set; }
    /// <summary>Entra object id of <see cref="StartedBy"/>.</summary>
    public string? OwnerId { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;

    public string? CurrentAgentId => StepIndex >= 0 && StepIndex < Pipeline.Count ? Pipeline[StepIndex].AgentId : null;
}

public sealed class SessionEvent
{
    public string Id { get; set; } = Guid.NewGuid().ToString("n");
    public string SessionId { get; set; } = "";
    public DateTimeOffset Ts { get; set; } = DateTimeOffset.UtcNow;
    public string Agent { get; set; } = "";
    public string Type { get; set; } = "";
    public string? To { get; set; }
    public string Text { get; set; } = "";
    public string? Outcome { get; set; }
    public string? TraceId { get; set; }
}

public sealed class Artifact
{
    public string Id { get; set; } = "";
    public string SessionId { get; set; } = "";
    public string Path { get; set; } = "";
    public string Content { get; set; } = "";
    public string Agent { get; set; } = "";
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;

    public static string MakeId(string path) =>
        Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(path)))[..32].ToLowerInvariant();
}

public sealed class Checkpoint
{
    public string Id { get; set; } = "";
    public string SessionId { get; set; } = "";
    public string AgentId { get; set; } = "";
    public JsonElement State { get; set; }
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;

    public static string MakeId(string sessionId, string agentId) => $"{sessionId}--{agentId}";
}

/// <summary>Per-session flags patched independently of the session document (lease and cancellation).</summary>
public sealed class SessionControl
{
    public string Id { get; set; } = "";
    public string SessionId { get; set; } = "";
    public DateTimeOffset? LeaseUntil { get; set; }
    public bool CancelRequested { get; set; }

    public static string MakeId(string sessionId) => $"{sessionId}--_control";
}

public sealed class RunMessage
{
    public string SessionId { get; set; } = "";
    public string Kind { get; set; } = "start"; // start | resume | continue
    public string? InteractionId { get; set; }
    public string? Reply { get; set; }
    public bool? Approved { get; set; }
}

public static class EventTypes
{
    public const string Start = "start", Handoff = "handoff", Reply = "reply", Summary = "summary",
        Decision = "decision", Blocked = "blocked", End = "end", Question = "question",
        User = "user", Tool = "tool", Error = "error", Artifact = "artifact";
}
