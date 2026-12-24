# Developer handoff — bowling-ball-game

## Changed files

- `use-case/bowling-ball-game/game.js`: Roll Ball now uses `aria-disabled="true"` while rolling or after completion instead of the native `disabled` property. The existing `rollBall()` guard still prevents another roll while `state.isRolling` or `state.isComplete`. The button remains focusable, so setting unavailable state no longer drops keyboard focus to `body`.
- `use-case/bowling-ball-game/styles.css`: Apply the existing disabled visual treatment to `[aria-disabled="true"]` as well as native disabled buttons.

No HTML or verification artifact changed. No other behavior was intentionally changed.

## BBG-004 fix and evidence

The prior Tester report in `.factory/d8c14a970ebf/verification.md` documents the preview reproduction: keyboard-focus Roll Ball, press Enter, extend the 780ms timer to 5000ms, and observe `document.activeElement` is `BODY` while the button is natively disabled. The cause was native disabling the currently focused button.

The implementation now leaves that button enabled at the HTML/DOM level and exposes the unavailable state through `aria-disabled`; `rollBall()` continues to no-op if rolling or complete. Changing an ARIA attribute and button text does not remove its focusability, and the click guard preserves the repeated-action lock. The corresponding CSS retains the dimmed, not-allowed appearance.

I could not independently rerun the browser preview or the extended-timer reproduction in this runtime (no browser/preview control is available). Tester should repeat the same route and keyboard steps; during the extended animation, confirm `document.activeElement === document.querySelector('#roll-button')`, `aria-disabled="true"`, `document.querySelector('#roll-button').disabled === false`, and that repeated Enter/click activation does not add another roll. Confirm focus remains on the button after animation resolution as well.

## Run and verification

Run from the repository root with `python -m http.server 8000 --bind 127.0.0.1`, then open `http://127.0.0.1:8000/use-case/bowling-ball-game/`.

Artifact reads confirmed the targeted updates in `game.js` and `styles.css`, and confirmed `index.html` remains untouched. Browser behavior remains pending Tester confirmation. This is the single agreed behavior refinement for BBG-004; no scope or other agreed artifacts were changed.
