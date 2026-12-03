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

Recorded 2026-12-03 for issue #30, from the maintainer in Copilot chat at the
Figma blocker checkpoint (commit `1b330f5`):

5. Gate 2 (verified Figma design before implementation) is waived for this
   run. The approved annotated wireframes in `design.md` are the design of
   record. The maintainer will add a Figma design later; it is not required
   for delivery.

## Current stage and next action

- **Stage:** Delivery for issue #30. Tester verdict `pass` (`verification.md`,
  hashes of `index.html`, `styles.css`, `app.js` confirmed unchanged by
  Triage); PM verdict `ship` (`scope.md` §9); UX accepted the implementation
  deviations (`design.md` §13).
- **Known outside this case:** the Pages deploy on `main` already fails
  because `use-case/scientific-calculator/` has no `index.html`. This change
  doesn't cause it, and it isn't in scope.
- **Follow-ups:** D1 (AC-45 fold with the JPEG transparency notice), Figma
  design, CSS comment fix, real-device and screen reader checks.
- **Next action:** Deployment opens the delivery PR into `main` for
  maintainer review.
