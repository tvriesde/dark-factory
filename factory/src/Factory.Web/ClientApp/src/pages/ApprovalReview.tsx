import { useEffect, useRef, useState } from "react";
import { api, branchUrl } from "../api";
import ArtifactView, { isMarkdown } from "../components/ArtifactView";
import type { AgentDefinition, ArtifactInfo, FactorySession, VerificationState } from "../types";

interface Props {
  sessionId: string;
  interactionId: string;
  liveSession?: FactorySession;
  agents: AgentDefinition[];
  onBack: (workflowId?: string) => void;
  onViewActivity: (session: FactorySession, agentId: string) => void;
}

export default function ApprovalReview({ sessionId, interactionId, liveSession, agents, onBack, onViewActivity }: Props) {
  const [snapshot, setSnapshot] = useState<FactorySession>();
  const [loadError, setLoadError] = useState("");
  const [decision, setDecision] = useState<"approved" | "changes" | null>(null);
  const [feedback, setFeedback] = useState("");
  const [note, setNote] = useState("");
  const [requesting, setRequesting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const requestButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    heading.current?.focus();
    let active = true;
    api.session(sessionId).then((session) => {
      if (active) setSnapshot(session);
    }).catch((e: Error) => {
      if (active) setLoadError(e.message);
    });
    return () => { active = false; };
  }, [sessionId]);

  const session = liveSession && (!snapshot || Date.parse(liveSession.updatedAt) >= Date.parse(snapshot.updatedAt))
    ? liveSession : snapshot;
  const backToBoard = () => onBack(session ? session.workflowId || "default" : undefined);
  const pending = session?.pending;
  const current = session?.status === "Waiting" && pending?.kind === "approval" && pending.id === interactionId ? pending : null;
  const agentName = (id: string) => agents.find((a) => a.id === id)?.name ?? id;
  const reviewer = current ? agentName(current.agentId) : null;
  const before = current && session?.pipeline[session.stepIndex]?.gate === "ApproveBefore";
  const nextStep = current && session?.pipeline[session.stepIndex + (before ? 0 : 1)];
  const nextAgent = nextStep ? agentName(nextStep.agentId) : null;
  const acceptance = current?.purpose === "accept-findings";
  const verification = session?.verification;
  const title = !reviewer ? "Approval review"
    : acceptance ? `Open findings from ${reviewer}`
    : before ? `Review before ${reviewer} starts` : `Review ${reviewer}'s work`;

  const send = async (approved: boolean) => {
    setBusy(true);
    setSubmitError("");
    try {
      await api.reply(sessionId, interactionId, (approved ? note : feedback).trim(), approved);
      setDecision(approved ? "approved" : "changes");
    } catch (e) {
      setSubmitError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="approval-review">
      <div className="review-content">
        <button className="btn small" onClick={backToBoard}>Back to board</button>
        <h1 ref={heading} tabIndex={-1}>{title}</h1>
        {session && <p className="review-context">{session.title}{session.issueNumber ? ` · #${session.issueNumber}` : ""}</p>}
        {!session && (loadError ? <p className="error" role="alert">Could not load the session: {loadError}</p> : <p role="status">Loading session…</p>)}
        {session && !current && !decision && <p className="notice" role="status">This approval is no longer pending. Return to the board to see the current step.</p>}
        {session && current && (
          <>
            <div className="notice review-next">
              <strong>What happens next:</strong>{" "}
              {acceptance
                ? `The Developer could not resolve these findings after ${session.verificationRounds ?? 0} verification round(s). Accepting records them as known issues and sends the work back to ${reviewer} for a final real-browser retest; Deployment starts only after a ${reviewer} pass and a Product Manager ship for the same implementation. Requesting more fixes sends them back to the Developer and starts new verification rounds.`
                : nextAgent ? `Approval lets the pipeline continue. Next step: ${nextAgent}.` : "Approval lets the session finish."}
            </div>
            {acceptance && verification && <OpenFindings verification={verification} />}
            {before && <DeliveryGate session={session} />}
            <ReviewArtifacts key={session.id} session={session} preferredAgent={before ? undefined : current.agentId} />
            <details className="review-activity">
              <summary>View agent activity</summary>
              <p>{current.text}</p>
              <button className="btn small" onClick={() => onViewActivity(session, current.agentId)}>Open activity overview</button>
            </details>
          </>
        )}
      </div>
      {(current || decision || submitError) && (
        <footer className="review-footer">
          <div className="review-footer-inner">
            {submitError && <p className="error" role="alert">{submitError}</p>}
            {decision ? (
              <div className="row review-actions">
                <strong role="status">{decision === "approved" ? acceptance ? "Findings accepted; final retest started." : "Approval sent." : acceptance ? "More fixes requested." : "Changes requested."}</strong>
                <button className="btn" onClick={backToBoard}>Back to board</button>
              </div>
            ) : current && (
              <form onSubmit={(e) => {
                e.preventDefault();
                if (requesting && !busy && feedback.trim()) void send(false);
              }}>
                {requesting ? (
                  <>
                    <label className="field">
                      {acceptance ? "What should the Developer fix next?" : "What should change?"}
                      <textarea autoFocus rows={3} value={feedback} required maxLength={4000} disabled={busy} onChange={(e) => setFeedback(e.target.value)} />
                    </label>
                    <div className="row review-actions">
                      <button type="button" className="btn" disabled={busy} onClick={() => {
                        setRequesting(false);
                        setSubmitError("");
                        requestAnimationFrame(() => requestButton.current?.focus());
                      }}>Cancel</button>
                      <button type="submit" className="btn primary" disabled={busy || !feedback.trim()}>{acceptance ? "Send back to Developer" : "Send change request"}</button>
                    </div>
                  </>
                ) : (
                  <>
                    <details>
                      <summary>{acceptance ? "Optional acceptance note" : "Optional approval note"}</summary>
                      <label className="field">
                        {acceptance ? "Note to include with acceptance" : "Note to include with approval"}
                        <textarea rows={2} value={note} maxLength={4000} disabled={busy} onChange={(e) => setNote(e.target.value)} />
                      </label>
                    </details>
                    <div className="row review-actions">
                      <span role="status">{busy ? "Sending decision…" : "Awaiting your decision"}</span>
                      <button type="button" className="btn" ref={requestButton} disabled={busy} onClick={() => setRequesting(true)}>{acceptance ? "Request more fixes" : "Request changes"}</button>
                      <button type="button" className="btn primary" disabled={busy} onClick={() => void send(true)}>{acceptance ? `Accept as known issues & retest` : `Approve${nextAgent ? ` & continue to ${nextAgent}` : ""}`}</button>
                    </div>
                  </>
                )}
              </form>
            )}
          </div>
        </footer>
      )}
    </div>
  );
}

