import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { api, branchUrl, previewUrl } from "../api";
import type { AgentDefinition, ArtifactInfo, FactoryConfig, FactorySession, SessionEvent } from "../types";
import PlayButton, { statusLabel } from "./PlayButton";

const ArtifactView = lazy(() => import("./ArtifactView"));
const isMarkdown = (path: string) => /\.(md|markdown)$/i.test(path);

interface Props {
  session: FactorySession;
  agentId?: string;
  agents: AgentDefinition[];
  config: FactoryConfig | null;
  lastEvent: SessionEvent | null;
  onAgentFilter: (agentId?: string) => void;
  onClose: () => void;
  onOpenChat: () => void;
  onOpenReview: (sessionId: string, interactionId: string) => void;
  onReplay: () => void;
}

export function useSessionEvents(sessionId: string, lastEvent: SessionEvent | null) {
  const [events, setEvents] = useState<SessionEvent[]>([]);
  useEffect(() => {
    let active = true;
    setEvents([]);
    api.events(sessionId).then((e) => active && setEvents(e)).catch(() => {});
    return () => {
      active = false;
    };
  }, [sessionId]);
  useEffect(() => {
    if (lastEvent?.sessionId === sessionId)
      setEvents((prev) => (prev.some((e) => e.id === lastEvent.id) ? prev : [...prev, lastEvent]));
  }, [lastEvent, sessionId]);
  return events;
}

const eventDate = new Intl.DateTimeFormat(undefined, { year: "numeric", month: "short", day: "numeric" });
const eventTime = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" });

export default function SessionPanel({ session, agentId, agents, config, lastEvent, onAgentFilter, onClose, onOpenChat, onOpenReview, onReplay }: Props) {
  const [tab, setTab] = useState<"activity" | "artifacts" | "details">("activity");
  const [showTools, setShowTools] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const events = useSessionEvents(session.id, lastEvent);
  const bodyRef = useRef<HTMLDivElement>(null);
  const followLatest = useRef(true);
  const name = (id: string) => agents.find((a) => a.id === id)?.name ?? id;

  const chronological = useMemo(() => [...events].sort((a, b) => Date.parse(a.ts) - Date.parse(b.ts)), [events]);
  const visible = useMemo(() => chronological.filter((e) =>
    (!agentId || e.agent === agentId || e.to === agentId) && (showTools || e.type !== "tool")
  ), [chronological, agentId, showTools]);

  useLayoutEffect(() => {
    followLatest.current = true;
  }, [session.id, tab, agentId, showTools]);

  useLayoutEffect(() => {
    const body = bodyRef.current;
    if (tab === "activity" && body && followLatest.current) body.scrollTop = body.scrollHeight;
  }, [session.id, tab, visible]);

  const act = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const preview = previewUrl(session);
  const branch = branchUrl(session);
  const traceUrl = config?.appInsightsUrl;
  const active = ["NotStarted", "Running", "Queued", "Waiting"].includes(session.status);
  const lastActivity = chronological.at(-1)?.ts ?? session.updatedAt;
  const stalled = session.status === "Running" && !session.pending && !!lastActivity && Date.now() - new Date(lastActivity).getTime() > 10 * 60_000;

  return (
    <aside className="drawer wide" aria-label={`Session ${session.title}`}>
      <div className="drawer-head">
        <div className="row">
          <h2 className="drawer-title" title={session.title}>{session.title}</h2>
          <button className="btn ghost small" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
          <span className="status"><span className={`dot s-${session.status}`} />{statusLabel(session.status)}</span>
          <span className="mono muted">{session.id}</span>
          <span className="mono muted">{session.branch}</span>
          <div className="spacer" />
          {session.status === "NotStarted" && <PlayButton session={session} />}
          {session.pending?.kind === "approval" && (
            <button className="btn small primary" onClick={() => session.pending && onOpenReview(session.id, session.pending.id)}>Review approval</button>
          )}
          {session.pending?.kind === "question" && <button className="btn small primary" onClick={onOpenChat}>Reply to {name(session.pending.agentId)}</button>}
          <button className="btn small" onClick={onReplay}>Replay</button>
          {branch && <a className="btn small" href={branch} target="_blank" rel="noreferrer">Files on GitHub</a>}
          {preview && <a className="btn small" href={preview} target="_blank" rel="noreferrer">Preview</a>}
          {session.pullRequestUrl && <a className="btn small" href={session.pullRequestUrl} target="_blank" rel="noreferrer">Pull request</a>}
          {traceUrl && <a className="btn small" href={traceUrl} target="_blank" rel="noreferrer">Traces</a>}
          {session.status === "Failed" && (
            <button className="btn small" disabled={busy} onClick={() => act(() => api.retry(session.id))}>Retry</button>
          )}
          {stalled && (
            <button className="btn small" disabled={busy} title="No activity for over 10 minutes. Resume reruns the current step."
              onClick={() => act(() => api.retry(session.id))}>Resume stalled run</button>
          )}
          {active && (
            <button className="btn small danger" disabled={busy} onClick={() => confirm("Cancel this session?") && act(() => api.cancel(session.id))}>
              Cancel
            </button>
          )}
        </div>
        {session.error && <div className="error">{session.error}</div>}
        {error && <div className="error" role="alert">{error}</div>}
        <div className="chips" role="group" aria-label="Filter by agent">
          <button className="chip" aria-pressed={!agentId} onClick={() => onAgentFilter(undefined)}>all</button>
          {session.pipeline.map((p) => (
            <button key={p.agentId} className="chip" aria-pressed={agentId === p.agentId} onClick={() => onAgentFilter(p.agentId)}>
              <span className={`dot s-${session.steps[p.agentId] ?? "Idle"}`} style={{ marginRight: 6 }} />
              {name(p.agentId)}
            </button>
          ))}
        </div>
      </div>
      <div className="tabs" role="tablist">
        {(["activity", "artifacts", "details"] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{t[0].toUpperCase() + t.slice(1)}</button>
        ))}
        <div className="spacer" />
        {tab === "activity" && (
          <label className="check" style={{ fontSize: 12 }}>
            <input type="checkbox" checked={showTools} onChange={(e) => setShowTools(e.target.checked)} /> tool calls
          </label>
        )}
      </div>
      <div className="drawer-body" ref={bodyRef} onScroll={(e) => {
        if (tab !== "activity") return;
        const { scrollHeight, scrollTop, clientHeight } = e.currentTarget;
        followLatest.current = scrollHeight - scrollTop - clientHeight <= 8;
      }}>
        {tab === "activity" && (
          visible.length === 0 ? <p className="muted">No activity yet.</p> : (
            <div className="timeline">
              {visible.map((e) => (
                <div key={e.id} className={`ev ${e.type}`}>
                  <time dateTime={e.ts}>
                    <span>{eventDate.format(new Date(e.ts))}</span>
                    <span>{eventTime.format(new Date(e.ts))}</span>
                  </time>
                  <div>
                    <div className="head">
                      <span className={`type t-${e.type}`}>{e.type}</span>
                      <span>{!e.agent || e.agent === "factory" ? "orchestrator" : name(e.agent)}{e.to ? ` → ${name(e.to)}` : ""}</span>
                      {e.outcome && <span className="muted">{e.outcome}</span>}
                    </div>
                    <div className="text">{e.text}</div>
                  </div>
                </div>
              ))}
            </div>
          )
        )}
        {tab === "artifacts" && <Artifacts session={session} agentId={agentId} />}
        {tab === "details" && (
          <div className="stack">
            <section className="stack" style={{ gap: 6 }}>
              <h3>Request</h3>
              <pre className="code">{session.request}</pre>
            </section>
            <section className="grid-2">
              <div><h3>Repository</h3><div className="mono">{session.repositoryId}</div></div>
              <div><h3>Created by</h3><div>{session.createdBy}</div></div>
              <div><h3>Started by</h3><div>{session.startedBy ?? "Not started"}</div></div>
              <div><h3>Slug</h3><div className="mono">{session.slug ?? "—"}</div></div>
              <div><h3>Iterations</h3><div className="mono">{session.iterations}</div></div>
            </section>
            <section className="stack" style={{ gap: 6 }}>
              <h3>Trace ids</h3>
              {session.traceIds.length === 0 ? <span className="muted">None yet.</span> : session.traceIds.map((t) => (
                <div key={t} className="mono">{t}</div>
              ))}
              {traceUrl && <p className="muted">Search for these ids in Application Insights → Transaction search, or open Agents (preview) in the portal.</p>}
            </section>
          </div>
        )}
      </div>
    </aside>
  );
}

