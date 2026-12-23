import { useEffect, useState } from "react";
import { api } from "../api";
import type { AgentDefinition, FactorySession, RepositoryConfig, Workflow, WorkflowIssue } from "../types";
import WorkflowPicker from "./WorkflowPicker";

interface Props {
  repos: RepositoryConfig[];
  workflows: Workflow[];
  agents: AgentDefinition[];
  /** Preselected workflow, e.g. the one whose sessions are open; otherwise the default. */
  initialWorkflowId?: string;
  onClose: () => void;
  onCreated: (s: FactorySession) => void;
  onConfigureRepos: () => void;
}

export default function NewSession({ repos, workflows, agents, initialWorkflowId, onClose, onCreated, onConfigureRepos }: Props) {
  const usable = repos.filter((r) => r.hasPat);
  const [repo, setRepo] = useState(usable[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [workflow, setWorkflow] = useState(
    workflows.find((w) => w.id === initialWorkflowId)?.id ?? workflows.find((w) => w.isDefault)?.id ?? workflows[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [problems, setProblems] = useState<WorkflowIssue[] | null>(null);

  useEffect(() => {
    const w = workflows.find((x) => x.id === workflow);
    setProblems(null);
    if (!w) return;
    let cancelled = false;
    api.checkWorkflow(w).then(
      (c) => { if (!cancelled) setProblems(c.issues.filter((i) => i.severity === "error")); },
      () => { if (!cancelled) setProblems([]); });
    return () => { cancelled = true; };
  }, [workflow, workflows]);
  const blocked = !!problems && problems.length > 0;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onCreated(await api.createSession(repo, title, description, workflow || undefined));
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="modal wide" onSubmit={submit} aria-label="New request" onKeyDown={(e) => e.key === "Escape" && onClose()}>
        <h2>New request</h2>
        {usable.length === 0 ? (
          <>
            <div className="notice">Connect a repository with a GitHub token before starting a session.</div>
            <div className="row">
              <button type="button" className="btn" onClick={onClose}>Close</button>
              <button type="button" className="btn primary" onClick={onConfigureRepos}>Configure repositories</button>
            </div>
          </>
        ) : (
          <>
            <label className="field">Repository
              <select value={repo} onChange={(e) => setRepo(e.target.value)}>
                {usable.map((r) => <option key={r.id} value={r.id}>{r.fullName}</option>)}
              </select>
            </label>
            <label className="field">Title
              <input autoFocus required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Expense claim submission" />
            </label>
            <label className="field">Description
              <textarea rows={8} maxLength={20000} value={description} onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the use case, users and goals. Agents will ask when something is unclear." />
            </label>
            {workflows.length > 0 && <WorkflowPicker workflows={workflows} agents={agents} value={workflow} onChange={setWorkflow} />}
            {blocked && (
              <div className="error" role="alert">
                <strong>This workflow can't run yet.</strong> Fix it on the Agents page or pick another workflow.
                <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>{problems!.map((p, i) => <li key={i}>{p.message}</li>)}</ul>
              </div>
            )}
            {error && <div className="error" role="alert">{error}</div>}
            <p className="muted" style={{ margin: 0 }}>The session waits on the board until you press ▶ Play. You can still change the workflow until then.</p>
            <div className="row">
              <button type="button" className="btn" onClick={onClose}>Cancel</button>
              <button type="submit" className="btn primary" disabled={busy || blocked || problems === null || !title.trim() || !repo || !workflow}>Create session</button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}
