# Bowling Ball Game Design

## Status

- **Design status:** `design: ready`
- **Source issue:** Not provided; the request is recorded in the triage brief and session update log.
- **Source request:** Change the bowling ball game so the ball is thrown with the mouse and increase the height of the track.
- **Maintainer review:** Not requested; no Figma source was provided.

## Acceptance criteria covered

- Taller lane: desktop lane play area is 420px at viewport widths of 761px and above; mobile is 330px above 360px and 300px at 360px and below (BBG-032, BBG-033).
- Press-drag-release mouse/touch throw: horizontal dragging changes the visible target while ready or between rolls and does not alter game state until release (BBG-029).
- Releasing starts exactly one roll and suppresses duplicate actions during animation or after completion (BBG-030).
- Existing Aim range and Roll Ball and New Game controls remain available and unchanged as keyboard and touch alternatives (BBG-031).
- Existing ready, roll, pinfall, scoring, reset, completion, and responsive behavior remains covered by BBG-001 through BBG-028.

## Desktop layout (761px and above)

```text
+--------------------------------------------------------------------------------------------------+
| POCKETARCADE                                         CLASSIC SERIES / 10PIN                     |
+--------------------------------------------------------------------------------------------------+
| Bowling.                                                    FRAME 1 [ROLL 1]                     |
|                                                                                                  |
| +----------------------------------------------------------------------------+  +--------------+
| | THE LANES                                              ● ● ●             |  | SIDE NOTES   |
| |                                                                            |  |              |
| |                              pins                                         |  | One more     |
| |                                                                            |  | roll?        |
| |                         420px lane                                        |  |              |
| |                                                                            |  | HOW TO PLAY  |
| |                                                                            |  | drag to aim  |
| |                                                                            |  | / release    |
| |                                aim target                                  |  |              |
| |                                                                            |  | CURRENT      |
| |                              ball                                          |  | ...          |
| +----------------------------------------------------------------------------+  +--------------+
| | Aim                                 Aim: 50%                                            |
| | [===========================●==============]                                              |
| | [ Roll Ball  ↗ ]                           [ New Game ]                                  |
| | Ready. Frame 1, Roll 1.                                                                  |
| +                                                                                                  |
| SCORECARD                                                                                        |
| 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10                                                         |
+--------------------------------------------------------------------------------------------------+
| MADE FOR THE IN-BETWEEN MOMENTS                         © POCKET ARCADE                       |
+--------------------------------------------------------------------------------------------------+
```

Keep the existing Pocket Arcade desktop grid and right-side notes column. The lane play area is 420px tall, with the lane frame and topline unchanged. The pins remain in the upper area, the starting ball remains at the bottom, and the whole ball and pinfield stay inside the lane bounds.

The side notes should add a mouse instruction where the existing HOW TO PLAY list fits, preserving the existing arrow-key, Enter/Space, and ten-frame hints:

- `Mouse` / `Drag across the lane to aim, then release to roll`
- `← →` / `Arrow keys to aim`
- `↵` / `Enter or Space to roll`
- `10` / `Ten frames. Go for the spare.`

## Narrow layout (760px and below)

```text
+--------------------------------+
| POCKETARCADE      10PIN        |
+--------------------------------+
| Bowling.             FRAME 1   |
|                      ROLL 1    |
+--------------------------------+
| THE LANES          ● ● ●       |
|                                |
|            pins                |
|                                |
|       330px lane               |
|       (300px at <=360px)       |
|                                |
|        aim target              |
|                                |
|           ball                 |
+--------------------------------+
| Aim          Aim: 50%          |
| [======●================]      |
| [ Roll Ball  ↗ ]               |
| [ New Game ]                   |
| Ready. Frame 1, Roll 1.         |
+--------------------------------+
| SCORECARD                      |
| 1 | 2 | 3 | 4 | 5 | 10         |
| 6 | 7 | 8 | 9 | extra         |
+--------------------------------+
```

At widths above 360px, the lane is 330px tall. At 360px and below, it is 300px tall. Stack the controls and keep the existing five-column scorecard on narrow layouts. Do not add horizontal page scrolling. The side notes become a compact section below the game; hide the HOW TO PLAY list at the existing 760px breakpoint as now, while leaving the lane, controls, status, and scorecard operable.

## Controls and exact copy