function DeliveryGate({ session }: { session: FactorySession }) {
  const v = session.verification;
  const d = session.delivery;
  if (v?.verdict !== "pass" || d?.decision !== "ship" || d.snapshot !== v.snapshot) return null;
  const accepted = session.acceptedFindings ?? [];
  return (
    <section className="card review-findings" aria-labelledby="delivery-gate">
      <h2 id="delivery-gate">Delivery gate met</h2>
      <p>Tester pass and Product Manager ship for implementation <code>{v.snapshot.slice(0, 12)}</code>. {d.reason}</p>
      {accepted.length > 0 && (
        <>
          <p>{accepted.length} maintainer-accepted known issue{accepted.length === 1 ? "" : "s"} will be listed in the pull request:</p>
          <ul>{accepted.map((a, i) => <li key={i}><strong>{a.finding.criterion}</strong>{a.finding.actual && ` · ${a.finding.actual}`}</li>)}</ul>
        </>
      )}
    </section>
  );
}

function OpenFindings({ verification }: { verification: VerificationState }) {
  return (
    <section className="card review-findings" aria-labelledby="open-findings">
      <h2 id="open-findings">{verification.findings.length} open finding{verification.findings.length === 1 ? "" : "s"} · verdict {verification.verdict}</h2>
      {verification.summary && <p>{verification.summary}</p>}
      <ol>
        {verification.findings.map((f, i) => (
          <li key={i}>
            <strong>{f.criterion}</strong>{f.severity && <span className="muted"> · {f.severity}</span>}
            <dl>
              {f.steps && <><dt>Reproduce</dt><dd>{f.steps}</dd></>}
              {f.expected && <><dt>Expected</dt><dd>{f.expected}</dd></>}
              {f.actual && <><dt>Actual</dt><dd>{f.actual}</dd></>}
            </dl>
          </li>
        ))}
      </ol>
    </section>
  );
}

function ReviewArtifacts({ session, preferredAgent }: { session: FactorySession; preferredAgent?: string }) {
  const [items, setItems] = useState<ArtifactInfo[]>();
  const [error, setError] = useState("");
  const [selected, setSelected] = useState("");
  const { id } = session;
  useEffect(() => {
    let active = true;
    api.artifacts(id).then((artifacts) => {
      if (active) { setItems(artifacts); setError(""); }
    }).catch((e: Error) => {
      if (active) setError(e.message);
    });
    return () => { active = false; };
  }, [id, session.updatedAt]);

  const sorted = items?.slice().sort((a, b) => {
    const priority = (item: ArtifactInfo) => Number(isMarkdown(item.path)) * 2 + Number(item.agent === preferredAgent);
    return priority(b) - priority(a) || Date.parse(b.updatedAt) - Date.parse(a.updatedAt) || a.path.localeCompare(b.path);
  });
  const file = sorted?.find((item) => item.path === selected) ?? sorted?.[0];
  const branch = branchUrl(session);
  return (
    <section className="card review-artifacts" aria-labelledby="review-files">
      <div className="row review-files-head">
        <h2 id="review-files">Review files</h2>
        {branch && <a href={branch} target="_blank" rel="noreferrer">Browse branch on GitHub ↗</a>}
      </div>
      {error && <p className="error" role="alert">Could not load review files: {error}</p>}
      {!items && !error && <p role="status">Loading review files…</p>}
      {items?.length === 0 && <p>No artifacts have been saved for this session yet.</p>}
      {file && (
        <>
          <label className="field review-file-picker">
            Artifact
            <select value={file.path} onChange={(e) => setSelected(e.target.value)}>
              {sorted?.map((item) => <option key={item.path} value={item.path}>{item.path}</option>)}
            </select>
          </label>
          <ReviewArtifact key={`${file.path}:${file.updatedAt}`} session={session} path={file.path} />
        </>
      )}
    </section>
  );
}

function ReviewArtifact({ session, path }: { session: FactorySession; path: string }) {
  const [source, setSource] = useState<string>();
  const [error, setError] = useState("");
  const { id } = session;
  useEffect(() => {
    let active = true;
    api.artifact(id, path).then((content) => {
      if (active) setSource(content);
    }).catch((e: Error) => {
      if (active) setError(e.message);
    });
    return () => { active = false; };
  }, [id, path]);

  if (error) return <p className="error" role="alert">Could not open this artifact: {error}</p>;
  if (source === undefined) return <p role="status">Loading artifact…</p>;
  if (!source.trim()) return <p>This artifact is empty.</p>;
  return <ArtifactView session={session} path={path} source={source} />;
}
