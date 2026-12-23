import { useEffect, useMemo, useState } from "react";
import { api } from "../api";
import type {
  AgentDefinition, AgentPreview, AgentRole, FactoryConfig, GateKind, ModelProvider, PipelineStep, ReasoningEffort, Workflow, WorkflowCheck, WorkflowIssue,
} from "../types";

const REASONING_EFFORTS: [ReasoningEffort, string][] = [
  ["none", "None"], ["low", "Low"], ["medium", "Medium"], ["high", "High"], ["xhigh", "Extra high"], ["max", "Max"],
];

interface Props {
  agents: AgentDefinition[];
  workflows: Workflow[];
  config: FactoryConfig;
  onChanged: () => Promise<unknown>;
  onAgentSaved: (agent: AgentDefinition) => void;
  onWorkflowSaved: (workflow: Workflow) => void;
  onDefaultChanged: (workflows: Workflow[]) => void;
}

const blank = (model: string): AgentDefinition => ({
  id: "", name: "", description: "", prompt: "", provider: "foundry", model, temperature: null, maxOutputTokens: null,
  tools: ["factory:ask_user", "factory:report_blocked", "factory:save_artifact"], enabled: true, source: "user", updatedAt: "",
});

const blankWorkflow = (): Workflow => ({ id: "", name: "", description: "", isDefault: false, steps: [], updatedAt: "" });

const isCoordinator = (a: AgentDefinition) => a.tools.includes("factory:route_to") || a.tools.includes("factory:*");

/** Plain-language switches for the tools that give an agent a factory role. */
const CAPABILITIES: { tool: string; title: string; hint: string }[] = [
  { tool: "factory:report_verification", title: "Verify work",
    hint: "Records pass, fail, or blocked for the current implementation. Deployment needs a pass; failures go back to the Developer automatically." },
  { tool: "factory:report_delivery_decision", title: "Decide ship or hold",
    hint: "Records a delivery decision after verification, at the Deployment gate. Doesn't open a PR or replace your approval." },
  { tool: "github:create_pull_request", title: "Open the delivery PR",
    hint: "Makes this the Deployment agent: it opens the PR only after the deployment gate is met. Doesn't merge it or deploy to Azure." },
  { tool: "factory:route_to", title: "Coordinate (route work)",
    hint: "Consulted when an agent is blocked or the fix loop is stuck; routes work back or asks you. It can never accept findings or record a pass. One per workflow." },
];

const hasTool = (tools: string[], tool: string) => tools.includes(tool) || tools.includes(`${tool.split(":")[0]}:*`);

/** Fetches derived data for <paramref name="input"/>, debounced, keeping the last result while a new one loads. */
function useLive<T>(input: unknown, load: () => Promise<T>, delay = 350): T | undefined {
  const key = JSON.stringify(input);
  const [value, setValue] = useState<T>();
  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(() => { load().then((v) => { if (!cancelled) setValue(v); }, () => undefined); }, delay);
    return () => { cancelled = true; clearTimeout(t); };
  }, [key]);
  return value;
}

function RoleBadges({ roles, skipBrowser }: { roles?: AgentRole[]; skipBrowser?: boolean }) {
  const shown = (roles ?? []).filter((r) => !skipBrowser || r.role !== "browser");
  if (shown.length === 0) return null;
  return (
    <span className="badges">
      {shown.map((r) => <span key={r.role} className={`role-badge role-${r.role}`} title={r.reason}>{r.label}</span>)}
    </span>
  );
}

function IssueList({ issues, prefix }: { issues: WorkflowIssue[]; prefix?: string }) {
  if (issues.length === 0) return null;
  return (
    <ul className="issues">
      {issues.map((i) => <li key={`${i.code}/${i.agentId ?? ""}`} className={i.severity}>{prefix}{i.message}</li>)}
    </ul>
  );
}

type View = { kind: "workflow"; id: string } | { kind: "new-workflow"; from?: Workflow } | { kind: "agent"; id: string } | { kind: "new-agent" };

function useDrafts<T extends object>() {
  const [drafts, setDrafts] = useState<Partial<Record<string, T>>>({});
  return (key: string) => ({
    draft: drafts[key],
    onDraftChange: (value: T | undefined) => setDrafts((prev) => ({ ...prev, [key]: value })),
  });
}