- **Lane / aiming area:** Press and drag horizontally to change the target; dragging vertically has no effect. Keep a pointer captured while dragging, clamp the horizontal target to 0-100%, and update the existing Aim range value and target marker continuously. The cursor can become a grab cursor while ready and a grabbing cursor while dragging.
- **Lane release:** Releasing the pointer starts one roll at the last captured horizontal aim. Releasing outside the lane uses the last valid lane aim. A second pointer or repeated release has no effect until the 780ms roll resolution completes.
- **Aim range:** Label: `Aim`; accessible label: `Horizontal aim from left to right`; output: `Aim: 50%`, updating to `Aim: N%`. It changes the visible target and captured roll aim but does not alter pins or frame state.
- **Roll Ball:** Exact copy: `Roll Ball ↗`; during the roll: `Rolling…`; at final completion: `Game Complete`. It remains available as a native button for keyboard and touch, but uses `aria-disabled="true"` and ignores activation while rolling or complete.
- **New Game:** Exact copy: `New Game`. It immediately clears the current game and returns to `Ready. Frame 1, Roll 1.` with Aim at 50%, ten standing pins, and an empty scorecard. It is also available during an active roll.
- **Status:** Keep the existing live status region and copy patterns: `Ready. Frame 1, Roll 1.`, `Rolling…`, strike/spare/open/gutter completion messages, and `Game complete. Final score: N`.
- **Lane label:** The lane is an image-like game region. Update its dynamic label to include the standing pin count and state, for example `Bowling lane, 10 pins standing, ball ready`; add the interaction instruction to the visible HOW TO PLAY copy rather than making lane pointer gestures the only discoverable method.

## Pointer behavior

1. A pointer press on the lane in a ready, between-roll, or final-state-not-complete state starts dragging.
2. Horizontal pointer movement updates Aim 0-100% and the target marker. Pins, frame, roll, score, and roll button remain unchanged during drag.
3. Pointer release starts exactly one roll from the last clamped lane aim.
4. If the pointer leaves the lane while pressed, continue tracking it and retain the last valid horizontal position; a release anywhere starts exactly one roll using that aim.
5. If the pointer is pressed during rolling or after final completion, ignore it. If the pointerup event is repeated or the lane receives a second pointer action, ignore it until resolution or reset.
6. Restart cancels an active roll timer and pointer-drag state and resets all target and ball visuals.

## Keyboard and focus order

On desktop and narrow layouts, the normal tab order remains:

1. `Pocket Arcade` wordmark link.
2. Aim range.
3. Roll Ball button.
4. New Game button.

The lane itself is not a tab stop because it is a direct-manipulation enhancement to the existing range and button controls. The Aim range retains native left/right or up/down arrow behavior; Roll Ball retains Enter and Space activation; New Game retains Enter and Space activation.

During rolling, focus stays on the activated control when it is keyboard-triggered. `aria-disabled="true"` communicates the unavailable state without removing keyboard focus. Repeated Enter or Space is ignored. After completion, Tab continues to New Game; after a reset, New Game retains focus if it was activated by keyboard. Pointer interaction does not move focus away from the user's existing position.

## States

- **Ready / empty:** Ten standing pins, Aim 50%, target at 50%, Frame 1/Roll 1, unresolved frame scores, current score `—`, and `Ready. Frame 1, Roll 1.`
- **Aiming:** Target marker and Aim output move horizontally; pins and frame state do not change. The range and lane gesture stay synchronized.
- **Rolling:** Status reads `Rolling…`, Roll Ball reads `Rolling…`, its `aria-disabled` state is true, and the ball animation observes the selected aim. Repeated activation is ignored.
- **Pinfall resolved:** Remaining pins update only after resolution; the status, frame/roll labels, scorecard, and current score update according to existing scoring rules.
- **Next roll / frame:** Reset the rack only as standard bowling rules require and retain or reset pins as the frame rules specify.
- **Error / invalid action:** There is no separate validation error. A pointer press outside a playable state or repeated roll action is ignored; impossible pinfall is not recorded.
- **Final success:** Roll Ball reads `Game Complete`, ordinary roll actions are ignored, the status names the final score, and New Game remains clearly available.
- **Restart:** Immediately return to ready state; cancel animation and timer state; reset aim, target, pins, frame, roll, marks, score, status, and pointer state.

## Open questions

- None. The mouse gesture is press-drag-release with no drag threshold or strength model, as specified by the requirements. Touch and mouse use the same pointer behavior; keyboard and range alternatives remain in place.
