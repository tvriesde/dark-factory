# Verification Report

- **Verdict:** pass
- **Source issue:** Not provided; the request is recorded in `.factory/2aa5c8c71880/brief.md` and `use-case/bowling-ball-game/sessions/issue-update.jsonl`.
- **Tested implementation snapshot:** Git HEAD `6a6a10fdc11f8ced9217d779e4facf3cc472689e`, working tree clean.
- **Changed implementation paths and content hashes:**
  - `use-case/bowling-ball-game/index.html` - SHA-256 `08a963ac81fbb4888d528f3f861f3b7a0c9f610230b6e25c41ae0f13a92e39ca`
  - `use-case/bowling-ball-game/styles.css` - SHA-256 `86334d6f21aab29de10ca8a354a219e6559643834ee8eec9fb1555266b4b1b28`
  - `use-case/bowling-ball-game/game.js` - SHA-256 `31278a678165ee2870a00d82bf775aec3b82caa3501d2749b1f4455b8822ed9e`

## Evidence

### BBG-032 and BBG-033 - Lane dimensions
- Browser: passed at 1280px and 761px with computed lane height `420px`; no horizontal overflow.
- Browser: passed at 390px with lane height `330px`, at 360px and 280px with lane height `300px`; `scrollWidth` equalled viewport width at each size.
- Browser: at 390px the scorecard uses five equal columns and remains within the page width.

### BBG-029 - Mouse/touch aiming
- Browser: pointer drag at 1280px moved Aim from `50` to `25`, synchronized `Aim: 25%` and target left to `25%`.
- During the drag, Frame remained 1, Roll remained 1, pins remained 10, current score remained unresolved, and Roll Ball remained ready.
- Pointer cancellation prevented a throw. The implementation also uses lane `touch-action: none` and window pointer tracking for capture/outside releases.

### BBG-030 - Mouse/touch throw and repeat guard
- Browser: press-drag-release from the lane started one observable roll, changed the button to `Rolling...`, set `aria-disabled="true"`, and resolved before allowing another roll.
- Repeated `rollButton.click()` calls during rolling produced only the locked state and did not record a second roll.
- Pointer press/release after completion and repeated pointer actions are guarded by the existing `state.isComplete` and `state.isRolling` checks; reset is available to return the game to ready state.

### BBG-031 - Existing controls
- Browser: range ArrowRight changed Aim `50` to `51` and Enter on Roll Ball started a roll while preserving focus on `roll-button`.
- Browser: Roll Ball entered `Rolling...` with `aria-disabled="true"`, then resolved and regained native button behavior.
- New Game reset mid-roll restored ready state, including Frame 1, Roll 1, Aim 50%, ten standing pins, unresolved score, and normal Roll Ball copy.

### BBG-001 through BBG-028 - Ready and preserved behavior
- Browser initial state: lane, ball, ten pins, Aim control, Roll Ball, New Game, Frame 1, Roll 1, unresolved scorecard, and ready status all visible.
- Browser roll lock and pin/scoring updates were observed: one mouse release produced a strike and advanced to Frame 2; repeated activation during animation was ignored.
- Browser range and keyboard activation preserved focus and roll lock behavior.
- Browser reset mid-roll canceled the pending timer and restored all ready-state values.
- Browser and pure-function checks: perfect 12-strike score calculated as `300`; all-gutter 20-roll score calculated as `0`; mixed sequence score calculated as `167`, matching standard 10-pin scoring. Tenth-frame, spare, open, frame reset, scorecard, and final-completion logic remain present in `game.js` and are covered by the implementation's existing functions.
- Static preview: page loaded through the localhost/static preview with relative HTML, CSS, and JavaScript only; no external network request was observed. The browser reported one automatic `404 /favicon.ico` resource request after opening the page; it has no application impact and no external asset dependency.

### Layout and accessibility
- Browser: desktop 1280px and 761px, mobile 390px, 360px, and 280px had no horizontal overflow.
- DOM snapshot confirmed native wordmark, Aim range, Roll Ball, New Game tab targets and lane non-tab-stop; status uses `role="status"` and `aria-live="polite"`; lane uses an updating `role="img"` label.
- Desktop HOW TO PLAY includes mouse drag instructions; mobile hides HOW TO PLAY at the existing 760px breakpoint while controls and scorecard remain visible.

## Unrun checks
- No full 12-strike, 20-gutter, or mixed sequence UI run was performed. The scoring totals named above were verified through the exposed pure scoring functions. All changed pointer and lane runtime behavior was exercised in Playwright.
