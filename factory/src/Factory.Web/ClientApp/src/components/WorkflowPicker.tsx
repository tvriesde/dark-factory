import type { AgentDefinition, Workflow } from "../types";

interface Props {
  workflows: Workflow[];
  agents: AgentDefinition[];
  value: string;
  onChange: (id: string) => void;
  label?: string;
}

/** Catalog of workflows as radio cards: outcome description first, agent order underneath. */
export default function WorkflowPicker({ workflows, agents, value, onChange, label = "Workflow" }: Props) {
  const name = (id: string) => agents.find((a) => a.id === id)?.name ?? id;
  return (
    <fieldset className="wf-picker">
      <legend>{label}</legend>
      {workflows.map((w) => (
        <label key={w.id} className={`wf-option ${value === w.id ? "on" : ""}`}>
          <input type="radio" name="workflow" value={w.id} checked={value === w.id} onChange={() => onChange(w.id)} />
          <span className="wf-option-body">
            <span className="wf-option-head">
              <strong>{w.name}</strong>
              {w.isDefault && <span className="pill">Default</span>}
              <span className="muted mono">{w.steps.length} {w.steps.length === 1 ? "agent" : "agents"}</span>
            </span>
            {w.description && <span className="muted">{w.description}</span>}
            <span className="wf-flow">{w.steps.map((s) => name(s.agentId) + (s.gate !== "None" ? " ◆" : "")).join(" → ")}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
