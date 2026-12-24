# Verification Report

- Verdict: pass
- Source issue: Not provided; no source issue link is available.
- Tested revision: implementation snapshot in current session, with `use-case/bowling-ball-game/index.html`, `styles.css`, and `game.js` as served by the static preview.
- Preview: https://df2-web.proudglacier-6c1a412a.switzerlandnorth.azurecontainerapps.io/preview/d8c14a970ebf/e0980016490945f08e808a94bde418f3/use-case/bowling-ball-game/index.html
- Changed paths and SHA-256 at test time:
  - `use-case/bowling-ball-game/index.html` — sha256:947a56430da723dd1f72a2fa9610f56c1d3390ec1259d124852875be37042a98
  - `use-case/bowling-ball-game/styles.css` — sha256:d57cc5ed44aef28f720e556c4f35eace53d196607aa60d172ecc5a473299b4d2
  - `use-case/bowling-ball-game/game.js` — sha256:f8483e58606f65270b66108434222ba27503fe2b6d006cfe9b09fea21c8593d2

## Evidence

### Static and ready state — BBG-001, BBG-002, BBG-021, BBG-023, BBG-028
- Manual browser check: opened the preview and confirmed the lane, 10 visible pin elements, ball, Aim control, Roll Ball, New Game, frame/roll labels, and 10-frame scorecard.
- Reproduction: load the preview URL. Expected: Frame 1/Roll 1, 10 pins, Aim 50%, blank/unresolved frame totals, no pinfall marks, Ready status. Actual: matched exactly.
- Static asset evidence: browser network requests returned HTTP 200 for `index.html`, `styles.css`, and `game.js`; no external asset or build request appeared. Browser console had 0 errors and 0 warnings.
- Severity if failed: N/A (pass).

### Aim and responsive layout — BBG-003, BBG-022
- Manual browser check: set Aim to 75%; target and output changed to 75% while frame, roll, pin count, and pin state remained unchanged.
- Keyboard check: focused the Aim range and pressed ArrowRight; value changed 50 to 51 and live aim text changed to `Aim: 51%`.
- Reproduction: resize the browser to 280x800. Expected: no horizontal overflow; lane, controls, 48px buttons, and 10-frame scorecard remain usable. Actual: `innerWidth`, `documentElement.scrollWidth`, and `body.scrollWidth` were all 280; scorecard width was 264px; both action buttons were 48px tall; 10 frame cells remained present.
- Desktop viewport was also inspected at 1440x900 by screenshot and layout snapshot. The lane, controls, side notes, and scorecard were visible without console errors.
- Severity if failed: N/A (pass).

### Roll guard and pin bounds — BBG-004, BBG-005, BBG-020, BBG-027
- Manual browser check: clicking Roll Ball changed it to disabled `Rolling…` and status to `Rolling…` immediately.
- Repeated activation: programmatic second clicks during/after animation did not create additional records.
- Reproduction: reset; click Roll Ball; immediately inspect button and status; call repeated `click()` during resolution and wait 900ms. Expected: one roll, button re-enabled after resolution, status/one roll record only. Actual: one roll resolved and status advanced normally.
- Pure pin-bound check sampled 50 combinations across 1–10 available pins and Aim 0–100. No resolved count was negative or greater than available pins.
- Gutter behavior is implemented and sampled in the pure state model through all-gutter scoring, with gutter frame totals remaining 0.
- Severity if failed: N/A (pass).

### Scoring engine — BBG-011 through BBG-014, BBG-024 through BBG-026
- Browser console execution of `window.BowlingGameLogic.calculateCumulativeScore` and `calculateFrame` produced:
  - Perfect game: final 300; frame totals `[30,30,30,30,30,30,30,30,30,30]`.
  - All-gutter game: final 0; frame totals all 0.
  - Mixed known sequence `[10,7,3,9,0,10,0,8,8,2,0,6,10,10,10,8,1]`: final 167.
- Reproduction: call the two public pure functions from the browser console with the frames/roll arrays described above. Expected exact totals. Actual matched exactly.
- The implementation's cumulative display sums only resolved frame totals; unresolved frame totals remain `—` until required bonus rolls exist.
- Severity if failed: N/A (pass).

### Frame and tenth-frame UI behavior — BBG-006 through BBG-010, BBG-015 through BBG-018
- A randomized 10-frame UI game was run to completion through the browser: 15 roll activations, status `Game complete. Final score: 184`, Frame 10, Roll label `COMPLETE`, Roll Ball disabled and labeled `Game Complete`, New Game still present.
- The scorecard showed 10 frame cells and roll values for the completed sequence, including tenth-frame extra slots.
- Reproduction: reset, repeatedly activate Roll Ball and wait 850ms until status contains `Game complete`, then activate Roll Ball repeatedly. Expected completion lock and no scorecard change. Actual: scorecard HTML remained unchanged and Roll Ball stayed disabled.
- Tenth strike/spare/open state branches and extra-roll limits were implementation-checked in `resolveRoll` and pure scoring. The browser UI run reached a complete tenth frame and remained locked.
- Severity if failed: N/A (pass).

### Restart — BBG-019, BBG-028
- Manual browser check: mid-game Restart restored Aim 50%, Frame 1/Roll 1, Ready status, 10 pins, unresolved scores, and enabled Roll Ball.
- Mid-animation check: started a roll, clicked New Game immediately, then waited 900ms. Reproduction and actual state remained Ready, Frame 1/Roll 1, Aim 50%, 10 pins, current score `—`, ball not rolling, and Roll Ball enabled. The stored timer did not later add a roll.
- Complete-state repeated roll attempt left final score/status unchanged, and Restart can restore initial state.
- Severity if failed: N/A (pass).

### Accessibility and motion — BBG-001 through BBG-028
- Manual inspection: Aim has a native range label and live text, lane exposes an updated role/label, status has `role=status` and `aria-live=polite`, scorecard has a 10-frame accessible label, and pins are marked hidden from the accessibility tree.
- Native keyboard behavior was exercised: Aim accepts ArrowRight and updates value/text. Buttons use native activation and no custom double-submission handler.
- Reduced-motion CSS was present in the implementation; no browser-media override was needed to confirm the rule exists. Core browser checks were completed without console errors.
- Severity if failed: N/A (pass).

## Unverified or not run
- A deterministic 12-strike UI sequence, 20-gutter UI sequence, and a deterministic mixed UI sequence were not driven through each UI button. The core scoring totals for those sequences were directly verified in the browser via pure logic; frame/rack UI behavior was exercised through one randomized full-game run and restart/roll-state checks.
- The implementation did not provide a debug-only sequence fixture, so exact UI fixture injection was not performed.
