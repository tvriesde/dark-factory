# Brief: Image resizer

- **Source issue:** [#30](https://github.com/tvriesde/dark-factory/issues/30)
- **Use-case path:** `use-case/image-resizer/`
- **Classification:** New use case. No existing case covers image resizing.
- **Branch:** `use-case/image-resizer-issue-30`

## Request (sanitized)

Provide a browser tool that lets a user resize pictures in a static HTML page.

## Constraints

- Static, self-contained HTML/CSS/JS published on GitHub Pages; no build step,
  backend, network dependencies, secrets, or real user data.
- Images must be processed locally in the browser; nothing is uploaded.

## Review gates (from intake, issue #30)

1. Pause for maintainer approval after scope and design review.
2. Require a verified Figma design before implementation.

## Maintainer decisions

_None recorded yet._

## Current stage and next action

- **Stage:** Scope and draft design checkpoint (gate 1), issue #30.
  `requirements.md` ready (AC-1..AC-46), `design.md` draft (no Figma node),
  `scope.md` recommends proceeding but is blocked pending maintainer approval.
- **Pending maintainer decisions (asked in Copilot chat):**
  1. Approve the scope in `scope.md` (41 must-haves; percentage mode and the
     desktop no-scroll layout as Should).
  2. Confirm or change the PM answers to the six open questions in
     `requirements.md`.
  3. Approve the UX layout choices, including the WebP-to-PNG fallback
     exception to AC-9.
  4. Name the Figma destination (team and project, or an existing file).
- **Next action:** On approval, record decisions here, have the Business
  Analyst update AC-9 if the exception is approved, then UX builds and verifies
  the Figma frames and records the node in `design.md` before Architecture.
