import { useEffect, useMemo, useState } from "react";
import { api } from "../api";
import type { AgentDefinition, UsageHistory, UsageHistoryEntry, Workflow } from "../types";
import { copilotCost, creditsText, formatCredits, formatTokens, PROVIDERS } from "../usage";

type Group = "workflow" | "session" | "model" | "agent";
type Metric = "tokens" | "credits";
const PAGE_SIZE = 25;
const DAY = 86_400_000;
const COLORS = ["--accent", "--running", "--done", "--waiting", "--failed", "--fg-3"];
const OTHER = "";
const number = (value?: number | null) => value?.toLocaleString() ?? "—";

interface Props {
  agents: AgentDefinition[];
  workflows: Workflow[];
  onOpenSession: (id: string) => void;
}

function groupKey(row: UsageHistoryEntry, group: Group) {
  switch (group) {
    case "workflow": return row.workflowId || "default";
    case "session": return row.sessionId;
    case "model": return `${row.usage.provider}/${row.usage.model}`;
    case "agent": return row.usage.agentId;
  }
}

export default function UsageDashboard({ agents, workflows, onOpenSession }: Props) {
  const [days, setDays] = useState(30);
  const [group, setGroup] = useState<Group>("workflow");
  const [metric, setMetric] = useState<Metric>("tokens");
  const [page, setPage] = useState(0);
  const [history, setHistory] = useState<UsageHistory>();
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api.usageHistory(days).then((result) => {
      if (active) setHistory(result);
    }).catch((e: Error) => {
      if (active) setError(e.message);
    });
    return () => { active = false; };
  }, [days]);

  const rows = useMemo(() => [...(history?.entries ?? [])].sort((a, b) =>
    Date.parse(b.usage.startedAt) - Date.parse(a.usage.startedAt)), [history]);
  const agentName = (id: string) => agents.find((a) => a.id === id)?.name ?? id;
  const workflowName = (row: UsageHistoryEntry) =>
    workflows.find((w) => w.id === (row.workflowId || "default"))?.name ?? row.workflowName ?? row.workflowId ?? "Full delivery";
  const groupLabel = (row: UsageHistoryEntry) => {
    switch (group) {
      case "workflow": return workflowName(row);
      case "session": return `${row.sessionTitle} · ${row.sessionId.slice(0, 6)}`;
      case "model": return `${row.usage.model} · ${PROVIDERS[row.usage.provider] ?? row.usage.provider}`;
      case "agent": return agentName(row.usage.agentId);
    }
  };
  const maxPage = Math.max(0, Math.ceil(rows.length / PAGE_SIZE) - 1);

  return (
    <div className="usage-page">
      <div className="page-head"><h1>Usage</h1><p>Recorded model consumption across all sessions</p></div>
      <div className="row usage-controls">
        <label className="field">Date range (UTC)
          <select value={days} onChange={(e) => {
            setDays(Number(e.target.value));
            setHistory(undefined);
            setError("");
            setPage(0);
          }}>
            {[7, 30, 90].map((n) => <option key={n} value={n}>Last {n} days</option>)}
          </select>
        </label>
        <label className="field">Group chart by
          <select value={group} onChange={(e) => setGroup(e.target.value as Group)}>
            <option value="workflow">Workflow</option><option value="session">Session</option>
            <option value="model">Model</option><option value="agent">Agent</option>
          </select>
        </label>
        <label className="field">Metric
          <select value={metric} onChange={(e) => setMetric(e.target.value as Metric)}>
            <option value="tokens">Total tokens</option><option value="credits">Copilot credits</option>
          </select>
        </label>
      </div>
      {error && <p className="error" role="alert">Could not load usage: {error}</p>}
      {!history && !error && <p role="status">Loading usage…</p>}
      {history && !rows.length && <div className="card empty">No usage recorded in this window.</div>}
      {history && rows.length > 0 && (
        <>
          <UsageChart history={history} group={group} metric={metric} label={groupLabel} />
          <section className="card usage-section">
            <h2>Detailed usage</h2>
            <p className="muted">One row per model in an agent attempt, newest first. 1 Copilot credit = $0.01 USD.</p>
            <table className="usage-table usage-history-table">
              <thead><tr>{["Started (UTC)", "Workflow", "Session", "Agent / attempt", "Model / provider", "Input", "Output", "Total", "Copilot credits", "USD cost"].map((head) =>
                <th scope="col" key={head}>{head}</th>)}</tr></thead>
              <tbody>
                {rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map((row) => {
                  const u = row.usage;
                  return (
                    <tr key={JSON.stringify([row.sessionId, u.agentId, u.attempt, u.provider, u.model])}>
                      <td><time dateTime={u.startedAt}>{new Date(u.startedAt).toLocaleString(undefined, { timeZone: "UTC" })}</time></td>
                      <td>{workflowName(row)}</td>
                      <td><button className="linkish" onClick={() => onOpenSession(row.sessionId)}>{row.sessionTitle}</button></td>
                      <td>{agentName(u.agentId)} #{u.attempt}<br /><span className="muted">{u.reason} · {u.outcome}</span></td>
                      <td>{u.model}<br /><span className="muted">{PROVIDERS[u.provider] ?? u.provider}</span></td>
                      <td>{number(u.inputTokens)}</td><td>{number(u.outputTokens)}</td><td>{number(u.totalTokens)}</td>
                      <td>{creditsText(u) ?? "—"}</td><td>{copilotCost(u) ?? "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {maxPage > 0 && (
              <div className="row">
                <button className="btn small" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
                <span role="status">{page * PAGE_SIZE + 1}–{Math.min(rows.length, (page + 1) * PAGE_SIZE)} of {rows.length}</span>
                <button className="btn small" disabled={page === maxPage} onClick={() => setPage(page + 1)}>Next</button>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function UsageChart({ history, group, metric, label }: {
  history: UsageHistory; group: Group; metric: Metric; label: (row: UsageHistoryEntry) => string;
}) {
  const series = new Map<string, { label: string; total: number }>();
  const daily = new Map<string, Map<string, number>>();
  const value = (entry: UsageHistoryEntry) => metric === "tokens" ? entry.usage.totalTokens
    : entry.usage.creditsStatus === "complete" || entry.usage.creditsStatus === "partial" ? entry.usage.nanoAiu : null;
  for (const row of history.entries) {
    const amount = value(row);
    if (amount == null) continue;
    const key = groupKey(row, group);
    const day = new Date(row.usage.startedAt).toISOString().slice(0, 10);
    const bucket = daily.get(day) ?? new Map<string, number>();
    bucket.set(key, (bucket.get(key) ?? 0) + amount);
    daily.set(day, bucket);
    series.set(key, { label: label(row), total: (series.get(key)?.total ?? 0) + amount });
  }
  const groups = [...series].sort((a, b) => b[1].total - a[1].total || a[0].localeCompare(b[0]));
  const shown = groups.slice(0, groups.length > COLORS.length ? COLORS.length - 1 : COLORS.length);
  const other = groups.slice(shown.length);
  const keys = shown.map(([key, info]) => ({ key, label: info.label }));
  if (other.length) keys.push({ key: OTHER, label: `Other (${other.length})` });
  const days = [];
  for (let d = Date.parse(history.from); d < Date.parse(history.until); d += DAY) {
    const date = new Date(d).toISOString().slice(0, 10);
    const bucket = daily.get(date);
    const amounts = keys.map(({ key }) => {
      if (key !== OTHER) return bucket?.get(key);
      let total: number | undefined;
      for (const [id] of other) {
        const n = bucket?.get(id);
        if (n != null) total = (total ?? 0) + n;
      }
      return total;
    });
    days.push({ date, amounts, total: amounts.reduce<number>((sum, n) => sum + (n ?? 0), 0), reported: !!bucket });
  }
  const peak = Math.max(0, ...days.map(({ total }) => total));
  const format = (n: number) => metric === "tokens" ? `${formatTokens(n)} tokens` : `${formatCredits(n)} credits`;
  const title = metric === "tokens" ? "Daily token usage" : "Daily Copilot credits";
  return (
    <section className="card usage-section">
      <h2>{title}</h2>
      <p className="muted">{metric === "credits"
        ? "Only reported Copilot credits are charted. Totals can be lower bounds when some calls do not report charges."
        : "Days are grouped by UTC run start. Only reported token totals are charted."}</p>
      {series.size === 0 ? <p>No {metric} reported in this window.</p> : (
        <>
          <div className="usage-chart-axis">Peak daily usage: {format(peak)}</div>
          <div className="usage-chart" role="img" aria-label={`${title} by ${group}, ${history.from} through ${days.at(-1)?.date} UTC. Daily values are also described below.`}>
            {days.map(({ date, amounts, total, reported }) => (
              <div className="usage-chart-day" key={date} title={`${date}: ${reported ? format(total) : "No recorded value"}`}>
                {amounts.map((n, i) => n != null && n > 0 && (
                  <div key={keys[i].key} title={`${date} · ${keys[i].label}: ${format(n)}`}
                    style={{ height: `${n / peak * 100}%`, background: `var(${COLORS[i]})` }} />
                ))}
              </div>
            ))}
          </div>
          <div className="row usage-chart-axis"><span>{history.from}</span><span>{days.at(-1)?.date} UTC</span></div>
          <ul className="usage-chart-key">{keys.map(({ key, label: name }, i) => (
            <li key={key}><span aria-hidden style={{ background: `var(${COLORS[i]})` }} />{name}</li>
          ))}</ul>
          <details>
            <summary>Daily chart values</summary>
            <table className="usage-table">
              <thead><tr><th scope="col">Day (UTC)</th>{keys.map((k) => <th scope="col" key={k.key}>{k.label}</th>)}<th scope="col">Total</th></tr></thead>
              <tbody>{days.filter((d) => d.reported).map((d) => (
                <tr key={d.date}><th scope="row">{d.date}</th>{d.amounts.map((n, i) => <td key={keys[i].key}>{n == null ? "—" : format(n)}</td>)}<td>{format(d.total)}</td></tr>
              ))}</tbody>
            </table>
          </details>
        </>
      )}
    </section>
  );
}
