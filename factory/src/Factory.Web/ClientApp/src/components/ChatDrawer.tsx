import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import { useSessionEvents } from "./SessionPanel";
import { statusLabel } from "./PlayButton";
import type { AgentDefinition, FactorySession, SessionEvent } from "../types";

interface Props {
  sessions: FactorySession[];
  agents: AgentDefinition[];
  activeId: string | null;
  lastEvent: SessionEvent | null;
  onSelect: (id: string) => void;
  onOpenReview: (sessionId: string, interactionId: string) => void;
  onClose: () => void;
}

const CHAT_TYPES = new Set(["start", "question", "reply", "decision", "blocked", "summary", "error", "end"]);

export default function ChatDrawer({ sessions, agents, activeId, lastEvent, onSelect, onOpenReview, onClose }: Props) {
  const waiting = sessions.filter((s) => s.status === "Waiting" && s.pending);
  const recent = sessions.filter((s) => !waiting.includes(s)).slice(0, 15);
  const active = sessions.find((s) => s.id === activeId) ?? waiting[0];

  return (
    <aside className="drawer wide" aria-label="Inbox">
      <div className="drawer-head">
        <div className="row">
          <h2>Inbox</h2>
          <button className="btn ghost small" onClick={onClose} aria-label="Close">✕</button>
        </div>
      </div>
      <div />
      <div className="chat" style={{ minHeight: 0 }}>
        <div className="chat-list">
          {waiting.length === 0 && <p className="muted" style={{ padding: 14 }}>Nothing is waiting for you.</p>}
          {[...waiting, ...recent].map((s) => (
            <button key={s.id} aria-current={active?.id === s.id} onClick={() => onSelect(s.id)}>
              <span className="t">{s.title}</span>
              <span className="status"><span className={`dot s-${s.status}`} />{s.pending ? `${s.pending.kind} · ${s.pending.agentId}` : statusLabel(s.status)}</span>
            </button>
          ))}
        </div>
        {active ? <Thread key={active.id} session={active} agents={agents} lastEvent={lastEvent} onOpenReview={onOpenReview} /> : <div className="empty">Select a session.</div>}
      </div>
    </aside>
  );
}

function Thread({ session, agents, lastEvent, onOpenReview }: Pick<Props, "agents" | "lastEvent" | "onOpenReview"> & { session: FactorySession }) {
  const events = useSessionEvents(session.id, lastEvent).filter((e) => CHAT_TYPES.has(e.type));
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentFor, setSentFor] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const name = (id: string) => agents.find((a) => a.id === id)?.name ?? id;
  const pending = session.pending && sentFor !== session.pending.id ? session.pending : null;

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [events.length]);

  const send = async () => {
    if (pending?.kind !== "question" || busy || !text.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await api.reply(session.id, pending.id, text);
      setSentFor(pending.id);
      setText("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="chat-thread">
      <div className="messages" aria-live="polite">
        {events.map((e) => {
          const mine = e.agent === "maintainer";
          const ask = e.type === "question" || e.outcome === "awaiting-approval";
          return (
            <div key={e.id} className={`msg ${mine ? "me" : ""} ${ask ? "ask" : ""}`}>
              <div className="who">{mine ? (e.type === "start" ? "request" : e.type === "decision" ? "you · decision" : "you") : `${!e.agent || e.agent === "factory" ? "orchestrator" : name(e.agent)} · ${e.type}`}</div>
              {e.text}
            </div>
          );
        })}
        <div ref={end} />
      </div>
      <div className="composer">
        {error && <div className="error" role="alert">{error}</div>}
        {pending?.kind === "approval" ? (
          <div className="notice row">
            <strong>{name(pending.agentId)} needs your approval</strong>
            <button className="btn primary" onClick={() => onOpenReview(session.id, pending.id)}>Review approval</button>
          </div>
        ) : pending ? (
          <>
            <div className="notice">
              <strong>{name(pending.agentId)}</strong> asks:
              <div style={{ whiteSpace: "pre-wrap", marginTop: 4 }}>{pending.text}</div>
            </div>
            <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} aria-label="Your reply" autoFocus
              placeholder="Type your answer…"
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) void send();
              }} />
            <div className="row">
              <button className="btn primary" disabled={busy || !text.trim()} onClick={() => send()}>Send · Ctrl+Enter</button>
            </div>
          </>
        ) : (
          <p className="muted" style={{ margin: 0 }}>
            {sentFor && session.status === "Waiting" ? "Reply sent. The agent will continue shortly." : `Session is ${statusLabel(session.status).toLowerCase()}; no reply needed.`}
          </p>
        )}
      </div>
    </div>
  );
}
