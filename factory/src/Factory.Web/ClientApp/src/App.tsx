import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { api } from "./api";
import { useFactoryHub } from "./realtime";
import type { AgentDefinition, FactoryConfig, FactorySession, RepositoryConfig, SessionEvent, Workflow } from "./types";
import Board from "./pages/Board";
import Agents from "./pages/Agents";
import Repositories from "./pages/Repositories";
import Replay from "./pages/Replay";
import SessionPanel from "./components/SessionPanel";
import ChatDrawer from "./components/ChatDrawer";
import NewSession from "./components/NewSession";
import GitHubConnect from "./components/GitHubConnect";
import ChangeWorkflow from "./components/ChangeWorkflow";

const ApprovalReview = lazy(() => import("./pages/ApprovalReview"));
const SessionUsage = lazy(() => import("./pages/SessionUsage"));
const UsageDashboard = lazy(() => import("./pages/UsageDashboard"));

type Page = "board" | "agents" | "repos" | "replay" | "usage";
type Route = { page: Page; id?: string } | { page: "review"; id: string; interactionId: string };
const parseHash = (): Route => {
  const [page, id, interactionId] = location.hash.replace("#/", "").split("/");
  try {
    if (page === "review" && id && interactionId)
      return { page, id: decodeURIComponent(id), interactionId: decodeURIComponent(interactionId) };
    if (page === "usage" || page === "replay" || page === "board") return { page, id: id ? decodeURIComponent(id) : undefined };
  } catch (e) {
    if (!(e instanceof URIError)) throw e;
  }
  return { page: page === "agents" || page === "repos" ? page : "board" };
};

