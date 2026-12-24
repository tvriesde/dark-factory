# Bowling Ball Game Architecture

## Status

**Architecture: ready** for the existing static prototype in `use-case/bowling-ball-game/`.

Source issue: none provided; request and update classification are recorded in `.factory/f10d86badf62/brief.md`. This architecture addresses the current bowling-game update and the requirements BBG-029–036 while preserving BBG-001–028. No blocker identified.

## Existing implementation and update boundaries

The page is already a self-contained HTML/CSS/JavaScript game. `index.html` supplies the lane, ten pin elements, ball, aim range and Roll Ball/New Game controls, scorecard, status, and game instructions. `game.js` owns game progression, pinfall animation, frame and scorecard updates, and reset behavior. `styles.css` owns the responsive layout and lane/pin/ball appearance. The ball and pins are decorative children of the lane; the lane currently has an accessible image label and the status uses a polite live region.

Change only these existing files:

- **`index.html`** — Remove the aim range and Roll Ball action from the required throw flow; keep New Game. Update instructions and ready status to describe clicking the ball, swiping upward, and releasing. Keep the existing lane, pins, scorecard, current-game display, and status structure. Provide a clear pointer hit target on the ball and retain accessible game information and focus treatment.
- **`game.js`** — Replace aim/button throw event wiring with a direct primary-pointer drag that starts only on the ready ball. Preserve the existing roll-resolution, pinfall, scoring, progress, animation, and reset logic; pass the valid swipe into that existing roll flow once.
- **`styles.css`** — Increase the lane's vertical play area at desktop and narrow breakpoints, keeping the ball and pins visible. Add drag affordance/feedback and disable browser drag-selection behavior on the ball target without changing unrelated visual styling.

No new files or assets are needed. Do not edit the implementation in this architecture stage.

## Interaction and state plan

Keep the game's current model as the source of truth: frame and roll position, standing pins, accumulated roll/frame data, scorecard totals, completion state, and any existing animation lock. Add only transient gesture state: whether a pointer drag is active, its pointer ID and start coordinates, and its latest lane-relative position/delta. Keep gesture and game phase separate so cancellation cannot advance bowling state.

1. In the ready phase, accept a primary `pointerdown` only when the target is the ball. Record its origin and capture that pointer so movement and release outside the ball still reach the active gesture. Ignore additional buttons/pointers.
2. During the drag, show the ball following the pointer (clamped to the lane play area) and provide an active cursor/visual affordance. Do not modify pins, roll/frame state, or score during movement.
3. On matching `pointerup`, clear gesture state and release capture. A sufficiently upward movement launches exactly one existing roll; use vertical travel only for the arcade throw strength if the existing roll resolver accepts it. Horizontal aiming is not part of this update. A click, insufficient travel, downward, or horizontal-only gesture restores the ready ball and reports “Swipe up to throw. Try again.” without consuming a roll.
4. Handle `pointercancel` and lost pointer capture as cancellation: clean up transient state and restore the ball without scoring. Ensure reset also clears any active gesture.
5. While a roll is animating or the game is complete, reject new drag starts. Preserve New Game availability and its existing complete reset behavior.

Use a modest upward-distance threshold to filter clicks; tune it against the ball's size and narrow-screen usability. Keep existing random/simulated pinfall and scoring rules: a valid gesture launches the current game simulation, not physical bowling physics. One release must schedule at most one roll.

## Sample data and preserved behavior

There is no external or persisted data. Keep the existing ten-pin arrangement and in-memory game state. For scoring review, use these known roll sequences as reference fixtures when exercising or inspecting the existing scoring logic:

- Perfect game: twelve strikes (`X` in frames 1–10 and two tenth-frame bonus strikes) => 300.
- All spares: `5,5` in each frame, with a final bonus `5` in frame 10 => 150.
- Open game: `3,4` in each of ten frames => 70.

These are verification references, not new UI controls or production sample content. Keep ten-frame progression, strike/spare bonuses, tenth-frame extra rolls and pin resets, scorecard totals, status feedback, game completion lockout, and New Game reset unchanged.

## Layout, accessibility, and safety constraints

- Make the lane visibly taller than its current rendering at the same viewport widths on desktop and narrow/mobile. Increase its existing CSS height/min-height at each applicable breakpoint rather than scaling the whole page; verify no lane child is clipped or covered. Keep the lane responsive to available width and preserve the existing stacking of game information and scorecard.
- The ball remains the direct mouse target; clearly communicate the gesture in visible instructions and ready/cancel status. Preserve high-contrast focus indication on New Game and the home link, and preserve the polite live status for roll results and reset.
- Keep pins and decorative lane markings hidden from assistive technology where they are decorative; retain textual frame/roll, pins standing, score, and result updates. Do not make decorative elements extra tab stops. The requested throw is mouse/pointer-driven; a separate keyboard or touch throw mode is not required by this scope.
- Use native Pointer Events and local CSS/JavaScript only. No backend, network calls, telemetry, persistence, build step, external packages, or remote assets. The game remains usable offline.
- No safety blocker applies to a local static mouse-drag prototype. The existing game may model a throw and pinfall locally; do not imply real-world physical control or connect it to external systems.

## Verification plan

Verify the exact acceptance path in a local static preview (repository instructions use `python -m http.server 8000 --bind 127.0.0.1` and `/use-case/bowling-ball-game/`); do not add a server or build dependency to the case.

| Path | Check |
| --- | --- |
| Initial and instructions (BBG-001, 020, 029) | Load/reload: frame 1, roll 1, ten pins and ready ball appear; visible copy describes click-ball, swipe-up, release. No aim slider or Roll Ball control remains as a required action. |
| Start targeting (BBG-030) | Press on ball to begin; press elsewhere and confirm there is no drag, throw, pinfall, or roll change. |
| Drag feedback and release (BBG-031, 032, 034) | Swipe upward from the ball; confirm visible tracking. Release over and outside the ball and confirm one roll resolves, game state advances once, and no dragging state remains. |
| Invalid/canceled gesture (BBG-033) | Click without enough upward travel, drag horizontally/downward, and cancel the pointer; confirm ball returns ready with understandable status and no pin/score/frame/roll changes. |
| Re-entry/lockout (BBG-035) | Attempt repeated presses during the roll animation and after completion; verify no overlapping animation, duplicate pinfall, or extra scoring roll. |
| Taller responsive lane (BBG-036) | At the same desktop and narrow/mobile viewport widths as the prior version, compare lane dimensions with the existing baseline; confirm visibly increased height and fully visible, usable ball and pins without horizontal overflow or inaccessible controls/scorecard. |
| Preserved lifecycle/scoring (BBG-002–028) | Play through frame transitions and a complete game; check standing-pin limits, second-roll pin eligibility, strike/spare/open progression, tenth-frame bonuses, totals, completion lockout, and New Game from both active and completed states. Compare scoring logic against the fixture sequences above where deterministic inspection is available. |
| Offline/static and accessibility (BBG-021–024) | Load without network; check status announcements, textual current game information, focus visibility/order, and narrow-screen access to New Game and scorecard. |

Tester should record which paths were exercised and any scoring scenarios that could not be forced through the random simulation. Architecture is a plan, not evidence that these checks have passed.
