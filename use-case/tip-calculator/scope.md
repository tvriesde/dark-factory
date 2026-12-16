# Tip calculator — scope review

- **Source:** [tvriesde/dark-factory#36](https://github.com/tvriesde/dark-factory/issues/36)
- **Scope decision:** `ready` for architecture. [Brief](brief.md), [requirements](requirements.md), and [design](design.md) agree on a single equal-split workflow. The annotated wireframes cover the required states and responsive interactions. No material maintainer decision is needed at this stage.
- **Gates:** The intake did not request a maintainer approval pause or verified Figma. The design status is `wireframe-fallback`; use the annotated wireframes as the design handoff. This is a scope decision, not delivery approval.
- **Delivery verdict:** Pending delivery review. No implementation or verification evidence was reviewed at this stage.

## User outcome and smallest valuable scope

A diner can enter a restaurant bill, pick 10%, 15%, 20%, or a custom tip, and enter the number of people to see the current tip, total with tip, and equal amount per person. Deliver this on one static page that works on a phone and updates without submission. Help diners correct invalid active inputs inline instead of leaving outdated amounts on screen.

## Must-have acceptance criteria

All seven criteria in [requirements.md](requirements.md) are in scope; that file defines the acceptance tests.

| ID | Required behavior |
| --- | --- |
| AC-01 | Start with a blank bill, 15% selected and one person; show labeled placeholders while an active field is blank and restore amounts as soon as inputs are valid. |
| AC-02 | Support all three presets and recalculate all amounts on edits and selection changes without blur or submit. |
| AC-03 | Support a custom decimal rate, including zero; an inactive custom draft or error must not affect preset results. |
| AC-04 | Reject negative, zero-people, fractional-people and other invalid active values as specified, with field-specific inline corrections and no stale amounts. Recover immediately on correction. |
| AC-05 | Display USD amounts to two decimals. Round the tip half-up before adding it to the bill, then round the equal share half-up. Flag a rounded share as approximate when the rounded shares do not sum to the total. |
| AC-06 | Complete the flow at 320 CSS px without clipping or horizontal page scrolling and at desktop width with a keyboard; expose accessible names and associate errors with fields. |
| AC-07 | Deliver `use-case/tip-calculator/index.html` and any local assets as a self-contained static preview that needs no build step, backend, or external network. |

## Exclusions and tradeoffs

- Equal shares only. No itemized or unequal splits, separate tax or discount calculations, assignment of leftover cents, or payment collection. The approximation note makes the rounding discrepancy visible without deciding who pays an extra cent.
- Use USD and plain decimal-point input as prototype assumptions; no currency selection, conversion, or locale-specific parsing. A valid zero bill or zero custom tip is distinct from missing input. Do not add an arbitrary 100% tip cap; reject amounts that cannot be calculated reliably using the specified inline feedback.
- No accounts, saved history, sharing, backend, or remote assets. Keeping the workflow local makes it usable offline and avoids storing diner data.

## Handoff and delivery review

Architecture should plan from [requirements.md](requirements.md) and [design.md](design.md), preserving all must-haves. At delivery review, compare the actual changed files and design status against this scope and require a passing `verification.md` with evidence for all seven criteria, especially live updates, invalid-input recovery, rounding, mobile and keyboard operation, and the offline core flow. Hold if any must-have is unmet, verification is non-passing, or core-flow evidence is missing.
