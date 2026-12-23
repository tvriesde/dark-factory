export type StepStatus = "Idle" | "Running" | "Waiting" | "Done" | "Failed" | "Skipped";
export type SessionStatus = "NotStarted" | "Queued" | "Running" | "Waiting" | "Done" | "Failed" | "Cancelled";
export type GateKind = "None" | "ApproveAfter" | "ApproveBefore";

export type ModelProvider = "foundry" | "copilot";
export type ReasoningEffort = "none" | "low" | "medium" | "high" | "xhigh" | "max";

/** complete: every call reported credits; partial: some did (a floor); unavailable: none did (never zero); notApplicable: not Copilot. */
export type CreditsStatus = "complete" | "partial" | "unavailable" | "notApplicable";

/** Provider-reported counts; null means not reported. */
export interface UsageTotals {
  attempts: number;
  calls: number;
  inputTokens?: number | null;
  outputTokens?: number | null;
  reasoningTokens?: number | null;
  cacheReadTokens?: number | null;
  totalTokens?: number | null;
  /** Copilot AI credits × 1e9. */
  nanoAiu?: number | null;
  creditsStatus: CreditsStatus;
}

export interface UsageRecord {
  agentId: string;
  attempt: number;
  reason: string;
  outcome: string;
  provider: ModelProvider;
  model: string;
  reasoningEffort?: string | null;
  calls: number;
  inputTokens?: number | null;
  outputTokens?: number | null;
  reasoningTokens?: number | null;
  cacheReadTokens?: number | null;
  totalTokens?: number | null;
  nanoAiu?: number | null;
  creditsStatus: CreditsStatus;
  startedAt: string;
  durationMs?: number | null;
}

export interface UsageGroup {
  key: string;
  totals: UsageTotals;
}

export interface UsageHistoryEntry {
  sessionId: string;
  sessionTitle: string;
  workflowId?: string | null;
  workflowName?: string | null;
  usage: UsageRecord;
}

export interface UsageHistory {
  from: string;
  until: string;
  entries: UsageHistoryEntry[];
}

export interface UsageAttempt {
  agentId: string;
  attempt: number;
  reason: string;
  outcome: string;
  startedAt: string;
  durationMs?: number | null;
  totals: UsageTotals;
  models: UsageRecord[];
}

export interface SessionUsageReport {
  workflowId?: string;
  workflowName?: string;
  sessionId: string;
  title: string;
  totals: UsageTotals;
  byAgent: UsageGroup[];
  byModel: UsageGroup[];
  byProvider: UsageGroup[];
  attempts: UsageAttempt[];
}

export interface AgentDefinition {
  id: string;
  name: string;
  description: string;
  prompt: string;
  provider: ModelProvider;
  model: string;
  temperature?: number | null;
  maxOutputTokens?: number | null;
  /** Copilot only; null uses the model's default. */
  reasoningEffort?: ReasoningEffort | null;
  tools: string[];
  enabled: boolean;
  source: string;
  updatedAt: string;
}

export type AgentRoleKind = "coordinator" | "verifier" | "delivery-reviewer" | "deployment" | "browser";

/** A role the factory recognizes from the agent's tools (never configured separately). */
export interface AgentRole {
  role: AgentRoleKind;
  label: string;
  reason: string;
}

export interface WorkflowIssue {
  severity: "error" | "warning" | "info";
  code: string;
  agentId?: string | null;
  message: string;
}

export interface WorkflowCheck {
  issues: WorkflowIssue[];
  hasDeployment: boolean;
  coordinator?: string | null;
  verifier?: string | null;
  deliveryReviewer?: string | null;
  /** "workflow" when a step reviews delivery, "factory" when another enabled agent is picked, null when none. */
  deliveryReviewerSource?: "workflow" | "factory" | null;
}

export interface WorkflowImpact {
  workflowId: string;
  name: string;
  step?: number | null;
  added: WorkflowIssue[];
  resolved: WorkflowIssue[];
}

export interface AgentPreview {
  roles: AgentRole[];
  builtInTools: string[];
  instructions: string;
  workflows: WorkflowImpact[];
  /** Why this agent can't be changed right now (a run in progress uses it), or null. */
  locked?: string | null;
}

export interface PipelineStep {
  agentId: string;
  gate: GateKind;
}

export interface PipelineDefinition {
  id: string;
  name: string;
  description: string;
  isDefault: boolean;
  steps: PipelineStep[];
  updatedAt: string;
}

/** User-facing name for a saved pipeline. */
export type Workflow = PipelineDefinition;

export interface AgentExportFile {
  agentId: string;
  agentName: string;
  path: string;
  status: "create" | "update" | "unchanged" | "skipped";
  reason?: string | null;
  content?: string | null;
}

export interface AgentExportPreview {
  workflowId: string;
  workflowName: string;
  files: AgentExportFile[];
}

export interface RepositoryConfig {
  id: string;
  owner: string;
  name: string;
  defaultBranch: string;
  hasPat: boolean;
  startFromIssues: boolean;
  fullName: string;
  createdAt: string;
}

export interface PendingInteraction {
  id: string;
  kind: "question" | "approval";
  agentId: string;
  text: string;
  purpose?: "accept-findings" | "delivery-review" | null;
  askedAt: string;
}

export interface VerificationFinding {
  criterion: string;
  severity: string;
  steps: string;
  expected: string;
  actual: string;
}

export interface VerificationState {
  verdict: "pass" | "fail" | "blocked";
  summary: string;
  agentId: string;
  findings: VerificationFinding[];
  snapshot: string;
  reportedAt: string;
}

export interface AcceptedFinding {
  finding: VerificationFinding;
  acceptedBy: string;
  acceptedAt: string;
  note?: string | null;
}

export interface DeliveryDecision {
  decision: "ship" | "hold";
  reason: string;
  agentId: string;
  snapshot: string;
  decidedAt: string;
}

export interface FactorySession {
  id: string;
  title: string;
  request: string;
  repositoryId: string;
  issueNumber?: number;
  branch: string;
  slug?: string;
  status: SessionStatus;
  stepIndex: number;
  workflowId?: string | null;
  workflowName?: string | null;
  pipeline: PipelineStep[];
  steps: Record<string, StepStatus>;
  pending?: PendingInteraction | null;
  verification?: VerificationState | null;
  verificationRounds?: number;
  acceptedFindings?: AcceptedFinding[];
  delivery?: DeliveryDecision | null;
  artifacts: string[];
  traceIds: string[];
  previewToken: string;
  pullRequestUrl?: string;
  error?: string;
  iterations: number;
  createdBy: string;
  startedBy?: string | null;
  startedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  currentAgentId?: string;
  usageTotals?: UsageTotals | null;
}

export interface SessionEvent {
  id: string;
  sessionId: string;
  ts: string;
  agent: string;
  type: string;
  to?: string;
  text: string;
  outcome?: string;
  traceId?: string;
}

export interface ArtifactInfo {
  path: string;
  agent: string;
  updatedAt: string;
  size: number;
}

export interface FactoryConfig {
  models: string[];
  copilotEnabled: boolean;
  tools: string[];
  appInsightsUrl?: string | null;
  webhookUrl: string;
}

export interface GitHubConnection {
  enabled: boolean;
  connected: boolean;
  login?: string | null;
  connectedAt?: string | null;
  expiresAt?: string | null;
}
