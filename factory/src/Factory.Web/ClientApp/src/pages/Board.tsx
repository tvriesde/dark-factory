import type { AgentDefinition, FactorySession, RepositoryConfig, StepStatus, Workflow } from "../types";
import PlayButton, { statusLabel } from "../components/PlayButton";
import { usageLine } from "../usage";

export const ALL_WORKFLOWS = "all";

interface Props {
  sessions: FactorySession[];
  agents: AgentDefinition[];
  workflows: Workflow[];
  repos: RepositoryConfig[];
  /** Undefined shows the workflow tiles; otherwise a workflow id or {@link ALL_WORKFLOWS}. */
  workflowId?: string;
  selected: { sessionId: string; agentId?: string } | null;
  onSelect: (sessionId: string, agentId?: string) => void;
  onOpenChat: (sessionId: string) => void;
  onOpenReview: (sessionId: string, interactionId: string) => void;
  onOpenUsage: (sessionId: string) => void;
  onOpenWorkflow: (workflowId?: string) => void;
  onChangeWorkflow: (session: FactorySession) => void;
  onNew: (workflowId?: string) => void;
}

const STATUSES: StepStatus[] = ["Idle", "Running", "Waiting", "Done", "Failed"];

export function ago(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return `${Math.floor(s)}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

interface Group {
  id: string;
  name: string;
  description: string;
  isDefault: boolean;
  /** False for workflows that were deleted but still have sessions. */
  saved: boolean;
  steps: Workflow["steps"];
  sessions: FactorySession[];
}

/** Sessions created before workflows existed snapshot the original "default" pipeline. */
const workflowOf = (s: FactorySession) => s.workflowId || "default";

function groupSessions(sessions: FactorySession[], workflows: Workflow[]): Group[] {
  const groups = new Map<string, Group>(workflows.map((w) => [w.id, { ...w, saved: true, sessions: [] as FactorySession[] }]));
  for (const s of sessions) {
    const id = workflowOf(s);
    if (!groups.has(id))
      groups.set(id, { id, name: s.workflowName || "Earlier workflow", description: "", isDefault: false, saved: false, steps: s.pipeline, sessions: [] });
    groups.get(id)!.sessions.push(s);
  }
  return [...groups.values()];
}

const count = (sessions: FactorySession[], ...statuses: FactorySession["status"][]) => sessions.filter((s) => statuses.includes(s.status)).length;

export default function Board(props: Props) {
  const { sessions, workflows, workflowId, onOpenWorkflow, onNew } = props;
  const groups = groupSessions(sessions, workflows);
  const group = workflowId && workflowId !== ALL_WORKFLOWS ? groups.find((g) => g.id === workflowId) : undefined;
  const shown = workflowId === ALL_WORKFLOWS ? sessions : group?.sessions ?? [];
  const title = workflowId === ALL_WORKFLOWS ? "All workflows" : group?.name ?? "Unknown workflow";

  if (!workflowId) {
    return (
      <>
        <div className="page-head">
          <h1>Sessions</h1>
          <p>{sessions.length} total · {count(sessions, "Waiting")} need you · {count(sessions, "Running", "Queued")} running</p>
          <div className="spacer" />
          <button className="btn" onClick={() => onOpenWorkflow(ALL_WORKFLOWS)}>All sessions</button>
        </div>
        <div className="wf-tiles">
          {groups.map((g) => <WorkflowTile key={g.id} group={g} agents={props.agents} onOpen={() => onOpenWorkflow(g.id)} />)}
        </div>
      </>
    );
  }

  const counts = shown.reduce<Record<string, number>>((acc, s) => ((acc[s.status] = (acc[s.status] ?? 0) + 1), acc), {});
  return (
    <>
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <ol>
          <li><button className="linkish" onClick={() => onOpenWorkflow()}>Sessions</button></li>
          <li aria-current="page">{title}{group?.isDefault && <span className="pill">Default</span>}</li>
        </ol>
      </nav>
      <div className="page-head">
        <h1>{title}</h1>
        <p>
          {shown.length} total · {counts.NotStarted ? `${counts.NotStarted} not started · ` : ""}{counts.Running ?? 0} running · {counts.Waiting ?? 0} waiting · {counts.Done ?? 0} done
        </p>
        <div className="spacer" />
        <div className="legend" aria-label="Status legend">
          {STATUSES.map((s) => (
            <span key={s} className="status"><span className={`dot s-${s}`} />{s}</span>
          ))}
        </div>
      </div>
      {group && !group.saved && <div className="notice" style={{ marginBottom: 12 }}>This workflow was deleted. Its sessions keep the agents they started with.</div>}
      {shown.length === 0 ? (
        <div className="card empty">
          <p>No sessions use this workflow yet.</p>
          <button className="btn primary" onClick={() => onNew(group?.saved ? group.id : undefined)}>New request</button>
        </div>
      ) : (
        <SessionGrid {...props} sessions={shown} steps={group?.steps ?? workflows.find((w) => w.isDefault)?.steps ?? []} showWorkflow={!group} />
      )}
    </>
  );
}

function WorkflowTile({ group: g, agents, onOpen }: { group: Group; agents: AgentDefinition[]; onOpen: () => void }) {
  const name = (id: string) => agents.find((a) => a.id === id)?.name ?? id;
  const waiting = count(g.sessions, "Waiting");
  const last = g.sessions.reduce<string | null>((m, s) => (!m || s.updatedAt > m ? s.updatedAt : m), null);
  const stats: [string, number, string][] = [
    ["Needs you", waiting, "s-Waiting"],
    ["Running", count(g.sessions, "Running", "Queued"), "s-Running"],
    ["Not started", count(g.sessions, "NotStarted"), "s-Idle"],
    ["Done", count(g.sessions, "Done"), "s-Done"],
    ["Failed", count(g.sessions, "Failed"), "s-Failed"],
  ];
  return (
    <button className={`card wf-tile ${waiting ? "attention" : ""}`} onClick={onOpen} aria-label={`${g.name}: ${g.sessions.length} sessions, ${waiting} need you`}>
      <span className="wf-tile-head">
        <strong>{g.name}</strong>
        {g.isDefault && <span className="pill">Default</span>}
        {!g.saved && <span className="pill muted">Deleted</span>}
        <span className="spacer" />
        <span className="muted mono">{g.sessions.length} {g.sessions.length === 1 ? "session" : "sessions"}</span>
      </span>
      {g.description && <span className="muted wf-desc">{g.description}</span>}
      <span className="wf-flow">{g.steps.map((s) => name(s.agentId) + (s.gate !== "None" ? " ◆" : "")).join(" → ")}</span>
      <span className="wf-stats">
        {stats.map(([label, n, cls]) => (
          <span key={label} className={n ? "" : "zero"}><span className={`dot ${cls}`} /><b>{n}</b> {label}</span>
        ))}
      </span>
      <span className="muted mono wf-last">{last ? `Last activity ${ago(last)} ago` : "No sessions yet"}</span>
    </button>
  );
}

function SessionGrid({ sessions, agents, workflows, repos, steps, showWorkflow, selected, onSelect, onOpenChat, onOpenReview, onOpenUsage, onChangeWorkflow }:
  Props & { steps: Workflow["steps"]; showWorkflow: boolean }) {
  // Columns follow the workflow, with agents that only appear in older session snapshots appended.
  const columns: string[] = [];
  const gates = new Map<string, string>();
  for (const s of steps) {
    columns.push(s.agentId);
    if (s.gate !== "None") gates.set(s.agentId, s.gate === "ApproveBefore" ? "Approval before run" : "Approval after run");
  }
  for (const s of sessions) for (const p of s.pipeline) if (!columns.includes(p.agentId)) columns.push(p.agentId);
  const name = (id: string) => agents.find((a) => a.id === id)?.name ?? id;
  const repoName = (id: string) => repos.find((r) => r.id === id)?.fullName ?? id;
  const workflowName = (s: FactorySession) => workflows.find((w) => w.id === workflowOf(s))?.name ?? s.workflowName ?? "Earlier workflow";

  return (
    <div className="board">
      <table>
        <thead>
          <tr>
            <th scope="col">Session</th>
            {columns.map((c, i) => (
              <ColumnHead key={c} label={name(c)} gate={gates.get(c)} first={i === 0} />
            ))}
          </tr>
        </thead>
        <tbody>
          {sessions.map((s) => {
            const pending = s.status === "Waiting" ? s.pending : null;
            const approval = pending?.kind === "approval" ? pending : null;
            return (
            <tr key={s.id} className={`session s-${s.status}`}>
              <td className="meta">
                <div>
                  <div className="title" title={s.title} onClick={() => onSelect(s.id)} role="button" tabIndex={0}
                    onKeyDown={(e) => e.key === "Enter" && onSelect(s.id)}>
                    {s.title}
                  </div>
                  <div className="sub">
                    <span className="status"><span className={`dot s-${s.status}`} />{statusLabel(s.status)}</span>
                    <span title={repoName(s.repositoryId)}>{s.issueNumber ? `#${s.issueNumber}` : s.id.slice(0, 6)}</span>
                    <span>{ago(s.updatedAt)}</span>
                    {s.status === "NotStarted" ? (
                      <button className="btn small" onClick={() => onChangeWorkflow(s)} title="Change workflow before Play">
                        {workflowName(s)} ▾
                      </button>
                    ) : showWorkflow && <span title="Workflow">{workflowName(s)}</span>}
                    {s.status === "NotStarted" && <PlayButton session={s} />}
                  </div>
                  {s.usageTotals && s.usageTotals.attempts > 0 && (
                    <button className="usage-line linkish" onClick={() => onOpenUsage(s.id)} title="Open session usage">
                      Usage: {usageLine(s.usageTotals)}
                    </button>
                  )}
                </div>
              </td>
              {columns.map((c) => {
                const inPipeline = s.pipeline.some((p) => p.agentId === c);
                const st: StepStatus = s.steps[c] ?? "Idle";
                const isSel = selected?.sessionId === s.id && selected.agentId === c;
                const review = approval?.agentId === c && st === "Waiting" ? approval : null;
                const question = !review && pending?.kind === "question" && pending.agentId === c && st === "Waiting" ? pending : null;
                const label = review ? "Review approval" : question ? "Answer question" : st;
                const open = () => review ? onOpenReview(s.id, review.id) : question ? onOpenChat(s.id) : onSelect(s.id, c);
                return (
                  <td key={c}>
                    {inPipeline ? (
                      <button className={`cell s-${st} ${isSel ? "selected" : ""} ${review || question ? "review-cell" : ""}`} onClick={open}
                        aria-label={`${name(c)}: ${label}`} title={`${name(c)} · ${label}`}>
                        {st === "Idle" ? "" : label}
                      </button>
                    ) : (
                      <div className="cell absent" aria-hidden />
                    )}
                  </td>
                );
              })}
            </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function ColumnHead({ label, gate, first }: { label: string; gate?: string; first: boolean }) {
  return (
    <th scope="col" style={{ paddingLeft: first ? 4 : undefined }}>
      {label}
      {gate && <span className="gate" title={gate}>◆</span>}
    </th>
  );
}
