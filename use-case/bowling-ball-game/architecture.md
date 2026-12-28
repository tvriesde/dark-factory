# Bowling Ball Game Architecture

## Status

**Architecture: ready** for the mouse/touch throw update in `use-case/bowling-ball-game/`.

- Source issue: not provided; the update is recorded in `.factory/2aa5c8c71880/brief.md` and `use-case/bowling-ball-game/sessions/issue-update.jsonl`.
- The missing issue URL remains an intake-reference gap, not an implementation blocker.
- Preserve the Pocket Arcade static prototype and all existing 10-pin behavior covered by BBG-001 through BBG-028.
- Add BBG-029 through BBG-033 without replacing the existing Aim range or Roll Ball control.

## Solution shape

Use only repository-relative HTML, CSS, and vanilla JavaScript:

- `index.html`: retain the semantic lane, controls, scorecard, and status; add discoverable mouse/touch instructions to the existing HOW TO PLAY area. The lane remains an image-like region and is not an additional tab stop.
- `styles.css`: add the exact lane-height breakpoints and pointer cursor/touch behavior. Adjust ball travel and target geometry so the full ball and rack remain inside the taller lane.
- `game.js`: add pointer drag state and pointer release-to-roll orchestration. Reuse the existing state model, scoring engine, roll timer, pin resolution, and reset path.

No backend, build tooling, package installation, persistence, telemetry, external asset, or network request is needed.

## Files to change

| File | Change |
|---|---|
| `use-case/bowling-ball-game/index.html` | Add `Mouse / Drag across the lane to aim, then release to roll` to the existing HOW TO PLAY list. Do not add a lane tab stop or remove existing controls. |
| `use-case/bowling-ball-game/styles.css` | Set desktop lane play area to 420px at `761px+`; 330px above 360px; 300px at `360px` and below. Remove stale 360px/270px lane-height rules. Add lane cursor states, `touch-action`, and ball/travel geometry for the final lane height. |
| `use-case/bowling-ball-game/game.js` | Synchronize pointer aim with the existing Aim range and target; add guarded press-drag-release events; capture aim at roll activation; cancel pointer state and timers on reset. |

No other implementation files are required. The existing verification and Markdown artifacts are not publication assets.

## Data model and state extensions

Keep the existing `state` object as the sole game-state source of truth. It already owns frame, roll, pin, scoring, aim, rolling, complete, status, and reset state.

Add only transient pointer fields outside or alongside the existing state:

```text
pointerDrag = {
  active: false,
  pointerId: null,
  capturedAim: 50
}
```

Do not store pointer position in the frame/score model. `capturedAim` must remain synchronized with `state.aim` during a valid lane drag.

Existing DOM and `rollBall()` behavior remains authoritative: pointer release calls the same roll guard and animation path as the Roll Ball button, using the synchronized aim. Changes made during a roll must not alter the already-captured roll.

## Pointer interaction

1. On `pointerdown` on `#lane`, ignore the event if `state.isRolling || state.isComplete || pointerDrag.active`.
2. Set the pointer ID and active drag state. Call `lane.setPointerCapture(pointerId)` when supported. Use a window-level `pointermove`/`pointerup` fallback or capture so release outside the lane is observed.
3. On `pointermove`, if the active pointer ID matches and the horizontal pointer position is within lane bounds, calculate:
   `aim = clamp(round((clientX - laneRect.left) / laneRect.width * 100), 0, 100)`.
   Update `state.aim`, `#aim.value`, `#aim-value`, and `#target.left` immediately. Pins, frame, score, and roll lock remain unchanged.
   If the pointer leaves the horizontal lane bounds, retain the last valid captured lane aim rather than changing it to 0 or 100.
4. Vertical movement has no effect.
5. On `pointerup`, only the active pointer ID may end the drag. Clear capture state before calling the existing `rollBall()` guard. A second pointer or repeated `pointerup` is ignored until the roll resolves.
6. `pointercancel` clears pointer state without starting a roll. Restart clears pointer state and any active pointer capture state and remains immediately usable.
7. Pointer input may be started by mouse or touch. CSS `touch-action: none` on the lane prevents browser pan from stealing the gesture. The lane cursor is `grab`; active dragging is `grabbing`.

The lane pointer enhancement does not alter range input behavior. Range `input` remains the source for target, value, and roll aim updates. All Roll Ball activation paths capture `state.aim` once and then guard against `isRolling` or `isComplete`.

## Lane and animation dimensions

| Viewport | Lane `.lane` height |
|---|---:|
| Width >= 761px | 420px |
| Width 361-760px | 330px |
| Width <= 360px | 300px |

Keep the existing lane frame/topline and pin rack positioning, and tune only geometry needed for visibility:

- Pins remain in the upper lane area and all rack elements stay inside the lane.
- Starting ball remains at the bottom; ball width/height remains 48px desktop and existing responsive scale may remain, provided it is fully visible.
- Target marker remains vertical and centered on the horizontal aim with no vertical drag effect.
- Ball travel keyframes end near the lane's pinfield, using a height-relative bottom value such as `calc(100% - 66px)` rather than the existing fixed `270px`; the `--target-x` and `--start-x` variables continue to control horizontal direction.
- Mobile overrides must not retain the existing 270px ball endpoint or 300px lane typo; the lane height and endpoint must match the 330px/300px breakpoints.

