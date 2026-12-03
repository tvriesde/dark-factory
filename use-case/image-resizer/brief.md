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

Recorded 2026-12-03 for issue #30, from the maintainer in Copilot chat at the
scope and draft design checkpoint (commit `9ce64c0`):

1. Scope in `scope.md` approved.
2. PM answers to all six open questions in `requirements.md` accepted.
3. UX layout choices confirmed, including the WebP-to-PNG fallback exception
   to AC-9.
4. Figma destination: create a new file in the maintainer's Figma drafts.

## Current stage and next action

- **Stage:** Gate 1 passed. `requirements.md` updated (AC-9 exception, open
  questions resolved). `design.md` content is final and approved but marked
  `design: blocked` because Gate 2 (verified Figma design) is unmet.
- **Blocker:** No Figma MCP server is connected in this Copilot session. The
  agent profiles grant `figma/*`, but no Figma tools were available to UX, so
  no draft file, frames or verified node exist.
- **Pending maintainer decision (asked in Copilot chat):** either connect the
  Figma MCP server (with write access to drafts) and resume, supply a Figma
  design for UX to verify in a connected session, or waive Gate 2 and accept
  the approved annotated wireframes in `design.md`.
- **Next action:** On resume, UX creates and verifies the Figma draft (or
  Triage records the waiver), then Architecture writes `architecture.md`.