interface EditorDraft<T> {
  initial: T;
  draft?: T;
  onDraftChange: (draft: T | undefined) => void;
  busy: boolean;
  setBusy: (busy: boolean) => void;
}

export default function Agents({ agents, workflows, config, onChanged, onAgentSaved, onWorkflowSaved, onDefaultChanged }: Props) {
  const [view, setView] = useState<View>({ kind: "workflow", id: workflows.find((w) => w.isDefault)?.id ?? workflows[0]?.id ?? "" });
  const [busy, setBusy] = useState(false);
  const agentDraft = useDrafts<AgentDefinition>();
  const workflowDraft = useDrafts<Workflow>();
  const shownWorkflow = view.kind === "workflow" ? workflows.find((w) => w.id === view.id) ?? workflows.find((w) => w.isDefault) ?? workflows[0] : undefined;
  const shownAgent = view.kind === "agent" ? agents.find((a) => a.id === view.id) : undefined;
  const editor = { busy, setBusy };
  const current = (v: View) => v.kind === view.kind && ("id" in v ? v.id === ("id" in view ? view.id : undefined) : true);
  const roles = useLive(agents, api.agentRoles, 0);

  return (
    <>
      <div className="page-head">
        <h1>Agents</h1>
        <p>Agents are shared definitions. Workflows decide which agents run, in what order, and where you approve.</p>
      </div>
      <div className="split">
        <nav className="card card-body list" aria-label="Workflows and agents">
          <h3 style={{ padding: "4px 10px" }}>Workflows</h3>
          {workflows.map((w) => (
            <button key={w.id} disabled={busy} aria-current={view.kind === "workflow" && shownWorkflow?.id === w.id}
              onClick={() => setView({ kind: "workflow", id: w.id })}>
              {w.name}
              {w.isDefault && <span className="pill">Default</span>}
              <span className="id">{w.steps.length}</span>
            </button>
          ))}
          <button disabled={busy} onClick={() => setView({ kind: "new-workflow" })} aria-current={current({ kind: "new-workflow" })}>+ New workflow</button>
          <h3 style={{ padding: "12px 10px 4px" }}>Agent definitions</h3>
          {agents.map((a) => (
            <button key={a.id} className="agent-item" disabled={busy} aria-current={current({ kind: "agent", id: a.id })} onClick={() => setView({ kind: "agent", id: a.id })}>
              <span className={`dot ${a.enabled ? "s-Done" : "s-Idle"}`} />
              <span className="agent-text">
                <span className="agent-name">{a.name}<RoleBadges roles={roles?.[a.id]} skipBrowser /></span>
                <span className="agent-meta">{a.provider === "copilot" ? `copilot · ${a.model || "fusion"}${a.reasoningEffort ? ` · ${a.reasoningEffort} effort` : ""}` : a.model}</span>
              </span>
            </button>
          ))}
          <button disabled={busy} onClick={() => setView({ kind: "new-agent" })} aria-current={current({ kind: "new-agent" })}>+ New agent</button>
        </nav>
        {view.kind === "new-agent" ? (
          <AgentEditor key="new-agent" {...editor} {...agentDraft("new")} initial={blank(config.models[0] ?? "")} isNew config={config}
            onSaved={(a) => { onAgentSaved(a); setView({ kind: "agent", id: a.id }); }} />
        ) : view.kind === "new-workflow" ? (
          <WorkflowEditor key={`new/${view.from?.id ?? ""}`} {...editor} {...workflowDraft(`new/${view.from?.id ?? ""}`)} agents={agents} roles={roles} isNew
            initial={view.from ? { ...view.from, id: "", name: `${view.from.name} copy`, isDefault: false } : blankWorkflow()}
            onSaved={(w) => { onWorkflowSaved(w); setView({ kind: "workflow", id: w.id }); }} />
        ) : view.kind === "workflow" ? (
          shownWorkflow ? (
            <WorkflowEditor key={`workflow/${shownWorkflow.id}`} {...editor} {...workflowDraft(`saved/${shownWorkflow.id}`)} agents={agents} roles={roles} initial={shownWorkflow}
              onSaved={onWorkflowSaved} onDefaultChanged={onDefaultChanged}
              onDuplicate={() => setView({ kind: "new-workflow", from: shownWorkflow })}
              onDeleted={async () => { await onChanged(); setView({ kind: "workflow", id: "" }); }} />
          ) : (
            <section className="card card-body empty"><p>No workflows yet.</p>
              <button className="btn primary" onClick={() => setView({ kind: "new-workflow" })}>New workflow</button></section>
          )
        ) : shownAgent ? (
          <AgentEditor key={`agent/${shownAgent.id}`} {...editor} {...agentDraft(`saved/${shownAgent.id}`)} initial={shownAgent} config={config}
            onSaved={onAgentSaved} onDeleted={async () => { await onChanged(); setView({ kind: "workflow", id: "" }); }} />
        ) : null}
      </div>
    </>
  );
}

