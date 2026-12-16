# Tip calculator — intake brief

- **Source:** [tvriesde/dark-factory#36](https://github.com/tvriesde/dark-factory/issues/36)
- **Classification:** New use case. No existing slug was supplied, no listed use case covers this workflow, and no open implementation PR for the issue was found at intake.
- **Slug:** `tip-calculator`
- **Stage:** Triage complete; ready for requirements.

## Request

Diners want to split a restaurant bill with friends, including tip, so each person knows what to pay. Accept a bill amount, a tip percentage (10%, 15%, 20%, or custom), and the number of people. Show the tip amount, total including tip, and amount per person, updating as inputs change without a submit step. Reject negative inputs and a people count of zero with inline messages. The workflow must work on mobile.

## Constraints and gates

- Keep the prototype static and self-contained under `use-case/tip-calculator/`, with `index.html` as its entry point. No build step, backend, network dependencies, secrets, or real user data in repository artifacts.
- Maintainer approval pause after scope and design review: not requested.
- Verified Figma before implementation: not required by intake.
- No separate maintainer decisions recorded. Neither unchecked option is an approval or a delivery verdict.

## Next action

The Business Analyst should use this brief to write `use-case/tip-calculator/requirements.md` with numbered acceptance criteria. Make the calculation, money formatting and rounding, valid people counts, and incomplete or invalid input behavior explicit; distinguish assumptions from intake requirements. Include session-log entries with the handoff. Requirements should precede UX and scope review.
