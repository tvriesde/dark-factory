import type {
  AgentDefinition, AgentExportFile, AgentExportPreview, AgentPreview, AgentRole, ArtifactInfo, FactoryConfig, FactorySession, GitHubConnection, RepositoryConfig, SessionEvent, SessionUsageReport,
  UsageHistory, Workflow, WorkflowCheck,
} from "./types";

export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}

async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { "X-Factory-Client": "1" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), credentials: "same-origin" });
  if (res.status === 401) {
    window.location.href = `/.auth/login/aad?post_login_redirect_uri=${encodeURIComponent(location.pathname + location.hash)}`;
    throw new ApiError(401, "Signing in…");
  }
  const text = await res.text();
  if (!res.ok) {
    let message = `${res.status} ${res.statusText}`;
    let code: string | undefined;
    try {
      const j = JSON.parse(text);
      if (j?.error) message = j.error;
      else if (typeof j?.detail === "string") message = j.detail;
      if (typeof j?.code === "string") code = j.code;
    } catch { /* plain body */ }
    throw new ApiError(res.status, message, code);
  }
  if (!text) return undefined as T;
  const type = res.headers.get("content-type") ?? "";
  return (type.includes("json") ? JSON.parse(text) : text) as T;
}

export const api = {
  me: () => request<{ name: string }>("GET", "/api/me"),
  config: () => request<FactoryConfig>("GET", "/api/config"),

  githubConnection: () => request<GitHubConnection>("GET", "/api/github/connection"),
  disconnectGitHub: () => request<void>("DELETE", "/api/github/connection"),
  /** Full-page navigation: GitHub's consent screen cannot run inside fetch. */
  connectGitHub: (returnTo = location.hash || "#/agents") => {
    location.href = `/auth/github/login?returnTo=${encodeURIComponent(returnTo)}`;
  },

  agents: () => request<AgentDefinition[]>("GET", "/api/agents"),
  createAgent: ({ updatedAt: _updatedAt, ...a }: AgentDefinition) => request<AgentDefinition>("POST", "/api/agents", a),
  updateAgent: (a: AgentDefinition) => request<AgentDefinition>("PUT", `/api/agents/${a.id}`, a),
  deleteAgent: (id: string) => request<void>("DELETE", `/api/agents/${id}`),
  agentRoles: () => request<Record<string, AgentRole[]>>("GET", "/api/agents/roles"),
  previewAgent: ({ updatedAt: _updatedAt, ...a }: AgentDefinition) => request<AgentPreview>("POST", "/api/agents/preview", a),
  checkWorkflow: ({ updatedAt: _updatedAt, ...w }: Workflow) => request<WorkflowCheck>("POST", "/api/workflows/check", w),

  workflows: () => request<Workflow[]>("GET", "/api/workflows"),
  usageHistory: (days: number) => request<UsageHistory>("GET", `/api/usage?days=${days}`),
  createWorkflow: ({ updatedAt: _updatedAt, ...w }: Workflow) => request<Workflow>("POST", "/api/workflows", w),
  updateWorkflow: (w: Workflow) => request<Workflow>("PUT", `/api/workflows/${encodeURIComponent(w.id)}`, w),
  setDefaultWorkflow: (id: string) => request<Workflow[]>("POST", `/api/workflows/${encodeURIComponent(id)}/default`),
  deleteWorkflow: (id: string) => request<void>("DELETE", `/api/workflows/${encodeURIComponent(id)}`),

  repositories: () => request<RepositoryConfig[]>("GET", "/api/repositories"),
  createRepository: (r: { owner: string; name: string; defaultBranch: string; pat: string; startFromIssues: boolean }) =>
    request<{ repository: RepositoryConfig; webhookSecret: string }>("POST", "/api/repositories", r),
  updateRepository: (id: string, r: { defaultBranch?: string; pat?: string; startFromIssues?: boolean }) =>
    request<RepositoryConfig>("PUT", `/api/repositories/${id}`, r),
  rotateWebhookSecret: (id: string) => request<{ webhookSecret: string }>("POST", `/api/repositories/${id}/webhook-secret`),
  testRepository: (id: string) => request<{ ok: boolean; message: string }>("POST", `/api/repositories/${id}/test`),
  previewAgentExport: (id: string, workflowId: string) =>
    request<AgentExportPreview>("POST", `/api/repositories/${id}/agents/preview`, { workflowId }),
  publishAgents: (id: string, workflowId: string) =>
    request<{ pullRequestUrl: string; branch: string; files: AgentExportFile[] }>("POST", `/api/repositories/${id}/agents/publish`, { workflowId }),
  deleteRepository: (id: string) => request<void>("DELETE", `/api/repositories/${id}`),

  sessions: () => request<FactorySession[]>("GET", "/api/sessions?take=100"),
  session: (id: string) => request<FactorySession>("GET", `/api/sessions/${encodeURIComponent(id)}`),
  createSession: (repositoryId: string, title: string, description: string, workflowId?: string) =>
    request<FactorySession>("POST", "/api/sessions", { repositoryId, title, description, workflowId }),
  setSessionWorkflow: (id: string, workflowId: string) =>
    request<FactorySession>("PUT", `/api/sessions/${encodeURIComponent(id)}/workflow`, { workflowId }),
  startSession: (id: string) => request<FactorySession>("POST", `/api/sessions/${id}/start`),
  reply: (id: string, interactionId: string, text: string, approved?: boolean) =>
    request<void>("POST", `/api/sessions/${id}/reply`, { interactionId, text, approved }),
  cancel: (id: string) => request<void>("POST", `/api/sessions/${id}/cancel`),
  retry: (id: string, note?: string) => request<void>("POST", `/api/sessions/${id}/retry`, { note }),
  events: (id: string) => request<SessionEvent[]>("GET", `/api/sessions/${id}/events`),
  artifacts: (id: string) => request<ArtifactInfo[]>("GET", `/api/sessions/${id}/artifacts`),
  usage: (id: string) => request<SessionUsageReport>("GET", `/api/sessions/${encodeURIComponent(id)}/usage`),
  artifact: (id: string, path: string) => request<string>("GET", `/api/sessions/${id}/artifact?path=${encodeURIComponent(path)}`)
    .then((text) => text ?? ""),
};

export function previewUrl(s: FactorySession): string | null {
  if (!s.slug) return null;
  return `/preview/${s.id}/${s.previewToken}/use-case/${s.slug}/`;
}

/** GitHub view of the session's work branch; opens the use-case folder once Triage has picked a slug. */
export function branchUrl(s: FactorySession): string | null {
  const repo = githubRepo(s);
  if (!repo || !s.branch) return null;
  return `https://github.com/${repo}/tree/${s.branch}${s.slug ? `/use-case/${s.slug}` : ""}`;
}

export function githubFileUrl(s: FactorySession, path: string): string | null {
  const repo = githubRepo(s);
  return repo && s.branch ? `https://github.com/${repo}/blob/${s.branch}/${path}` : null;
}

function githubRepo(s: FactorySession): string | null {
  // Repository ids are "owner--name"; GitHub owners cannot contain "--", so the first separator splits them.
  const i = s.repositoryId.indexOf("--");
  return i < 1 ? null : `${s.repositoryId.slice(0, i)}/${s.repositoryId.slice(i + 2)}`;
}
