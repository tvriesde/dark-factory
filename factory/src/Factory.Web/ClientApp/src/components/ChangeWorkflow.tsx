import { useState } from "react";
import { api } from "../api";
import type { AgentDefinition, FactorySession, Workflow } from "../types";
import WorkflowPicker from "./WorkflowPicker";

interface Props {
  session: FactorySession;
  workflows: Workflow[];
  agents: AgentDefinition[];
  onClose: () => void;
  onChanged: (s: FactorySession) => void;
}

/** Lets someone pick another workflow for a session that has not been started yet. */
export default function ChangeWorkflow({ session, workflows, agents, onClose, onChanged }: Props) {
  const [value, setValue] = useState(session.workflowId ?? workflows.find((w) => w.isDefault)?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onChanged(await api.setSessionWorkflow(session.id, value));
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="modal wide" onSubmit={submit} aria-label="Choose workflow" onKeyDown={(e) => e.key === "Escape" && onClose()}>
        <h2>Choose a workflow</h2>
        <p className="muted" style={{ margin: 0 }}>{session.title} · you can change this until someone presses ▶ Play.</p>
        <WorkflowPicker workflows={workflows} agents={agents} value={value} onChange={setValue} />
        {error && <div className="error" role="alert">{error}</div>}
        <div className="row">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn primary" disabled={busy || !value || value === session.workflowId}>Use workflow</button>
        </div>
      </form>
    </div>
  );
}
