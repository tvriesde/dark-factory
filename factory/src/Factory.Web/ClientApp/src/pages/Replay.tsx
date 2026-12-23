import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { branchUrl, githubFileUrl } from "../api";
import { useSessionEvents } from "../components/SessionPanel";
import type { AgentDefinition, FactorySession, SessionEvent } from "../types";

interface Props {
  sessions: FactorySession[];
  agents: AgentDefinition[];
  sessionId: string | null;
  lastEvent: SessionEvent | null;
  onSelectSession: (id: string) => void;
  onOpenSession: (id: string) => void;
}

const HUB = "factory";
const HUMAN = "maintainer";
const SPEEDS = [0.5, 1, 2, 4];
const STEP_MS = 1400;
const W = 680, H = 420, NW = 128, NH = 34;

type EdgeStyle = "handoff" | "reply" | "blocker";
const edgeStyle = (e: SessionEvent): EdgeStyle =>
  e.type === "handoff" ? "handoff" : e.type === "blocked" || e.type === "error" ? "blocker" : "reply";
const isFailure = (e: SessionEvent) => e.type === "blocked" || e.type === "error";

export default function Replay({ sessions, agents, sessionId, lastEvent, onSelectSession, onOpenSession }: Props) {
  const session = sessions.find((s) => s.id === sessionId) ?? sessions[0];
  if (!session) return <div className="empty">No sessions to replay yet.</div>;
  return <ReplayView key={session.id} session={session} sessions={sessions} agents={agents} lastEvent={lastEvent}
    onSelectSession={onSelectSession} onOpenSession={onOpenSession} />;
}

