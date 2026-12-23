import { useState } from "react";
import { api, ApiError } from "../api";
import type { FactorySession } from "../types";

/** Starts a session that waits on the board. Copilot agents then run with the GitHub account of whoever pressed Play. */
export default function PlayButton({ session, primary = true }: { session: FactorySession; primary?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const play = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setBusy(true);
    setError(null);
    try {
      await api.startSession(session.id);
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, String((err as Error).message)));
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className="play">
      <button className={`btn small ${primary ? "primary" : ""}`} disabled={busy} onClick={play}
        aria-label={`Start ${session.title}`} title="Start this session">
        ▶ Play
      </button>
      {error && (
        <div className="play-popover error" role="alert">
          <div>{error.message}</div>
          <div className="row" style={{ marginTop: 8, gap: 8 }}>
            {error.code === "github-not-connected" && (
              <button className="btn small primary" onClick={() => api.connectGitHub()}>Connect GitHub</button>
            )}
            <button className="btn small" onClick={() => setError(null)}>Dismiss</button>
          </div>
        </div>
      )}
    </span>
  );
}

export const statusLabel = (status: string) => (status === "NotStarted" ? "Not started" : status);