export default function App() {
  const [route, setRoute] = useState(parseHash);
  const { page } = route;
  const [me, setMe] = useState<string>("");
  const [config, setConfig] = useState<FactoryConfig | null>(null);
  const [sessions, setSessions] = useState<FactorySession[]>([]);
  const [agents, setAgents] = useState<AgentDefinition[]>([]);
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [repos, setRepos] = useState<RepositoryConfig[]>([]);
  const [selected, setSelected] = useState<{ sessionId: string; agentId?: string } | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatSession, setChatSession] = useState<string | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [changing, setChanging] = useState<FactorySession | null>(null);
  const [lastEvent, setLastEvent] = useState<SessionEvent | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onHash = () => {
      setRoute(parseHash());
      setChatOpen(false);
      setSelected(null);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const loadSessions = useCallback(() => api.sessions().then(setSessions).catch((e) => setError(String(e.message ?? e))), []);
  const loadAgents = useCallback(async () => {
    const [nextAgents, nextWorkflows] = await Promise.all([api.agents(), api.workflows()]);
    setAgents(nextAgents);
    setWorkflows(nextWorkflows);
  }, []);
  const loadRepos = useCallback(() => api.repositories().then(setRepos).catch(() => {}), []);

  useEffect(() => {
    api.me().then((m) => setMe(m.name)).catch(() => {});
    api.config().then(setConfig).catch(() => {});
    void loadSessions();
    void loadAgents().catch((e: Error) => setError(e.message));
    void loadRepos();
  }, [loadSessions, loadAgents, loadRepos]);

  const live = useFactoryHub({
    onSession: (s) =>
      setSessions((prev) => {
        const i = prev.findIndex((x) => x.id === s.id);
        if (i < 0) return [s, ...prev];
        const next = prev.slice();
        next[i] = s;
        return next;
      }),
    onEvent: setLastEvent,
    onReconnected: () => void loadSessions(),
  });

  // Polling fallback when the realtime channel is down.
  useEffect(() => {
    if (live) return;
    const t = setInterval(() => void loadSessions(), 15000);
    return () => clearInterval(t);
  }, [live, loadSessions]);

  const sorted = useMemo(() => [...sessions].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [sessions]);
  const waiting = sorted.filter((s) => s.status === "Waiting" && s.pending);
  const selectedSession = selected ? sessions.find((s) => s.id === selected.sessionId) : undefined;

  const navigate = (next: Route) => {
    const hash = `#/${next.page}${next.id ? `/${encodeURIComponent(next.id)}` : ""}${next.page === "review" ? `/${encodeURIComponent(next.interactionId)}` : ""}`;
    if (location.hash !== hash) {
      history.pushState(null, "", hash);
      setRoute(next);
    }
    setChatOpen(false);
    setSelected(null);
  };

  const go = (page: Page) => navigate({ page });
  const boardWorkflow = route.page === "board" ? route.id : undefined;
  const openReplay = (id: string) => navigate({ page: "replay", id });
  const openReview = (id: string, interactionId: string) => navigate({ page: "review", id, interactionId });
  const openUsage = (id: string) => navigate({ page: "usage", id });
  const workflowOfSession = (id: string) => sessions.find((s) => s.id === id)?.workflowId || "default";

  const openChat = (sessionId?: string) => {
    setSelected(null);
    setChatSession(sessionId ?? waiting[0]?.id ?? null);
    setChatOpen(true);
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand"><span className="brand-mark" aria-hidden />DARK FACTORY</div>
        <nav className="nav" aria-label="Main">
          <button aria-current={page === "board" ? "page" : undefined} onClick={() => go("board")}>Board</button>
          <button aria-current={page === "replay" ? "page" : undefined} onClick={() => go("replay")}>Replay</button>
          <button aria-current={page === "usage" ? "page" : undefined} onClick={() => go("usage")}>Usage</button>
          <button aria-current={page === "agents" ? "page" : undefined} onClick={() => go("agents")}>Agents</button>
          <button aria-current={page === "repos" ? "page" : undefined} onClick={() => go("repos")}>Repositories</button>
        </nav>
        <div className="spacer" />
        <span className={`live ${live ? "on" : ""}`} title={live ? "Live updates connected" : "Reconnecting; polling every 15s"}>
          <i />{live ? "LIVE" : "OFFLINE"}
        </span>
        <button className="btn" onClick={() => (chatOpen ? setChatOpen(false) : openChat())} aria-expanded={chatOpen}>
          Inbox {waiting.length > 0 && <span className="badge" aria-label={`${waiting.length} waiting`}>{waiting.length}</span>}
        </button>
        <button className="btn primary" onClick={() => setNewOpen(true)}>New request</button>
        <GitHubConnect />
        {me && <span className="user">{me}</span>}
      </header>

      <main key={route.page === "review" ? `${route.id}/${route.interactionId}` : "workspace"} className={page === "review" ? "review-main" : undefined}>
        {error && <div className="error" role="alert" style={{ marginBottom: 12 }}>{error}</div>}
        {page === "board" && (
          <Board
            sessions={sorted}
            agents={agents}
            workflows={workflows}
            repos={repos}
            workflowId={boardWorkflow}
            selected={selected}
            onSelect={(sessionId, agentId) => {
              setChatOpen(false);
              setSelected({ sessionId, agentId });
            }}
            onOpenChat={openChat}
            onOpenReview={openReview}
            onOpenUsage={openUsage}
            onOpenWorkflow={(id) => navigate({ page: "board", id })}
            onChangeWorkflow={setChanging}
            onNew={() => setNewOpen(true)}
          />
        )}
        {page === "agents" && config && (
          <Agents agents={agents} workflows={workflows} config={config} onChanged={loadAgents}
            onAgentSaved={(agent) => setAgents((prev) => [...prev.filter((a) => a.id !== agent.id), agent]
              .sort((a, b) => a.id.localeCompare(b.id)))}
            onWorkflowSaved={(workflow) => setWorkflows((prev) => [
              ...prev.filter((w) => w.id !== workflow.id), prev.length ? workflow : { ...workflow, isDefault: true },
            ].sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || a.name.localeCompare(b.name)))}
            onDefaultChanged={setWorkflows}
          />
        )}
        {page === "repos" && config && <Repositories repos={repos} config={config} workflows={workflows} onChanged={loadRepos} />}
        {page === "replay" && (
          <Replay
            sessions={sorted}
            agents={agents}
            sessionId={route.id ?? null}
            lastEvent={lastEvent}
            onSelectSession={openReplay}
            onOpenSession={(id) => {
              setChatOpen(false);
              setSelected({ sessionId: id });
            }}
          />
        )}
        {route.page === "usage" && !route.id && (
          <Suspense fallback={<p role="status">Loading usage…</p>}>
            <UsageDashboard agents={agents} workflows={workflows} onOpenSession={openUsage} />
          </Suspense>
        )}
        {route.page === "usage" && route.id && (
          <Suspense fallback={<p role="status">Loading usage…</p>}>
            <SessionUsage
              sessionId={route.id}
              liveSession={sessions.find((s) => s.id === route.id)}
              agents={agents}
              workflows={workflows}
              onOpenSessions={() => go("board")}
              onOpenWorkflow={(id) => navigate({ page: "board", id })}
              onOpenSession={(id) => {
                navigate({ page: "board", id: workflowOfSession(id) });
                setSelected({ sessionId: id });
              }}
            />
          </Suspense>
        )}
        {route.page === "review" && (
          <Suspense fallback={<p role="status">Loading approval review…</p>}>
            <ApprovalReview
              sessionId={route.id}
              interactionId={route.interactionId}
              liveSession={sessions.find((s) => s.id === route.id)}
              agents={agents}
              onBack={(workflowId) => navigate({ page: "board", id: workflowId })}
              onViewActivity={(session, agentId) => {
                setChatOpen(false);
                setSessions((prev) => prev.some((s) => s.id === session.id) ? prev : [...prev, session]);
                setSelected({ sessionId: route.id, agentId });
              }}
            />
          </Suspense>
        )}
      </main>

      {selectedSession && !chatOpen && (
        <SessionPanel
          session={selectedSession}
          agentId={selected?.agentId}
          agents={agents}
          config={config}
          lastEvent={lastEvent}
          onAgentFilter={(agentId) => setSelected({ sessionId: selectedSession.id, agentId })}
          onClose={() => setSelected(null)}
          onOpenChat={() => openChat(selectedSession.id)}
          onOpenReview={openReview}
          onReplay={() => openReplay(selectedSession.id)}
        />
      )}
      {chatOpen && (
        <ChatDrawer
          sessions={sorted}
          agents={agents}
          activeId={chatSession}
          lastEvent={lastEvent}
          onSelect={setChatSession}
          onOpenReview={openReview}
          onClose={() => setChatOpen(false)}
        />
      )}
      {newOpen && (
        <NewSession
          repos={repos}
          workflows={workflows}
          agents={agents}
          initialWorkflowId={boardWorkflow}
          onClose={() => setNewOpen(false)}
          onCreated={(s) => {
            setNewOpen(false);
            setSessions((prev) => (prev.some((x) => x.id === s.id) ? prev : [s, ...prev]));
            navigate({ page: "board", id: s.workflowId ?? undefined });
            setSelected({ sessionId: s.id });
          }}
          onConfigureRepos={() => {
            setNewOpen(false);
            go("repos");
          }}
        />
      )}
      {changing && (
        <ChangeWorkflow
          session={changing}
          workflows={workflows}
          agents={agents}
          onClose={() => setChanging(null)}
          onChanged={(s) => {
            setChanging(null);
            setSessions((prev) => prev.map((x) => (x.id === s.id ? s : x)));
          }}
        />
      )}
    </div>
  );
}
