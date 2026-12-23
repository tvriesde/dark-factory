import { useState } from "react";
import ReactMarkdown, { defaultUrlTransform } from "react-markdown";
import remarkGfm from "remark-gfm";
import { githubFileUrl } from "../api";
import type { FactorySession } from "../types";

const markdownPlugins = [remarkGfm];
export const isMarkdown = (path: string) => /\.(md|markdown)$/i.test(path);
const isJsonLines = (path: string) => /\.jsonl$/i.test(path);
const isJson = (path: string) => /\.json$/i.test(path);

/** True when the artifact has a readable view besides its raw source. */
export const hasRenderedView = (path: string) => isMarkdown(path) || isJsonLines(path) || isJson(path);

function pretty(path: string, source: string): string {
  const format = (line: string) => {
    try { return JSON.stringify(JSON.parse(line), null, 2); } catch { return line; }
  };
  if (isJson(path)) return format(source);
  return source.split("\n").filter((l) => l.trim()).map(format).join("\n\n");
}

/** Shows an artifact rendered (Markdown, or pretty-printed JSON/JSONL) with a toggle to its raw source. */
export default function ArtifactView({ session, path, source, className = "" }: { session: FactorySession; path: string; source: string; className?: string }) {
  const [raw, setRaw] = useState(false);
  if (!hasRenderedView(path)) return <pre className="code">{source}</pre>;
  return (
    <div className={`artifact-view ${className}`}>
      <div className="seg artifact-mode" role="group" aria-label="Artifact view">
        <button type="button" aria-pressed={!raw} onClick={() => setRaw(false)}>Rendered</button>
        <button type="button" aria-pressed={raw} onClick={() => setRaw(true)}>Raw</button>
      </div>
      {raw ? <pre className="code">{source}</pre>
        : isMarkdown(path) ? <RenderedMarkdown session={session} path={path} source={source} />
        : <pre className="code">{pretty(path, source)}</pre>}
    </div>
  );
}

function RenderedMarkdown({ session, path, source }: { session: FactorySession; path: string; source: string }) {
  const githubFile = githubFileUrl(session, path);
  return (
    <article className="review-markdown" aria-label="Rendered Markdown">
      <ReactMarkdown remarkPlugins={markdownPlugins} skipHtml
        urlTransform={(url, key) => {
          if (key !== "href") return "";
          const safe = defaultUrlTransform(url);
          if (/^(https?:\/\/|mailto:)/i.test(safe)) return safe;
          if (!safe || !githubFile) return "";
          const base = new URL(githubFile);
          const resolved = URL.parse(safe, base);
          return resolved?.origin === base.origin ? resolved.href : "";
        }}
        components={{
          a: ({ href, children }) => href ? <a href={href} target="_blank" rel="noreferrer">{children}</a> : <span>{children}</span>,
          img: ({ alt }) => <span>{alt ? `[Image: ${alt}]` : "[Image]"}</span>,
          table: ({ children }) => <div className="review-table" tabIndex={0} role="region" aria-label="Markdown table"><table>{children}</table></div>,
        }}
      >{source}</ReactMarkdown>
    </article>
  );
}