function AgentEditor({ initial, draft, onDraftChange, busy, setBusy, isNew, config, onSaved, onDeleted }: EditorDraft<AgentDefinition> & {
  isNew?: boolean; config: FactoryConfig;
  onSaved: (a: AgentDefinition) => void; onDeleted?: () => Promise<unknown>;
}) {
  const a = draft ?? initial;
  const setA = (edit: (agent: AgentDefinition) => AgentDefinition) => onDraftChange(edit(a));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const dirty = JSON.stringify(a) !== JSON.stringify(initial);
  const set = <K extends keyof AgentDefinition>(k: K, v: AgentDefinition[K]) => setA((x) => ({ ...x, [k]: v }));

  const preview = useLive<AgentPreview>(a, () => api.previewAgent(a));
  const builtIn = useMemo(() => preview?.builtInTools ?? [], [preview]);
  const allTools = useMemo(() => Array.from(new Set([...config.tools, ...a.tools, ...builtIn])).sort(), [config.tools, a.tools, builtIn]);
  const groups = useMemo(() => {
    const g = new Map<string, string[]>();
    for (const t of allTools) {
      const k = t.split(":")[0];
      g.set(k, [...(g.get(k) ?? []), t]);
    }
    return g;
  }, [allTools]);

  const toggleTool = (t: string) => set("tools", a.tools.includes(t) ? a.tools.filter((x) => x !== t) : [...a.tools, t]);
  const browser = [...a.tools, ...builtIn].some((t) => t.startsWith("playwright:"));
  const breaks = (preview?.workflows ?? []).filter((w) => w.added.some((i) => i.severity === "error"));

  const locked = preview?.locked ?? null;

  const save = async () => {
    if (breaks.length > 0 && !confirm(
      `Saving ${a.name || a.id} leaves ${breaks.map((w) => w.name).join(", ")} unable to finish a run. New requests for ${breaks.length > 1 ? "those workflows" : "that workflow"} are blocked until you fix it. Save anyway?`)) return;
    setBusy(true);
    setMsg(null);
    try {
      const saved = isNew ? await api.createAgent(a) : await api.updateAgent(a);
      onSaved(saved);
      onDraftChange(undefined);
      setMsg({ ok: true, text: "Saved." });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!confirm(`Delete agent ${a.name}? It is also removed from every workflow.`)) return;
    setBusy(true);
    try {
      await api.deleteAgent(a.id);
      onDraftChange(undefined);
      await onDeleted?.();
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card card-body stack" aria-label={`Edit ${a.name || "new agent"}`}>
      <fieldset className="editor-fields stack" disabled={busy}>
      <div className="row">
        <h2>{isNew ? "New agent" : a.name}</h2>
        {!isNew && <span className="mono muted">{a.id} · {a.source}</span>}
        <div className="spacer" />
        <label className="check"><input type="checkbox" checked={a.enabled} onChange={(e) => set("enabled", e.target.checked)} /> Enabled</label>
      </div>
      {locked && <div className="notice" role="status">🔒 {locked}</div>}
      <section aria-label="What the factory recognizes" className="stack" style={{ gap: 6 }}>
        <h3>What the factory recognizes</h3>
        {preview && preview.roles.length > 0 ? (
          <ul className="roles">
            {preview.roles.map((r) => (
              <li key={r.role}><span className={`role-badge role-${r.role}`}>{r.label}</span><span className="muted">{r.reason}</span></li>
            ))}
          </ul>
        ) : (
          <p className="muted" style={{ margin: 0 }}>
            {preview ? "No special role. The factory runs this agent as a normal step and only adds the standard runtime instructions." : "Checking…"}
          </p>
        )}
      </section>
      <div className="grid-2">
        <label className="field">Id
          <input value={a.id} disabled={!isNew} onChange={(e) => set("id", e.target.value.toLowerCase())} placeholder="kebab-case" pattern="[a-z0-9]+(-[a-z0-9]+)*" />
        </label>
        <label className="field">Name
          <input value={a.name} onChange={(e) => set("name", e.target.value)} />
        </label>
      </div>
      <label className="field">Description
        <input value={a.description} onChange={(e) => set("description", e.target.value)} />
      </label>
      <div className="grid-3">
        <label className="field">Model provider
          <select value={a.provider ?? "foundry"}
            onChange={(e) => setA((x) => ({ ...x, provider: e.target.value as ModelProvider, model: e.target.value === "copilot" ? "fusion" : "", reasoningEffort: null }))}>
            <option value="foundry">Microsoft Foundry (factory's Azure subscription)</option>
            <option value="copilot" disabled={!config.copilotEnabled && a.provider !== "copilot"}>
              GitHub Copilot (requester's GitHub account){config.copilotEnabled ? "" : " — not configured"}
            </option>
          </select>
        </label>
        {a.provider === "copilot" ? (
          <label className="field">Model (Copilot model id)
            <input list="copilot-models" value={a.model} placeholder="fusion" pattern="[A-Za-z0-9_.:/\-]{1,100}"
              onChange={(e) => set("model", e.target.value.trim())} />
            <datalist id="copilot-models">
              <option value="fusion">Copilot Fusion (default)</option>
              <option value="auto">Auto</option>
            </datalist>
          </label>
        ) : (
          <label className="field">Model (Foundry deployment)
            <select value={a.model} onChange={(e) => set("model", e.target.value)}>
              <option value="">Default ({config.models[0] ?? "none"})</option>
              {config.models.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </label>
        )}
        {a.provider === "copilot" && (
          <label className="field">Reasoning effort
            <select value={a.reasoningEffort ?? ""} onChange={(e) => set("reasoningEffort", (e.target.value || null) as ReasoningEffort | null)}>
              <option value="">Model default</option>
              {REASONING_EFFORTS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
            </select>
            <span className="muted small">Higher effort thinks longer and uses more tokens and credits. Models support different levels.</span>
          </label>
        )}
      </div>
      {a.provider === "copilot" && (
        <div className="notice">
          Runs on the GitHub Copilot SDK with the GitHub account of whoever presses Play on the session, billed to their Copilot plan.
          Play requires that person to have connected GitHub. Temperature and max output tokens are ignored.
        </div>
      )}
      <div className="grid-2">
        <label className="field">Temperature
          <input type="number" min={0} max={2} step={0.1} value={a.temperature ?? ""} placeholder="model default" disabled={a.provider === "copilot"}
            onChange={(e) => set("temperature", e.target.value === "" ? null : Number(e.target.value))} />
        </label>
        <label className="field">Max output tokens
          <input type="number" min={1} max={128000} step={256} value={a.maxOutputTokens ?? ""} placeholder="model default" disabled={a.provider === "copilot"}
            onChange={(e) => set("maxOutputTokens", e.target.value === "" ? null : Number(e.target.value))} />
        </label>
      </div>
      <section aria-label="Factory capabilities" className="stack" style={{ gap: 6 }}>
        <h3>Factory capabilities</h3>
        <div className="capabilities">
          {CAPABILITIES.map((c) => {
            const always = builtIn.includes(c.tool);
            const wildcard = !a.tools.includes(c.tool) && hasTool(a.tools, c.tool);
            const on = always || hasTool(a.tools, c.tool);
            const inputId = `cap-${c.tool.replace(/\W/g, "-")}`;
            return (
              <div key={c.tool} className="capability">
                <input id={inputId} type="checkbox" checked={on} disabled={always || wildcard} onChange={() => toggleTool(c.tool)}
                  aria-describedby={`${inputId}-hint`} />
                <label htmlFor={inputId}><strong>{c.title}</strong> <span className="mono muted">{c.tool}</span></label>
                <span id={`${inputId}-hint`} className="hint">
                  {c.hint}
                  {always && <> Always on for the <code>{a.id}</code> agent.</>}
                  {wildcard && <> Granted by <code>{c.tool.split(":")[0]}:*</code> under Advanced tools.</>}
                </span>
                {on && c.tool === "factory:report_verification" && !browser && (
                  <span className="warn" role="note">
                    Browser tools are off, so this verifier can't open the prototype.{" "}
                    <button className="btn small" type="button" onClick={() => set("tools", [...a.tools, "playwright:*"])}>Enable playwright:*</button>
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>
      <details className="section">
        <summary>Advanced tools ({new Set([...a.tools, ...builtIn]).size} enabled{builtIn.length > 0 ? `, ${builtIn.length} always on for ${a.id}` : ""})</summary>
        <div className="tools">
          {[...groups.entries()].map(([g, ts]) => (
            <div key={g} style={{ display: "contents" }}>
              {ts.map((t) => (
                <label key={t} className="check" title={builtIn.includes(t) ? `Always granted to the ${a.id} agent` : undefined}>
                  <input type="checkbox" checked={a.tools.includes(t) || builtIn.includes(t)} disabled={builtIn.includes(t)} onChange={() => toggleTool(t)} />
                  {t}{builtIn.includes(t) && " (always on)"}
                </label>
              ))}
            </div>
          ))}
        </div>
      </details>
      <label className="field">Your instructions (markdown)
        <textarea rows={22} value={a.prompt} onChange={(e) => set("prompt", e.target.value)} spellCheck={false} />
      </label>
      <details className="section" open>
        <summary>Instructions added by the factory (read-only)</summary>
        <p className="muted" style={{ margin: "0 0 6px" }}>
          Appended after your instructions on every run, based on the capabilities above. Values in &lt;angle brackets&gt; are filled in per session.
          You don't need to repeat these rules in your own instructions.
        </p>
        <pre className="factory-prompt" aria-label="Instructions added by the factory">{preview?.instructions ?? "Loading…"}</pre>
      </details>
      <section aria-label="Used in workflows" className="stack" style={{ gap: 6 }}>
        <h3>Used in workflows</h3>
        {!preview ? <p className="muted" style={{ margin: 0 }}>Checking…</p> : preview.workflows.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>Not a step in any workflow, and saving changes no workflow.</p>
        ) : (
          <div className="agent-usage">
            {preview.workflows.map((w) => (
              <div key={w.workflowId}>
                <span><strong>{w.name}</strong> <span className="muted">· {w.step ? `step ${w.step}` : "not a step (affected via the factory-wide delivery reviewer)"}</span></span>
                <IssueList issues={w.added} prefix={dirty ? "If you save: " : ""} />
                <IssueList issues={w.resolved.map((i) => ({ ...i, severity: "info" }))} prefix="Fixes: " />
              </div>
            ))}
          </div>
        )}
      </section>
      {msg && <div className={msg.ok ? "notice" : "error"} role="status">{msg.text}</div>}
      {dirty && breaks.length > 0 && (
        <div className="error" role="alert">
          Saving would leave {breaks.map((w) => w.name).join(", ")} unable to finish a run. See Used in workflows above.
        </div>
      )}
      <div className="row">
        {!isNew && <button className="btn danger" disabled={busy || !!locked} onClick={remove}>Delete</button>}
        <div className="spacer" />
        {dirty && !isNew && <button className="btn" disabled={busy} onClick={() => onDraftChange(undefined)}>Discard</button>}
        <button className="btn primary" disabled={busy || !!locked || (!dirty && !isNew)} onClick={save}>{isNew ? "Create agent" : "Save"}</button>
      </div>
      </fieldset>
    </section>
  );
}

const GATES: { value: GateKind; label: string }[] = [
  { value: "None", label: "No gate" },
  { value: "ApproveBefore", label: "Approve before run" },
  { value: "ApproveAfter", label: "Approve after run" },
];

function WorkflowEditor({ agents, roles, initial, draft, onDraftChange, busy, setBusy, isNew, onSaved, onDefaultChanged, onDuplicate, onDeleted }: EditorDraft<Workflow> & {
  agents: AgentDefinition[]; roles?: Record<string, AgentRole[]>; isNew?: boolean;
  onSaved: (w: Workflow) => void; onDefaultChanged?: (workflows: Workflow[]) => void;
  onDuplicate?: () => void; onDeleted?: () => Promise<unknown>;
}) {
  const w = draft ?? initial;
  const [drag, setDrag] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const { steps } = w;
  const setSteps = (next: PipelineStep[]) => onDraftChange({ ...w, steps: next });
  const dirty = JSON.stringify(w) !== JSON.stringify(initial);
  const name = (id: string) => agents.find((a) => a.id === id)?.name ?? id;
  const unused = agents.filter((a) => !steps.some((s) => s.agentId === a.id));
  const coordinators = steps.map((s) => agents.find((a) => a.id === s.agentId)).filter((a): a is AgentDefinition => !!a && isCoordinator(a));
  const check = useLive<WorkflowCheck>({ steps, agents }, () => api.checkWorkflow({ ...w, name: w.name || "This workflow" }));
  const blocked = coordinators.length > 1 || (check?.issues ?? []).some((i) => i.severity === "error");

  const move = (from: number, to: number) => {
    if (to < 0 || to >= steps.length || from === to) return;
    const next = steps.slice();
    const [x] = next.splice(from, 1);
    next.splice(to, 0, x);
    setSteps(next);
  };

  const run = async (action: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    setMsg(null);
    try {
      await action();
      if (ok) setMsg({ ok: true, text: ok });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const save = () => run(async () => {
    const saved = isNew ? await api.createWorkflow(w) : await api.updateWorkflow(w);
    onSaved(saved);
    onDraftChange(undefined);
  }, isNew ? undefined : "Workflow saved. New sessions use it; sessions already on the board keep their snapshot.");

  const makeDefault = () => run(async () => { onDefaultChanged?.(await api.setDefaultWorkflow(w.id)); },
    `${w.name} is now the default. New requests and GitHub issues start with it.`);

  const remove = () => {
    if (!confirm(`Delete workflow ${w.name}? Sessions that already use it keep their own copy.`)) return;
    void run(async () => { await api.deleteWorkflow(w.id); onDraftChange(undefined); await onDeleted?.(); });
  };

  return (
    <section className="card card-body stack" aria-label={isNew ? "New workflow" : `Workflow ${initial.name}`}>
      <fieldset className="editor-fields stack" disabled={busy}>
      <div className="row">
        <h2>{isNew ? "New workflow" : initial.name}</h2>
        {initial.isDefault && <span className="pill">Default</span>}
        <div className="spacer" />
        {!isNew && !initial.isDefault && <button className="btn" disabled={busy || dirty} onClick={makeDefault}
          title={dirty ? "Save your changes first" : undefined}>Set as default</button>}
        {!isNew && <button className="btn" disabled={busy} onClick={onDuplicate}>Duplicate</button>}
      </div>
      <div className="grid-2">
        <label className="field">Name
          <input required maxLength={80} value={w.name} onChange={(e) => onDraftChange({ ...w, name: e.target.value })} placeholder="e.g. Quick prototype" />
        </label>
        <label className="field">When to use it
          <input maxLength={500} value={w.description} onChange={(e) => onDraftChange({ ...w, description: e.target.value })}
            placeholder="Outcome people pick this workflow for" />
        </label>
      </div>
      <div className="row">
        <h3>Steps</h3>
        <span className="muted">Agents run top to bottom. Drag or use the arrows to reorder.</span>
      </div>
      {steps.length === 0 && <p className="muted" style={{ margin: 0 }}>Add at least one agent.</p>}
      <ol className="pipeline" style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {steps.map((s, i) => {
          const agent = agents.find((a) => a.id === s.agentId);
          return (
            <li key={s.agentId} className={`pstep ${drag === i ? "dragging" : ""}`} draggable={!busy}
              onDragStart={() => setDrag(i)} onDragEnd={() => setDrag(null)}
              onDragOver={(e) => e.preventDefault()} onDrop={() => { if (!busy && drag !== null) move(drag, i); setDrag(null); }}>
              <span className="n" aria-hidden>{i + 1}</span>
              <span>
                {name(s.agentId)}
                {agent && !agent.enabled && <span className="muted"> · disabled (skipped)</span>}
                {agent && <> <RoleBadges roles={roles?.[agent.id]} skipBrowser /></>}
              </span>
              <select aria-label={`Gate for ${name(s.agentId)}`} value={s.gate}
                onChange={(e) => setSteps(steps.map((x, j) => (j === i ? { ...x, gate: e.target.value as GateKind } : x)))}>
                {GATES.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
              </select>
              <span className="row" style={{ gap: 2 }}>
                <button className="btn ghost small" aria-label={`Move ${name(s.agentId)} up`} disabled={i === 0} onClick={() => move(i, i - 1)}>↑</button>
                <button className="btn ghost small" aria-label={`Move ${name(s.agentId)} down`} disabled={i === steps.length - 1} onClick={() => move(i, i + 1)}>↓</button>
                <button className="btn ghost small" aria-label={`Remove ${name(s.agentId)}`} onClick={() => setSteps(steps.filter((_, j) => j !== i))}>✕</button>
              </span>
            </li>
          );
        })}
      </ol>
      {unused.length > 0 && (
        <div className="row" style={{ flexWrap: "wrap" }}>
          <span className="muted">Add:</span>
          {unused.map((a) => (
            <button key={a.id} className="btn small" onClick={() => setSteps([...steps, { agentId: a.id, gate: "None" }])}>+ {a.name}</button>
          ))}
        </div>
      )}
      {coordinators.length > 1 && (
        <div className="error" role="alert">
          This workflow has {coordinators.length} coordinators ({coordinators.map((a) => a.name).join(", ")}). Keep only one agent with factory:route_to.
        </div>
      )}
      {check && steps.length > 0 && (
        <section aria-label="Roles in this workflow" className="stack" style={{ gap: 6 }}>
          <h3>Roles in this workflow</h3>
          <dl className="role-summary">
            <dt>Verifier</dt>
            <dd>{check.verifier ?? <span className="muted">None. {check.hasDeployment ? "" : "Nothing checks the prototype in a browser."}</span>}</dd>
            <dt>Delivery reviewer</dt>
            <dd>
              {check.deliveryReviewerSource === "workflow" ? <>{check.deliveryReviewer} <span className="muted">· a step in this workflow</span></>
                : check.deliveryReviewerSource === "factory" ? <>{check.deliveryReviewer} <span className="muted">· picked from the factory (no step has report_delivery_decision); asked only at the Deployment gate</span></>
                : <span className="muted">None</span>}
              {!check.hasDeployment && <span className="muted"> · not needed: this workflow has no Deployment step</span>}
            </dd>
            <dt>Coordinator</dt>
            <dd>{check.coordinator ?? <span className="muted">None. Blockers and stuck fix loops come straight to you.</span>}</dd>
            <dt>Deployment</dt>
            <dd>{check.hasDeployment ? "Yes, gated on a verifier pass and a ship decision for the same snapshot" : <span className="muted">None. The run ends without a pull request.</span>}</dd>
          </dl>
          <IssueList issues={check.issues.filter((i) => i.code !== "coordinators")} />
        </section>
      )}
      {msg && <div className={msg.ok ? "notice" : "error"} role="status">{msg.text}</div>}
      <div className="row">
        {!isNew && <button className="btn danger" disabled={busy || initial.isDefault} onClick={remove}
          title={initial.isDefault ? "Choose another default first" : undefined}>Delete</button>}
        <div className="spacer" />
        {dirty && !isNew && <button className="btn" disabled={busy} onClick={() => onDraftChange(undefined)}>Discard</button>}
        {blocked && <span className="muted">Fix the errors above to save.</span>}
        <button className="btn primary" disabled={busy || blocked || !w.name.trim() || steps.length === 0 || (!dirty && !isNew)} onClick={save}>
          {isNew ? "Create workflow" : "Save workflow"}
        </button>
      </div>
      </fieldset>
    </section>
  );
}