function ReplayView({ session, sessions, agents, lastEvent, onSelectSession, onOpenSession }: {
  session: FactorySession; sessions: FactorySession[]; agents: AgentDefinition[]; lastEvent: SessionEvent | null;
  onSelectSession: (id: string) => void; onOpenSession: (id: string) => void;
}) {
  const all = useSessionEvents(session.id, lastEvent);
  const [showTools, setShowTools] = useState(false);
  const steps = useMemo(() => all.filter((e) => showTools || e.type !== "tool"), [all, showTools]);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [mode, setMode] = useState<"replay" | "full">("replay");
  const [filter, setFilter] = useState("");

  const last = Math.max(steps.length - 1, 0);
  const cur = Math.min(step, last);
  const current = steps[cur];
  const name = (id: string) => (id === HUB ? "Orchestrator" : id === HUMAN ? "Maintainer" : agents.find((a) => a.id === id)?.name ?? id);
  const coordinator = session.pipeline.map((p) => agents.find((a) => a.id === p.agentId))
    .find((a) => a && (a.tools.includes("factory:route_to") || a.tools.includes("factory:*")))?.id;

  useEffect(() => {
    if (!playing) return;
    if (cur >= last) { setPlaying(false); return; }
    const t = setTimeout(() => setStep(cur + 1), STEP_MS / speed);
    return () => clearTimeout(t);
  }, [playing, cur, last, speed]);

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      const el = ev.target as HTMLElement;
      if (el.closest("input, select, textarea, button, a, [contenteditable]")) return;
      if (ev.key === " ") { ev.preventDefault(); setPlaying((p) => (cur >= last ? false : !p)); }
      else if (ev.key === "ArrowLeft") { setPlaying(false); setStep(Math.max(cur - 1, 0)); }
      else if (ev.key === "ArrowRight") { setPlaying(false); setStep(Math.min(cur + 1, last)); }
      else if (ev.key.toLowerCase() === "r") { setPlaying(false); setStep(0); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cur, last]);

  const nodes = useMemo(() => {
    const ids = session.pipeline.map((p) => p.agentId);
    for (const e of all) for (const id of [e.agent, e.to]) if (id && id !== HUB && id !== HUMAN && !ids.includes(id)) ids.push(id);
    ids.push(HUMAN);
    const pos: Record<string, { x: number; y: number }> = { [HUB]: { x: W / 2, y: H / 2 } };
    ids.forEach((id, i) => {
      const a = -Math.PI / 2 + (2 * Math.PI * i) / ids.length;
      pos[id] = { x: W / 2 + Math.cos(a) * (W / 2 - NW / 2 - 8), y: H / 2 + Math.sin(a) * (H / 2 - NH / 2 - 8) };
    });
    return { ids: [HUB, ...ids], pos };
  }, [session.pipeline, all]);

  // One edge per (from, to, style), remembering the first and last step that used it.
  const edges = useMemo(() => {
    const map = new Map<string, { from: string; to: string; style: EdgeStyle; steps: number[] }>();
    steps.forEach((e, i) => {
      const from = e.agent || HUB;
      const to = e.to;
      if (!to || to === from || !nodes.pos[from] || !nodes.pos[to]) return;
      const style = edgeStyle(e);
      const k = `${from}|${to}|${style}`;
      const edge = map.get(k) ?? { from, to, style, steps: [] };
      edge.steps.push(i);
      map.set(k, edge);
    });
    return [...map.values()];
  }, [steps, nodes]);

  const nodeState = (id: string) => {
    if (current && (current.agent === id || current.to === id || (!current.agent && id === HUB))) return isFailure(current) ? "fail" : "current";
    const seen = steps.slice(0, cur).some((e) => e.agent === id || e.to === id);
    return seen ? "past" : "future";
  };

  const branch = branchUrl(session);
  const fileUrl = (path: string) => githubFileUrl(session, path);
  const activeAgents = new Set(all.map((e) => e.agent).filter((a) => a && a !== HUB && a !== HUMAN)).size;
  const outcome = [...all].reverse().find((e) => e.outcome)?.outcome ?? session.status.toLowerCase();
  const startTs = steps[0] ? Date.parse(steps[0].ts) : 0;
  const elapsed = current ? fmtElapsed(Date.parse(current.ts) - startTs) : "—";

  const transcript = steps
    .map((e, i) => ({ e, i }))
    .filter(({ i }) => mode === "full" || i <= cur)
    .filter(({ e }) => !filter || e.agent === filter || e.to === filter);

  const listRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>('[aria-current="step"]')?.scrollIntoView({ block: "nearest" });
  }, [cur, mode, filter]);

  const jump = (i: number) => { setPlaying(false); setStep(i); };
  const participants = nodes.ids.filter((id) => id !== HUB && all.some((e) => e.agent === id || e.to === id));

  return (
    <div className="replay">
      <div className="page-head replay-head">
        <div style={{ minWidth: 0 }}>
          <h3>History</h3>
          <h1>Session replay</h1>
          <p>Step through agent handoffs, replies and decisions as they happened.</p>
        </div>
        <div className="spacer" />
        <button className="btn" onClick={() => onOpenSession(session.id)}>Open session</button>
        {branch && <a className="btn" href={branch} target="_blank" rel="noreferrer">Files on GitHub</a>}
      </div>

      <div className="replay-bar">
        <label className="field" style={{ width: 340, maxWidth: "100%" }}>
          Switch session
          <select value={session.id} onChange={(e) => onSelectSession(e.target.value)}>
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>{s.issueNumber ? `Issue #${s.issueNumber} · ` : ""}{s.title}</option>
            ))}
          </select>
        </label>
        <h2 className="replay-title" title={session.title}>{session.title}</h2>
        <div className="chips">
          {session.issueNumber && <span className="chip static">#{session.issueNumber}</span>}
          <span className="chip static">{steps.length} steps</span>
          <span className="chip static">{activeAgents} active agents</span>
          <span className="chip static"><span className={`dot s-${session.status}`} style={{ marginRight: 6 }} />Outcome: {outcome}</span>
        </div>
      </div>

      <div className="replay-grid">
        <div className="stack">
          <section className="card card-body stack" aria-labelledby="map-h">
            <div><h3>Activity map</h3><h2 id="map-h">Agent interaction graph</h2></div>
            <svg className="graph" viewBox={`0 0 ${W} ${H}`} role="img"
              aria-label={current ? `Step ${cur + 1}: ${describe(current, name)}` : "No interactions yet"}>
              <defs>
                {(["past", "current", "future"] as const).map((s) => (
                  <marker key={s} id={`arrow-${s}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                    <path d="M0,0 L10,5 L0,10 z" className={`arrowhead ${s}`} />
                  </marker>
                ))}
              </defs>
              {edges.map((ed) => {
                const state = ed.steps.includes(cur) ? "current" : ed.steps[0] < cur ? "past" : "future";
                const [a, b] = endpoints(nodes.pos[ed.from], nodes.pos[ed.to], ed.from < ed.to ? 1 : -1);
                return (
                  <line key={`${ed.from}|${ed.to}|${ed.style}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                    className={`edge ${ed.style} ${state}`} markerEnd={`url(#arrow-${state})`}
                    onClick={() => jump(ed.steps.find((s) => s >= cur) ?? ed.steps[0])}>
                    <title>{`${name(ed.from)} → ${name(ed.to)} · ${ed.style} ×${ed.steps.length}`}</title>
                  </line>
                );
              })}
              {nodes.ids.map((id) => {
                const p = nodes.pos[id];
                const state = nodeState(id);
                return (
                  <g key={id} className={`node ${state} ${id === HUB ? "hub" : ""} ${id === coordinator ? "coordinator" : ""}`}
                    transform={`translate(${p.x - NW / 2},${p.y - NH / 2})`}>
                    <title>{id === HUB ? "Orchestrator: the factory engine, not an agent. It starts every step, enforces the approval gates and runs the fix loop."
                      : id === coordinator ? `${name(id)} is the coordinator (factory:route_to). The orchestrator calls it at the start and when work is stuck or needs rerouting.`
                      : name(id)}</title>
                    <rect width={NW} height={NH} rx={5} />
                    <circle cx={16} cy={NH / 2} r={10} />
                    <text x={16} y={NH / 2 + 3.5} textAnchor="middle" className="initials">{initials(name(id))}</text>
                    <text x={32} y={NH / 2 + 4} className="label">{clip(name(id), 14)}</text>
                    {id === HUB && <text x={NW / 2} y={NH + 12} textAnchor="middle" className="node-tag">engine · runs every step</text>}
                    {id === coordinator && <text x={NW / 2} y={-5} textAnchor="middle" className="node-tag coord">◆ Coordinator</text>}
                  </g>
                );
              })}
            </svg>
            <div className="graph-legend muted">
              <span><i className="lg solid" />Handoff</span>
              <span><i className="lg dashed" />Reply / question</span>
              <span><i className="lg dotted" />Blocker</span>
              <span><i className="lg sw current" />Current</span>
              <span><i className="lg sw past" />Past</span>
              <span><i className="lg sw future" />Future</span>
            </div>
            <p className="muted" style={{ margin: 0, fontSize: 12 }}>
              <strong>Orchestrator</strong> (centre) is the factory engine, not an agent: it starts each step, holds the approval gates and runs
              the Tester ↔ Developer fix loop. {coordinator
                ? <><strong>{name(coordinator)}</strong> is the coordinator: an agent called at the start and when work is stuck or needs rerouting.</>
                : "This workflow has no coordinator, so blockers come straight to you."}
            </p>
            {current && <div className="now" aria-live="polite">{describe(current, name)}</div>}
          </section>

          <section className="card card-body stack" aria-label="Playback">
            <div className="row" style={{ flexWrap: "wrap" }}>
              <button className="btn" disabled={cur === 0} onClick={() => jump(Math.max(cur - 1, 0))}>Previous</button>
              <button className={`btn ${playing ? "" : "primary"}`} disabled={steps.length < 2}
                onClick={() => (cur >= last ? (setStep(0), setPlaying(true)) : setPlaying(!playing))}>
                {playing ? "Pause" : cur >= last && steps.length > 1 ? "Replay" : "Play"}
              </button>
              <button className="btn" disabled={cur >= last} onClick={() => jump(Math.min(cur + 1, last))}>Next</button>
              <button className="btn" disabled={cur === 0 && !playing} onClick={() => jump(0)}>Reset</button>
              <div className="spacer" />
              <label className="row muted" style={{ gap: 6 }}>
                Speed
                <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))} style={{ width: 72 }}>
                  {SPEEDS.map((s) => <option key={s} value={s}>{s}×</option>)}
                </select>
              </label>
              <span className="mono muted">Step {steps.length ? cur + 1 : 0} / {steps.length} · T+{elapsed}</span>
            </div>
            <label className="field">
              Timeline
              <input type="range" min={0} max={last} value={cur} disabled={steps.length < 2}
                onChange={(e) => jump(Number(e.target.value))} aria-valuetext={current ? describe(current, name) : undefined} />
            </label>
            <div className="ticks" aria-hidden>
              {steps.map((e, i) => (
                <button key={e.id} tabIndex={-1} className={`tick t-${e.type} ${i === cur ? "cur" : i < cur ? "past" : ""}`}
                  title={`${i + 1}. ${describe(e, name)}`} onClick={() => jump(i)} />
              ))}
            </div>
            <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
              <span className="muted" style={{ fontSize: 12 }}>Keys: Space play/pause · ← previous · → next · R reset (when focus is not on a control)</span>
              <label className="check" style={{ fontSize: 12 }}>
                <input type="checkbox" checked={showTools} onChange={(e) => { setShowTools(e.target.checked); jump(0); }} /> include tool calls
              </label>
            </div>
          </section>
        </div>

        <section className="card transcript" aria-labelledby="tr-h">
          <div className="card-body stack" style={{ borderBottom: "1px solid var(--line)" }}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <div><h3>Live reconstruction</h3><h2 id="tr-h">Communication transcript</h2></div>
              <span className="muted">{transcript.length} interactions</span>
            </div>
            <div className="row" style={{ flexWrap: "wrap" }}>
              <div className="seg" role="group" aria-label="Transcript mode">
                <button aria-pressed={mode === "replay"} onClick={() => setMode("replay")}>Up to current step</button>
                <button aria-pressed={mode === "full"} onClick={() => setMode("full")}>Full transcript</button>
              </div>
              <label className="row muted" style={{ gap: 6, flex: 1, minWidth: 200 }}>
                Filter
                <select value={filter} onChange={(e) => setFilter(e.target.value)}>
                  <option value="">All agents</option>
                  {participants.map((id) => <option key={id} value={id}>{name(id)}</option>)}
                </select>
              </label>
            </div>
          </div>
          <ol className="msgs" ref={listRef}>
            {transcript.length === 0 && <li className="muted" style={{ padding: 16 }}>No interactions{filter ? " for this agent" : ""} yet.</li>}
            {transcript.map(({ e, i }) => (
              <li key={e.id} aria-current={i === cur ? "step" : undefined}
                className={`tmsg ${e.agent === HUB || e.type === "handoff" || e.type === "start" ? "lead" : "reply"} t-${e.type} ${i > cur ? "future" : ""}`}>
                <button className="tmsg-btn" onClick={() => jump(i)} aria-label={`Go to step ${i + 1}`}>
                  <span className="avatar">{initials(name(e.agent || HUB))}</span>
                  <span className="who">{name(e.agent || HUB)}{e.to ? ` → ${name(e.to)}` : ""}</span>
                  <span className={`tag t-${e.type}`}>{e.type}</span>
                  {e.outcome && <span className="tag">{e.outcome}</span>}
                  <time dateTime={e.ts}>{new Date(e.ts).toLocaleString([], { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" })}</time>
                </button>
                <div className="text">{linkify(e.text, fileUrl)}</div>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}

function describe(e: SessionEvent, name: (id: string) => string) {
  const from = name(e.agent || HUB);
  return `${from}${e.to ? ` → ${name(e.to)}` : ""} · ${e.type}`;
}

function endpoints(a: { x: number; y: number }, b: { x: number; y: number }, side: number) {
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
  // Offset opposite directions so A→B and B→A edges don't overlap.
  const ox = (-dy / len) * 5 * side, oy = (dx / len) * 5 * side;
  const cut = (p: { x: number; y: number }, sx: number, sy: number) => {
    const t = Math.min(NW / 2 / Math.abs(dx || 1e-9), NH / 2 / Math.abs(dy || 1e-9)) + 4 / len;
    return { x: p.x + sx * dx * t + ox, y: p.y + sy * dy * t + oy };
  };
  return [cut(a, 1, 1), cut(b, -1, -1)];
}

const initials = (n: string) => n.split(/[\s/-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const fmtElapsed = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return `${h ? `${h}:` : ""}${String(m).padStart(h ? 2 : 1, "0")}:${String(r).padStart(2, "0")}`;
};

const PATH = /(use-case\/[a-z0-9][a-z0-9-]*\/[\w./-]*[\w/])/g;

function linkify(text: string, url: (path: string) => string | null): ReactNode[] {
  return text.split(PATH).map((part, i) => {
    const href = i % 2 === 1 && !part.includes("..") ? url(part) : null;
    return href ? <a key={i} className="file" href={href} target="_blank" rel="noreferrer">{part}</a> : part;
  });
}
