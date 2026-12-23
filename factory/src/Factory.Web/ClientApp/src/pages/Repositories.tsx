import { useEffect, useState, type ReactNode } from "react";
import { api } from "../api";
import type { AgentExportFile, AgentExportPreview, FactoryConfig, RepositoryConfig, Workflow } from "../types";

interface Props {
  repos: RepositoryConfig[];
  config: FactoryConfig;
  workflows: Workflow[];
  onChanged: () => Promise<unknown>;
}

export default function Repositories({ repos, config, workflows, onChanged }: Props) {
  const [adding, setAdding] = useState(false);
  const [secret, setSecret] = useState<{ repo: string; value: string } | null>(null);
  const [status, setStatus] = useState<Record<string, string>>({});
  const [tokenFor, setTokenFor] = useState<RepositoryConfig | null>(null);
  const [publishFor, setPublishFor] = useState<RepositoryConfig | null>(null);

  const run = async (id: string, fn: () => Promise<string | void>) => {
    setStatus((s) => ({ ...s, [id]: "…" }));
    try {
      const text = await fn();
      setStatus((s) => ({ ...s, [id]: text ?? "" }));
    } catch (e) {
      setStatus((s) => ({ ...s, [id]: (e as Error).message }));
    }
  };

  return (
    <>
      <div className="page-head">
        <h1>Repositories</h1>
        <p>Source repositories the factory can read and push branches to through GitHub MCP. Tokens are stored in Key Vault.</p>
        <div className="spacer" />
        <button className="btn primary" onClick={() => setAdding(true)}>Add repository</button>
      </div>

      {secret && (
        <div className="card card-body stack" style={{ marginBottom: 16 }} role="status">
          <h2>Webhook for {secret.repo}</h2>
          <p className="muted" style={{ margin: 0 }}>
            In GitHub, open <strong>Settings → Webhooks → Add webhook</strong> and paste these values. Set the content type to{" "}
            <code>application/json</code> and select only the <strong>Issues</strong> event (see the setup guide below).
            The secret is shown only once.
          </p>
          <div className="grid-2">
            <label className="field">Payload URL<div className="secret">{config.webhookUrl}</div></label>
            <label className="field">Secret<div className="secret">{secret.value}</div></label>
          </div>
          <div className="row"><div className="spacer" /><button className="btn" onClick={() => setSecret(null)}>I have copied it</button></div>
        </div>
      )}

      <div className="card">
        {repos.length === 0 ? (
          <div className="empty">No repositories yet.</div>
        ) : (
          <table className="plain">
            <thead>
              <tr><th>Repository</th><th>Branch</th><th>Token</th><th>Issues trigger</th><th /></tr>
            </thead>
            <tbody>
              {repos.map((r) => (
                <tr key={r.id}>
                  <td><a href={`https://github.com/${r.fullName}`} target="_blank" rel="noreferrer" className="mono">{r.fullName}</a></td>
                  <td className="mono">{r.defaultBranch}</td>
                  <td><span className="status"><span className={`dot ${r.hasPat ? "s-Done" : "s-Failed"}`} />{r.hasPat ? "set" : "missing"}</span></td>
                  <td>
                    <label className="check">
                      <input type="checkbox" checked={r.startFromIssues}
                        onChange={(e) => run(r.id, async () => { await api.updateRepository(r.id, { startFromIssues: e.target.checked }); await onChanged(); })} />
                      new issues start a session
                    </label>
                  </td>
                  <td>
                    <div className="row" style={{ justifyContent: "flex-end", gap: 6 }}>
                      <span className="muted" style={{ fontSize: 12 }}>{status[r.id]}</span>
                      <button className="btn small" onClick={() => run(r.id, async () => (await api.testRepository(r.id)).message)}>Test</button>
                      <button className="btn small" onClick={() => setTokenFor(r)}>Token</button>
                      <button className="btn small" disabled={!r.hasPat || workflows.length === 0} onClick={() => setPublishFor(r)}
                        title={r.hasPat ? "Add a workflow's agents to .github/agents so people can use them in their IDE" : "Add a token first"}>Publish agents</button>
                      <button className="btn small" onClick={() => run(r.id, async () => {
                        if (!confirm("Rotate the webhook secret? Update it in GitHub afterwards.")) return;
                        setSecret({ repo: r.fullName, value: (await api.rotateWebhookSecret(r.id)).webhookSecret });
                      })}>Rotate secret</button>
                      <button className="btn small danger" onClick={() => run(r.id, async () => {
                        if (!confirm(`Remove ${r.fullName} and delete its secrets?`)) return;
                        await api.deleteRepository(r.id);
                        await onChanged();
                      })}>Remove</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <SetupGuide webhookUrl={config.webhookUrl} />

      {adding && (
        <AddRepository onClose={() => setAdding(false)} onAdded={async (repo, value) => {
          setAdding(false);
          setSecret({ repo, value });
          await onChanged();
        }} />
      )}
      {tokenFor && (
        <TokenDialog repo={tokenFor} onClose={() => setTokenFor(null)} onSaved={async () => {
          setStatus((s) => ({ ...s, [tokenFor.id]: "Token updated." }));
          setTokenFor(null);
          await onChanged();
        }} />
      )}
      {publishFor && <PublishAgents repo={publishFor} workflows={workflows} onClose={() => setPublishFor(null)} />}
    </>
  );
}

const EXPORT_LABEL: Record<AgentExportFile["status"], string> = {
  create: "New", update: "Update", unchanged: "Up to date", skipped: "Skipped",
};

function PublishAgents({ repo, workflows, onClose }: { repo: RepositoryConfig; workflows: Workflow[]; onClose: () => void }) {
  const [workflowId, setWorkflowId] = useState(workflows.find((w) => w.isDefault)?.id ?? workflows[0]?.id ?? "");
  const [preview, setPreview] = useState<AgentExportPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [prUrl, setPrUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setPrUrl(null);
    api.previewAgentExport(repo.id, workflowId)
      .then((p) => { if (!cancelled) setPreview(p); })
      .catch((e) => { if (!cancelled) { setPreview(null); setError((e as Error).message); } })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [repo.id, workflowId]);

  const changes = preview?.files.filter((f) => f.status === "create" || f.status === "update").length ?? 0;

  const publish = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await api.publishAgents(repo.id, workflowId);
      setPrUrl(res.pullRequestUrl);
      setPreview((p) => p && { ...p, files: res.files });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal wide" role="dialog" aria-modal="true" aria-label={`Publish agents to ${repo.fullName}`}>
        <h2>Publish agents to {repo.fullName}</h2>
        <p className="muted" style={{ margin: 0 }}>
          Opens a pull request that adds the workflow's agents to <code>.github/agents</code>, so people can use them in VS Code and
          GitHub Copilot. Only your instructions and IDE tools are exported; factory-only tools and the factory's runtime instructions are
          left out. The factory stays the source of truth: edit agents here and publish again. Hand-written files are never overwritten.
        </p>
        <label className="field">Workflow
          <select value={workflowId} disabled={busy} onChange={(e) => setWorkflowId(e.target.value)}>
            {workflows.map((w) => <option key={w.id} value={w.id}>{w.name}{w.isDefault ? " (default)" : ""}</option>)}
          </select>
        </label>
        {loading ? <div className="muted">Checking the repository…</div> : preview && (
          <ul className="export-list" aria-label="Files">
            {preview.files.map((f) => (
              <li key={f.path}>
                <div className="row" style={{ gap: 8 }}>
                  <span className={`pill export-${f.status}`}>{EXPORT_LABEL[f.status]}</span>
                  <strong>{f.agentName}</strong>
                  <span className="mono muted" style={{ fontSize: 12 }}>{f.path}</span>
                </div>
                {f.reason && <div className="muted" style={{ fontSize: 13 }}>{f.reason}</div>}
                {f.content && (
                  <details>
                    <summary>Show file</summary>
                    <pre className="export-content">{f.content}</pre>
                  </details>
                )}
              </li>
            ))}
          </ul>
        )}
        {error && <div className="error" role="alert">{error}</div>}
        {prUrl && (
          <div role="status">Pull request opened: <a href={prUrl} target="_blank" rel="noreferrer">{prUrl}</a></div>
        )}
        <div className="row">
          {!loading && preview && !prUrl && (
            <span className="muted" style={{ fontSize: 13 }}>
              {changes === 0 ? "The repository already has the latest version of these agents." : `${changes} file${changes === 1 ? "" : "s"} to add or update.`}
            </span>
          )}
          <div className="spacer" />
          <button type="button" className="btn" onClick={onClose}>{prUrl ? "Done" : "Cancel"}</button>
          {!prUrl && (
            <button type="button" className="btn primary" disabled={loading || busy || changes === 0} onClick={publish}>
              {busy ? "Opening pull request…" : "Open pull request"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

const TOKEN_PERMISSIONS: [string, string, string][] = [
  ["Contents", "Read and write", "Read files, create the factory/<session> branch, commit agent output"],
  ["Pull requests", "Read and write", "Open the pull request at the end of a session"],
  ["Issues", "Read", "Read the issue that started a session"],
  ["Metadata", "Read", "Granted automatically"],
];

function SetupGuide({ webhookUrl }: { webhookUrl: string }) {
  const webhookSettings: [string, ReactNode][] = [
    ["Payload URL", <span className="mono">{webhookUrl}</span>],
    ["Content type", <><code>application/json</code> (not the default <code>x-www-form-urlencoded</code>)</>],
    ["Secret", "The value shown once when you add the repository or rotate its secret"],
    ["SSL verification", "Enable"],
    ["Events", <>Let me select individual events → only <strong>Issues</strong> (untick Pushes)</>],
    ["Active", "Checked"],
  ];
  return (
    <section className="card card-body stack" style={{ marginTop: 16 }} aria-label="GitHub setup guide">
      <h2>1 · GitHub token</h2>
      <p className="muted" style={{ margin: 0 }}>
        Create a <a href="https://github.com/settings/personal-access-tokens" target="_blank" rel="noreferrer">fine-grained personal access token</a>{" "}
        limited to this repository only. Organization repositories may require the org to allow fine-grained tokens and to approve it.
        Use <strong>Test</strong> after adding it.
      </p>
      <table className="plain">
        <thead><tr><th>Permission</th><th>Access</th><th>Used for</th></tr></thead>
        <tbody>
          {TOKEN_PERMISSIONS.map(([p, a, u]) => <tr key={p}><td>{p}</td><td>{a}</td><td className="muted">{u}</td></tr>)}
        </tbody>
      </table>

      <h2>2 · Webhook (optional, to start sessions from issues)</h2>
      <p className="muted" style={{ margin: 0 }}>
        In GitHub, open <strong>Settings → Webhooks → Add webhook</strong> on the repository and use these settings.
      </p>
      <table className="plain">
        <thead><tr><th>Field</th><th>Value</th></tr></thead>
        <tbody>
          {webhookSettings.map(([f, v]) => <tr key={f}><td>{f}</td><td>{v}</td></tr>)}
        </tbody>
      </table>
      <p className="muted" style={{ margin: 0 }}>
        GitHub sends a ping right away; check it under <strong>Recent Deliveries</strong> (expect 200). Afterwards only newly opened
        issues start a session; edits, comments and labels are ignored. The repository needs a token and the issues trigger enabled.
      </p>
    </section>
  );
}

function AddRepository({ onClose, onAdded }: { onClose: () => void; onAdded: (repo: string, secret: string) => Promise<void> }) {
  const [full, setFull] = useState("");
  const [branch, setBranch] = useState("main");
  const [pat, setPat] = useState("");
  const [issues, setIssues] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const parts = full.trim().replace(/^https:\/\/github\.com\//, "").replace(/\.git$/, "").split("/");
  const valid = parts.length === 2 && parts.every((p) => /^[A-Za-z0-9_.-]+$/.test(p));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api.createRepository({ owner: parts[0], name: parts[1], defaultBranch: branch, pat, startFromIssues: issues });
      await onAdded(res.repository.fullName, res.webhookSecret);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="modal" onSubmit={submit} aria-label="Add repository">
        <h2>Add repository</h2>
        <label className="field">Repository (owner/name or GitHub URL)
          <input autoFocus value={full} onChange={(e) => setFull(e.target.value)} placeholder="contoso/prototypes" />
        </label>
        <label className="field">Default branch
          <input value={branch} onChange={(e) => setBranch(e.target.value)} />
        </label>
        <label className="field">GitHub token
          <input type="password" autoComplete="off" value={pat} onChange={(e) => setPat(e.target.value)} placeholder="github_pat_…" />
        </label>
        <label className="check"><input type="checkbox" checked={issues} onChange={(e) => setIssues(e.target.checked)} /> Start a session when an issue is opened</label>
        {error && <div className="error" role="alert">{error}</div>}
        <div className="row">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn primary" disabled={busy || !valid || !pat.trim()}>Add</button>
        </div>
      </form>
    </div>
  );
}

function TokenDialog({ repo, onClose, onSaved }: { repo: RepositoryConfig; onClose: () => void; onSaved: () => Promise<void> }) {
  const [pat, setPat] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.updateRepository(repo.id, { pat });
      await onSaved();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="modal" onSubmit={submit} aria-label="Replace token">
        <h2>Replace token for {repo.fullName}</h2>
        <label className="field">GitHub token
          <input autoFocus type="password" autoComplete="off" value={pat} onChange={(e) => setPat(e.target.value)} />
        </label>
        {error && <div className="error" role="alert">{error}</div>}
        <div className="row">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn primary" disabled={busy || !pat.trim()}>Save token</button>
        </div>
      </form>
    </div>
  );
}
