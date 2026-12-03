# HTML use cases

Each case lives at `use-case/<slug>/index.html`, with optional relative CSS,
JavaScript and assets inside that directory. Use lowercase kebab-case slugs.
Create a directory for a distinct new workflow; update the original directory
for a change to an existing workflow, even if its display name changes. Do not
rename a case just to match a new issue title. If the target is ambiguous,
resolve it before editing.

## Repository artifacts

The GitHub issue is the intake, not the working spec. Triage records the
request once; after intake, agents read and update the files in the selected
`use-case/<slug>/` directory. Each artifact has one owner:

| File | Owner | Contents |
| --- | --- | --- |
| `brief.md` | Triage | Source issue link, request summary, new/update classification, constraints, review gates, maintainer decisions, current stage and next action |
| `requirements.md` | Business Analyst | User flows, rules, assumptions, open questions, and numbered acceptance criteria |
| `design.md` | UX Designer | Design status, responsive layouts and interactions, and a verified Figma node or annotated wireframes |
| `scope.md` | Product Manager | Must-have criteria, exclusions, tradeoffs, scope decision, and delivery verdict |
| `architecture.md` | Architect | Implementation plan, files, state and data, constraints, and verification steps |
| `index.html` and local assets | Developer | Working prototype |
| `verification.md` | Tester | Tested revision or working tree, evidence by criterion, verdict, and any unrun checks |

Pass file paths and status at handoff; the files, not chat summaries or issue
comments, carry the details. On updates, reuse the existing directory and
revise the affected artifacts in place. Mark decisions and verification with
the current source issue so prior approvals and results are not mistaken for
current ones. Older cases do not need a bulk migration; add missing artifacts
when the case is next updated.

Triage asks for approvals, clarifications, and choices in Copilot chat, never
in issue or PR comments. On a pause or blocker, Triage records the next action
in `brief.md` and checkpoints the work on a feature branch. If the run has no
interactive chat, it leaves the question and checkpoint details in the final
session summary and stops. To resume, reply in Copilot chat with the directory
and checkpoint branch or PR, plus the requested decision or evidence. Triage
records the decision in `brief.md` and rechecks evidence affected by any
changes. Do not merge a checkpoint without a verified implementation. The
delivery PR links the intake issue and the files used for review.

## Preview and publication

Keep prototypes static and
self-contained: no build step, secrets, real user data, network dependencies,
or backend. To preview from the repository root:

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Open `http://127.0.0.1:8000/use-case/<slug>/`. See the
[team setup](../README.md) to request or update a case.

After the PR is merged into `main`, GitHub Actions publishes the case in the
generated Pages catalog. The build includes HTML, CSS, JavaScript, JSON, CSV,
and common image, font and media files, but excludes Markdown artifacts and
hidden files. Do not store credentials or personal data in any artifact.

## Session log

Keep `sessions/issue-<n>.jsonl` alongside the artifacts. It is an activity
record, not the spec. The first entry is `start`; resumed runs append to the
same file. Each line is a JSON object with `agent`, `type`, and plain-language
`text` of at most 400 characters. Use profile stems as agent IDs, and set `to`
on `handoff` and `reply` entries. Use `scripts/session_log.py` to validate the
file. The build turns these logs into Session insights on Pages, so leave
out commands, command output, secrets, and personal or private data.
