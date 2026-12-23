import { useEffect, useState } from "react";
import { api } from "../api";
import type { AgentDefinition, FactorySession, SessionUsageReport, UsageGroup, UsageTotals, Workflow } from "../types";
import { copilotCost, creditsText, formatCredits, formatTokens, PROVIDERS } from "../usage";

interface Props {
  sessionId: string;
  liveSession?: FactorySession;
  agents: AgentDefinition[];
  workflows: Workflow[];
  onOpenSessions: () => void;
  onOpenWorkflow: (workflowId: string) => void;
  onOpenSession: (sessionId: string) => void;
}

const REASONS: Record<string, string> = {
  run: "First run", retry: "Retry after failure", answer: "After your answer", revision: "Revision you requested",
  rework: "Rework (routed back)", consult: "Coordinator consult",
};

const tokens = (n: number | null | undefined) => (n == null ? <span className="muted">—</span> : n.toLocaleString());

function Credits({ t }: { t: Pick<UsageTotals, "nanoAiu" | "creditsStatus"> }) {
  if (t.creditsStatus === "notApplicable") return <span className="muted" title="Not billed in Copilot credits">n/a</span>;
  if (t.nanoAiu == null || t.creditsStatus === "unavailable")
    return <span className="credits-unavailable" title="Copilot did not report a credit charge">Unavailable</span>;
  return (
    <span title={t.creditsStatus === "partial" ? "Some model calls did not report credits; this is a lower bound" : undefined}>
      {t.creditsStatus === "partial" && "≥ "}{formatCredits(t.nanoAiu, t.creditsStatus === "partial")}
    </span>
  );
}

