import { useEffect, useState } from "react";
import { api } from "../api";
import type { GitHubConnection } from "../types";

const RESULT: Record<string, { ok: boolean; text: string }> = {
  connected: { ok: true, text: "GitHub connected. Copilot agents in your sessions now use your GitHub account." },
  denied: { ok: false, text: "GitHub authorization was cancelled." },
  failed: { ok: false, text: "GitHub sign-in failed. Try again, or ask an admin to check the GitHub App settings." },
};

/** Top-bar control for the signed-in user's GitHub connection, used by GitHub Copilot agents. */
export default function GitHubConnect() {
  const [conn, setConn] = useState<GitHubConnection | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    api.githubConnection().then(setConn).catch(() => setConn(null));
    const params = new URLSearchParams(location.search);
    const result = params.get("github");
    if (result) {
      setNotice(RESULT[result] ?? null);
      params.delete("github");
      const qs = params.toString();
      history.replaceState(null, "", `${location.pathname}${qs ? `?${qs}` : ""}${location.hash}`);
    }
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 8000);
    return () => clearTimeout(t);
  }, [notice]);

  if (!conn?.enabled) return null;

  const disconnect = async () => {
    if (!confirm(`Disconnect GitHub account @${conn.login}? Copilot agents in your sessions stop until you reconnect.`)) return;
    setBusy(true);
    try {
      await api.disconnectGitHub();
      setConn({ ...conn, connected: false, login: null });
    } catch (e) {
      setNotice({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {conn.connected ? (
        <button className="btn" disabled={busy} onClick={disconnect}
          title={`GitHub Copilot runs as @${conn.login}${conn.expiresAt ? `; reconnect before ${new Date(conn.expiresAt).toLocaleDateString()}` : ""}. Click to disconnect.`}>
          <span className="gh-dot" aria-hidden />@{conn.login}
        </button>
      ) : (
        <button className="btn" onClick={() => api.connectGitHub()} title="Authorize GitHub so Copilot agents can run with your Copilot plan">
          Connect GitHub
        </button>
      )}
      {notice && <div className={`toast ${notice.ok ? "notice" : "error"}`} role="status">{notice.text}</div>}
    </>
  );
}
