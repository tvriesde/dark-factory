# HTML use cases

Each case lives at `use-case/<slug>/index.html`, with optional relative CSS,
JavaScript and assets inside that directory. Use lowercase kebab-case slugs.
Create a directory for a distinct new workflow; update the original directory
for a change to an existing workflow, even if its display name changes. Do not
rename a case just to match a new issue title. If the target is ambiguous,
resolve it before editing.

Each case has a `design.md` with the latest source issue link, design status,
and either the verified Figma node link or annotated desktop and mobile
wireframes with key interaction states. Keep prototypes static and
self-contained: no build step, secrets, real user data, network dependencies,
or backend. To preview from the repository root:

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Open `http://127.0.0.1:8000/use-case/<slug>/`. See the
[team setup](../README.md) to request or update a case.

After the PR is merged into `main`, GitHub Actions publishes the case in the
generated Pages catalog. The build includes HTML, CSS, JavaScript, JSON, and
common image, font and media files, but excludes `design.md` and hidden files.
Treat all content embedded in publishable files as public.

## Session log

Every agent run records how the team worked together in
`use-case/<slug>/sessions/issue-<n>.jsonl`, where `<n>` is the triggering
issue number. A resumed run appends to the same file; a later issue for the
same case creates a new file. The Pages build turns these logs into the
case's **Session insights** page at `use-case/<slug>/insights/` (agent network,
handoff timeline, per-agent summaries, and a replayable conversation log). The
raw `.jsonl` files are not published, but their text is embedded in that page,
so it is public.

Each line is one JSON object:

| Field | Required | Value |
| --- | --- | --- |
| `agent` | yes | `triage`, `business-analyst`, `ux`, `product-manager`, `architecture`, `developer`, `tester` or `deployment` |
| `type` | yes | `start`, `handoff`, `reply`, `summary`, `decision`, `blocked` or `end` |
| `text` | yes | Plain-language message, at most 400 characters |
| `to` | for `handoff`, `reply` | An agent name or `maintainer` |
| `outcome` | no | Short verdict such as `ready`, `ship`, `pass`, `fail` or `blocked` |
| `issue`, `title` | no | On the `start` entry: issue number and title |
| `recordedBy` | no | Agent that wrote the line on someone else's behalf |
| `ts` | no | ISO 8601 UTC time, only when a real clock is available; never invent one |

The first line must be a `start` entry. Unknown fields are rejected. The
`insights` directory name is reserved inside a case.

Write the conversation, not the work log: who asked whom for what, what came
back, and the decisions made. Do not include commands, terminal output, stack
traces, file diffs, secrets, credentials or personal data.

Who writes what:

- **Triage** creates the file with `start` once the slug is known, adds a
  `handoff` before each specialist invocation, appends each specialist's
  returned entries verbatim, and adds its own `summary` before invoking
  Deployment. If a specialist returns no entries, Triage records a `reply`
  for it with `"recordedBy": "triage"`.
- **Specialists** end every handoff with a fenced `jsonl` block of their own
  entries: one `summary` of their work, one `reply` to `triage` with an
  `outcome`, and optionally `decision` or `blocked` lines.
- **Deployment** appends its own `summary` and a `handoff` to `maintainer`
  before committing, so the log ships with the PR.
- On a blocked run, the agent that stops adds `blocked` and Triage adds `end`.

Append and validate with:

```sh
python scripts/session_log.py append use-case/<slug>/sessions/issue-<n>.jsonl '{"agent":"triage","type":"start","issue":12,"title":"Snake game","text":"Picked up issue #12 as a new use case."}'
python scripts/session_log.py check use-case/<slug>/sessions/*.jsonl
```

An invalid session log fails the Pages build.