export default function SessionUsage({ sessionId, liveSession, agents, workflows, onOpenSessions, onOpenWorkflow, onOpenSession }: Props) {
  const [report, setReport] = useState<SessionUsageReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const version = liveSession?.usageTotals ? `${liveSession.usageTotals.attempts}/${liveSession.usageTotals.calls}` : "";

  const [loadedFor, setLoadedFor] = useState(sessionId);
  if (loadedFor !== sessionId) {
    setLoadedFor(sessionId);
    setReport(null);
    setError(null);
  }

  useEffect(() => {
    let cancelled = false;
    api.usage(sessionId).then((r) => { if (!cancelled) { setReport(r); setError(null); } }).catch((e) => !cancelled && setError(String((e as Error).message ?? e)));
    return () => {
      cancelled = true;
    };
  }, [sessionId, version]);

  const agentName = (id: string) => agents.find((a) => a.id === id)?.name ?? id;
  const workflowId = liveSession?.workflowId || report?.workflowId || "default";
  const workflowName = workflows.find((w) => w.id === workflowId)?.name ?? liveSession?.workflowName ?? report?.workflowName ?? "Workflow";
  const title = report?.title ?? liveSession?.title ?? sessionId;

  return (
    <div className="usage-page">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <ol>
          <li><button className="linkish" onClick={onOpenSessions}>Sessions</button></li>
          {(liveSession || report) && <li><button className="linkish" onClick={() => onOpenWorkflow(workflowId)}>{workflowName}</button></li>}
          <li><button className="linkish" onClick={() => onOpenSession(sessionId)}>{title}</button></li>
          <li aria-current="page">Usage</li>
        </ol>
      </nav>
      <div className="page-head">
        <h1>Session usage</h1>
        <p>{title}</p>
      </div>
      {error && <div className="error" role="alert">{error}</div>}
      {!report && !error && <p role="status">Loading usage…</p>}
      {report && report.attempts.length === 0 && (
        <div className="card empty"><p>No model usage recorded yet. Usage appears after the first agent run.</p></div>
      )}
      {report && report.attempts.length > 0 && (
        <>
          <Totals t={report.totals} />
          {report.totals.creditsStatus === "partial" && (
            <div className="notice">Some Copilot model calls did not report a credit charge, so the credit total is a lower bound.</div>
          )}
          {report.totals.creditsStatus === "unavailable" && (
            <div className="notice">Copilot did not report credit charges for this session. Credits are shown as unavailable, not zero.</div>
          )}
          <div className="usage-breakdowns">
            <Breakdown title="By agent" groups={report.byAgent} label={agentName} />
            <Breakdown title="By model" groups={report.byModel} label={(k) => k} />
            <Breakdown title="By provider" groups={report.byProvider} label={(k) => PROVIDERS[k] ?? k} />
          </div>
          <section className="card usage-section">
            <h2>Agent runs</h2>
            <p className="muted">Every run of an agent, including retries, answers, revisions and rework. Expand a run to see each model it used.</p>
            <div className="usage-attempts">
              {report.attempts.map((a) => (
                <details key={`${a.agentId}-${a.attempt}`} className="usage-attempt">
                  <summary>
                    <span className="ua-name"><strong>{agentName(a.agentId)}</strong> <span className="muted mono">#{a.attempt}</span></span>
                    <span className={`pill ${a.reason === "run" ? "muted" : ""}`}>{REASONS[a.reason] ?? a.reason}</span>
                    <span className={`ua-outcome o-${a.outcome}`}>{a.outcome}</span>
                    <span className="spacer" />
                    <span className="mono">{formatTokens(a.totals.totalTokens)} tokens</span>
                    {creditsText(a.totals) && <span className="mono">{creditsText(a.totals)}</span>}
                    <span className="muted mono">{new Date(a.startedAt).toLocaleString()}{a.durationMs != null && ` · ${Math.round(a.durationMs / 1000)}s`}</span>
                  </summary>
                  <table className="usage-table">
                    <thead>
                      <tr>
                        <th scope="col">Model</th><th scope="col">Provider</th><th scope="col">Effort</th><th scope="col">Calls</th>
                        <th scope="col">Input</th><th scope="col">Cached input</th><th scope="col">Output</th><th scope="col">Reasoning</th>
                        <th scope="col">Total</th><th scope="col">Copilot credits</th>
                      </tr>
                    </thead>
                    <tbody>
                      {a.models.map((m) => (
                        <tr key={`${m.provider}-${m.model}`}>
                          <td className="mono">{m.model}</td>
                          <td>{PROVIDERS[m.provider] ?? m.provider}</td>
                          <td>{m.reasoningEffort ?? <span className="muted">default</span>}</td>
                          <td>{m.provider === "copilot" ? m.calls : <span className="muted" title="Foundry reports one total per run">—</span>}</td>
                          <td>{tokens(m.inputTokens)}</td>
                          <td>{tokens(m.cacheReadTokens)}</td>
                          <td>{tokens(m.outputTokens)}</td>
                          <td>{tokens(m.reasoningTokens)}</td>
                          <td>{tokens(m.totalTokens)}</td>
                          <td><Credits t={m} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </details>
              ))}
            </div>
          </section>
          <p className="muted usage-foot">
            Counts are exactly what each provider reported; "—" means not reported. 1 Copilot credit = 1,000,000,000 nano-AIU.
            Input tokens include cached input.
          </p>
        </>
      )}
    </div>
  );
}

function Totals({ t }: { t: UsageTotals }) {
  const credits = t.creditsStatus === "notApplicable" ? "Not used" : t.nanoAiu == null || t.creditsStatus === "unavailable" ? "Unavailable"
    : `${t.creditsStatus === "partial" ? "≥ " : ""}${formatCredits(t.nanoAiu, t.creditsStatus === "partial")}`;
  const cards: [string, string, string?][] = [
    ["Total tokens", t.totalTokens == null ? "Not reported" : t.totalTokens.toLocaleString()],
    ["Copilot credits", credits, copilotCost(t) ?? (t.creditsStatus === "notApplicable" ? "No GitHub Copilot agents ran" : "USD cost unavailable")],
    ["Input tokens", t.inputTokens == null ? "—" : t.inputTokens.toLocaleString(), t.cacheReadTokens != null ? `${t.cacheReadTokens.toLocaleString()} cached` : undefined],
    ["Output tokens", t.outputTokens == null ? "—" : t.outputTokens.toLocaleString(), t.reasoningTokens != null ? `${t.reasoningTokens.toLocaleString()} reasoning` : undefined],
    ["Agent runs", String(t.attempts)],
  ];
  return (
    <div className="usage-totals">
      {cards.map(([label, value, sub], i) => (
        <div key={label} className={`card usage-total ${i < 2 ? "primary" : ""}`}>
          <span className="muted">{label}</span>
          <strong>{value}</strong>
          {sub && <span className="muted small">{sub}</span>}
        </div>
      ))}
    </div>
  );
}

function Breakdown({ title, groups, label }: { title: string; groups: UsageGroup[]; label: (key: string) => string }) {
  return (
    <section className="card usage-section">
      <h2>{title}</h2>
      <table className="usage-table">
        <thead>
          <tr><th scope="col">{title.replace("By ", "")}</th><th scope="col">Runs</th><th scope="col">Input</th><th scope="col">Output</th><th scope="col">Total</th><th scope="col">Credits</th></tr>
        </thead>
        <tbody>
          {groups.map((g) => (
            <tr key={g.key}>
              <td>{label(g.key)}</td>
              <td>{g.totals.attempts}</td>
              <td>{tokens(g.totals.inputTokens)}</td>
              <td>{tokens(g.totals.outputTokens)}</td>
              <td>{tokens(g.totals.totalTokens)}</td>
              <td><Credits t={g.totals} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