The 780ms roll lock and timer behavior remain unchanged. Reducing motion can retain the existing short `.12s` ball duration and zero pin transition.

## Existing behavior to preserve

- Standard 10-pin scoring and tenth-frame rack rules already implemented in `game.js` remain unchanged.
- Pinfall remains bounded by the standing rack and is recorded only after the existing animation timer resolves.
- Roll Ball remains a native button with `aria-disabled=true` and JavaScript guards while rolling or complete.
- New Game can reset during animation, cancel the roll timer and animation class, and restore ready state immediately.
- Range, Roll Ball, New Game, status live region, scorecard, score symbols, and frame/rack reset behavior remain intact.
- Local seed/pinfall approximation is retained; no new physics or network dependency is introduced.

## Accessibility and responsive constraints

- Tab order remains wordmark, Aim range, Roll Ball, New Game. The lane is not a tab stop.
- Lane remains `role="img"`; its label continues to report standing pins and game state and gains no pointer-only instructions.
- Pointer support has discoverability in the visible HOW TO PLAY text. Keyboard users can still aim with arrows and roll with Enter/Space.
- `aria-disabled=true` on unavailable Roll Ball remains; native button focus is not removed while it is unavailable.
- Pointer interaction must not steal focus or add a custom key handler.
- Status updates remain `role="status"` and `aria-live="polite"`.
- Mobile scorecard remains two rows of five; no horizontal page scrolling is introduced.
- Lane and controls use at least the existing 44px targets and fit within the 280px/360px/390px and desktop layouts.

## Sample data and verification seams

Reuse existing pure scoring functions and manual sequences:

- Perfect game: 12 strikes -> frame totals 30 and final score 300.
- All gutter: 20 zeroes -> ten zero frame totals and final score 0.
- Mixed example: `10,7,3,9,0,10,0,8,8,2,0,6,10,10,10,8,1` -> final score 167.

Pointer verification can use real browser mouse/touch events or browser automation:

- Dispatch pointerdown/mouse movement within `#lane`, inspect state via the existing DOM, and confirm the target and Aim output move while score/pins/frame do not change.
- Dispatch pointerup inside or outside the lane and confirm exactly one roll starts.
- Press and drag a second pointer or release repeatedly during the 780ms timer and confirm no second roll record.
- Dispatch pointerdown after completion and confirm no roll or pin/state mutation.
- Reset mid-drag or mid-animation and confirm pointer state, timer, ball, aim, pins, frame, and status reset.

No debug-only state or test-only API is required.

## Verification plan

Tester should verify at minimum:

1. **Desktop lane dimensions - BBG-032:** At 1280px and another width >=761px, computed lane `.lane` height is exactly 420px. Confirm pins, target, and ball remain inside its bounds and the desktop two-column layout has no overflow.
2. **Mobile lane dimensions - BBG-033:** At 390px, computed lane height is exactly 330px; at 360px and 280px, exactly 300px. Confirm controls and two-row scorecard remain visible without horizontal scrolling.
3. **Mouse drag - BBG-029:** Press-drag horizontally updates target and Aim continuously but not pins, frame, roll, score, or roll button. Vertical movement does not change aim. Range remains synchronized.
4. **Mouse release - BBG-030:** Release starts one roll at the final valid aim. Release outside the lane uses the last valid lane aim. Repeated release/additional pointerdown cannot add a second roll during resolution or after completion.
5. **Pointer lock/reset - BBG-027, 019:** Pointer press during rolling or final state is ignored. Restart mid-drag/mid-roll cancels timer and pointer state and restores 50%/ready/ten pins.
6. **Existing controls - BBG-031:** Range arrows, Enter/Space, and native button behavior preserve the existing aim-and-roll experience and 780ms lock.
7. **Accessibility/layout - BBG-001 through 022:** Lane label, status, focus order, reduced motion, and narrow layout remain usable.
8. **Regression scoring - BBG-006 through 018, 024 through 026:** Execute perfect, gutter, and mixed sequences through pure functions and/or UI; verify 300, 0, and 167 and standard tenth-frame behavior.
9. **Static delivery - BBG-023:** Open through the static preview and confirm only relative `index.html`, CSS, and JS load, with no build or external dependency.
10. **Repository result:** Verify `index.html`, `styles.css`, and `game.js` are updated and Markdown/hidden session files are excluded from Pages publication.

## Tradeoffs and blockers

- Horizontal press-drag-release is an additive pointer interaction, not a replacement for keyboard/touch alternatives.
- No gesture force or drag-speed model is introduced. Only horizontal position controls aim.
- Pointer movement outside the lane retains the last valid lane aim; it does not throw at an extrapolated position on release.
- A deterministic physics model is intentionally not added; the existing bounded pseudo-random pinfall remains.
- The source issue URL is unknown but is not a blocker.
- No remaining requirement is unsafe for a static prototype. No backend or external dependency is required or recommended.