function Artifacts({ session, agentId }: { session: FactorySession; agentId?: string }) {
  const [items, setItems] = useState<ArtifactInfo[]>([]);
  const [current, setCurrent] = useState<string | null>(null);
  const [content, setContent] = useState<string>();

  useEffect(() => {
    api.artifacts(session.id).then(setItems).catch(() => {});
  }, [session.id, session.artifacts.length]);

  useEffect(() => {
    if (!current) return;
    setContent(undefined);
    api.artifact(session.id, current).then((c) => setContent(typeof c === "string" ? c : JSON.stringify(c, null, 2))).catch((e) => setContent(String(e.message)));
  }, [current, session.id]);

  const list = items.filter((a) => !agentId || a.agent === agentId);
  useEffect(() => {
    // Open the most readable file first: a Markdown artifact if there is one.
    if (list.length && !list.some((a) => a.path === current)) setCurrent((list.find((a) => isMarkdown(a.path)) ?? list[0]).path);
  }, [current, list]);

  if (list.length === 0) return <p className="muted">No artifacts{agentId ? " from this agent" : ""} yet.</p>;
  return (
    <div className="artifacts">
      <ul>
        {list.map((a) => (
          <li key={a.path}>
            <button aria-current={current === a.path} onClick={() => setCurrent(a.path)} title={`${a.agent} · ${a.size} chars`}>
              {a.path.replace(`use-case/${session.slug}/`, "")}
            </button>
          </li>
        ))}
      </ul>
      <div>{!current ? <p className="muted">Select a file.</p>
        : content === undefined ? <p className="muted">Loading…</p>
        : <Suspense fallback={<p className="muted">Loading…</p>}><ArtifactView key={current} session={session} path={current} source={content} className="panel-artifact" /></Suspense>}</div>
    </div>
  );
}
