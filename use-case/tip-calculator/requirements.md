# Tip calculator — requirements

- **Source:** [tvriesde/dark-factory#36](https://github.com/tvriesde/dark-factory/issues/36), as captured in [brief.md](brief.md)
- **Status:** `ready` for UX and scope review. No blocking question.
- **Change type:** New use case. There is no existing calculator behavior or criterion ID to preserve; other use cases are unchanged.

## Actor, outcome and prerequisites

A diner uses the calculator on behalf of a group to find how much an equal share of a restaurant bill costs, including tip. The diner needs the bill amount, a choice of tip rate and the number of people sharing. No account or connection to an external service is required.

## Requested behavior and delivery constraints

- Accept a bill amount, one of three preset tip rates (10%, 15%, 20%) or a custom rate, and a people count.
- Show the tip amount, total including tip and amount per person. Recalculate on input edits and tip selection changes, without submission.
- Reject negative numbers and zero people with inline messages. Support the full workflow on mobile.
- From the brief: deliver a static, self-contained prototype at `use-case/tip-calculator/index.html`, with any assets local to the use-case directory. No build step, backend, network dependencies, secrets or real user data in repository artifacts. No optional maintainer pause or verified Figma gate was requested.

## Flows

- **Main:** Open the calculator, enter the bill amount, select a preset or enter a custom tip, and enter the number of people. Read the current tip, total and equal share; edit any input to see the new amounts immediately.
- **Custom tip:** Selecting Custom makes a percentage field available. Only the selected tip mode affects results; an empty or invalid custom value does not prevent calculation once a preset is selected.
- **Incomplete or invalid:** On first load or after clearing an active field, show nonnumeric result placeholders until all active inputs are valid. For nonblank invalid input, show a field-specific inline correction and suppress all three amounts so stale or partial results cannot be mistaken for current ones. Correcting the input clears the error and restores results immediately when the other active fields are valid.

## Business rules and assumptions

These details are prototype assumptions, not additional requests or maintainer decisions:

- Start with the bill blank, 15% selected and 1 person. The first switch to Custom starts with an empty custom field. Empty or whitespace-only fields are incomplete, not zero, and do not show an invalid-value error.
- Use USD for this prototype. Show monetary results with a dollar sign and exactly two decimal places. Bill and custom tip inputs accept nonnegative plain decimal values with up to two fractional digits using a decimal point (e.g. `12.5` or `12.50`); surrounding whitespace is ignored. Do not interpret letters, currency or percent symbols, grouping separators, exponent notation or nonfinite values as numbers. A zero-dollar bill and a 0% custom tip are valid; 100% is not a cap on the custom rate.
- People must be a positive whole number entered as digits (no fractional or decimal notation); one person is valid. Reject values that cannot be calculated reliably with an inline message rather than displaying an out-of-range or nonfinite result.
- Apply the selected percentage to the entire entered bill. Round the tip to the nearest cent, with an exact half cent rounded up. Add that rounded tip to the bill for the total. Divide the total by the people count and independently round the equal share to the nearest cent, again rounding exact half cents up.
- When the rounded share multiplied by the people count differs from the total, identify the share as approximate and explain briefly that the rounded shares may not add up to the total. Do not assign leftover cents to specific diners.

## Acceptance criteria

1. **AC-01 — Initial and incomplete state.** On first load, the bill is blank, 15% is selected and the people count is 1. Tip, total and amount per person have labeled nonnumeric placeholders, and the blank bill has no error. With valid results visible, clearing the bill, the people count or the active custom tip removes all three amounts immediately; restoring valid values brings them back without submitting.
2. **AC-02 — Presets and live updates.** With a bill of `100` and `2` people, selecting 10%, 15% and 20% shows tip / total / per person of `$10.00 / $110.00 / $55.00`, `$15.00 / $115.00 / $57.50` and `$20.00 / $120.00 / $60.00`, respectively. With 20% selected, editing the bill to `80` shows `$16.00 / $96.00 / $48.00`; editing the people count to `4` changes the share to `$24.00`. Updates occur while the edited field still has focus.
3. **AC-03 — Custom rate.** With a bill of `100` and `2` people, first selecting Custom exposes an empty labeled percentage field and clears the amounts. Typing `12.5` gives `$12.50 / $112.50 / $56.25` without leaving the field. Editing to `0` gives `$0.00 / $100.00 / $50.00`. If the custom value is then made invalid, selecting 15% removes its error from view and restores the preset results from AC-02.
4. **AC-04 — Invalid active inputs and recovery.** Starting from otherwise valid values, enter a negative bill, a negative custom tip in Custom mode, and a negative, zero or fractional people count, testing each independently. In each case a visible inline message identifies the offending field and explains what it accepts; no monetary results remain. Malformed nonblank input (e.g. `abc` where text can be entered) or excessive precision (e.g. `1.001` in the bill field) is not silently converted or rounded into a valid input. Correcting the offending entry removes its error and restores results when all active inputs are valid.
5. **AC-05 — Money and rounding.** A `0` bill with 15% and `1` person produces `$0.00` for all three amounts. A `0.05` bill at 10% with `2` people produces `$0.01 / $0.06 / $0.03`, with no approximation note. A `0.05` bill at 10% with `4` people shows a `$0.02` share and an approximation note. A `100` bill at 0% with `3` people shows `$0.00 / $100.00 / $33.33` and the note; changing to `4` people yields `$25.00` per person and removes the note.
6. **AC-06 — Mobile and accessible operation.** At a 320 CSS-pixel-wide portrait viewport, the diner can enter the inputs, select Custom or a preset, correct an error and read all three results without horizontal page scrolling or clipped controls, messages or amounts. At desktop width the same flow works using only a keyboard. Inputs and tip options have clear accessible names; inline errors are programmatically associated with the affected fields.
7. **AC-07 — Self-contained preview.** The entry point loads from a static preview and the complete calculation workflow works with external network access disabled, without a build step or backend.

## Out of scope and open questions

- Unequal or itemized splits, separate tax/discount calculations, assigning remainder cents, payment collection, saving or sharing calculations, currency selection, currency conversion and locale-specific input parsing.
- The brief did not specify currency or a remainder policy. The USD and approximate-share assumptions above are reviewable and do not block UX or scope review. No other material unknown prevents the handoff.
