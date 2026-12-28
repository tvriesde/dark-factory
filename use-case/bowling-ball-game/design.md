# Bowling Ball Game Design

## Status and coverage

- **Source issue:** https://github.com/tvriesde/dark-factory/issues/51
- **Design status:** `design: ready`; annotated wireframe fallback. No human review or verified Figma is requested.
- **Acceptance criteria:** BBG-041–044 in `requirements.md`, alongside the existing BBG-001–031 and BBG-034–040 design coverage. BBG-032–033 remain superseded; responsive behavior is covered by BBG-022.
- **Open questions:** None. No separate pin selector or new control is needed; retain the existing horizontal aim and roll interaction.

## Presentation

Retain the Pocket Arcade masthead, typography, muted green/paper controls, lane frame, notes and scorecard styling. Keep the existing bowler's-eye perspective, dimensional ball and rack, gutters, lane depth and lighting/shading. Use the existing aim guide to make the ball's path toward the rack legible. On impact, show the contacted pin(s) tip and settle individually; pins outside the visible contact chain stay upright. Keep the whole rack readable before and after the throw, so partial pinfall is apparent without relying on score symbols alone. Do not add pin-selection UI, extra controls, or a photorealistic-physics promise.

## Desktop layout (above 760px)

```text
+----------------------------------------------------------------------------------+
| POCKETARCADE                                             CLASSIC SERIES / 10PIN |
| Bowling.                             PLAYER 1 / FRAME 1 / ROLL 1                  |
| +----------------------------------------------------------+  +---------------+ |
| | THE LANES                                                |  | HOW TO PLAY   | |
| |                                                          |  | drag, release | |
| |                   7  8  9 10                             |  | keyboard hints| |
| |                    4  5  6       [A] full rack            |  |               | |
| |                     2  3                                  |  | CURRENT       | |
| |                      1                                    |  | player, pins  | |
| |                     /                                     |  | and score     | |
| |               ball / path                                 |  +---------------+ |
| +----------------------------------------------------------+                    |
| | Aim                          Aim: 50%                                      |
| | [-----------------------o---------------------------]                       |
| | [ Roll Ball  ↗ ]                            [ New Game ]                    |
| | Player 1: 1 pin down. Frame 1, Roll 2.                     [B]              |
| +------------------------------------------------------------------------------+
| PLAYER 1 SCORECARD / TOTAL: —     frames 1 ... 10                              |
| PLAYER 2 SCORECARD / TOTAL: —     frames 1 ... 10                              |
+----------------------------------------------------------------------------------+
```

[A] Show a full triangular rack in the ready state. During/after impact, animate only pins in the ball/pin contact chain; leave unaffected pins standing in their original positions. [B] Report the actual roll count and next turn/roll in the existing status area. Keep the aim range, Roll Ball, New Game and both scorecards in the existing main column/right-side notes layout.

## Narrow layout (760px and below)

```text
+--------------------------------+
| POCKETARCADE             10PIN |
| Bowling.                       |
| PLAYER 1 / FRAME 1 / ROLL 2    |
| +----------------------------+ |
| | THE LANES                  | |
| |          7 8 9 10          | |
| |           4 5 6            | |
| |            2 3             | |
| |             1              | |
| |           /                 | |
| |    ball / path        [A]   | |
| +----------------------------+ |
| Drag across the lane to aim,   |
| then release to roll.          |
| Aim                   Aim: 50% |
| [------------o--------------]  |
| [ Roll Ball                  ] |
| [ New Game                   ] |
| Player 1: 1 pin down.          |
| Frame 1, Roll 2.          [B]  |
| PLAYER 1 SCORECARD / TOTAL: —   |
| 1 | 2 | 3 | 4 | 5             |
| 6 | 7 | 8 | 9 | 10            |
| PLAYER 2 SCORECARD / TOTAL: —   |
| ...                            |
| HOW TO PLAY / CURRENT          |
+--------------------------------+
```

[A] Retain a readable whole rack and visible standing/fallen difference at narrow widths; do not make pinfall distinctions color-only. [B] Keep the concise drag instruction and live status visible. Stack controls and scorecards as today, preserve all ten frame numbers and tenth-frame roll slots, and allow vertical scrolling without horizontal page scroll.

## Controls, exact copy and behavior

- **Lane:** Keep `Drag across the lane to aim, then release to roll.` Mouse/touch horizontal drag changes the target and synchronized aim value, not game state. Release starts one roll; outside release uses the last valid aim; cancellation throws nothing. The guide indicates the path across the lane toward the rack. It is not a pin selector. Ignore extra pointers and actions during resolution or after completion. Reset cancels an active drag and pending animation/result.
- **Aim:** Visible label `Aim`, accessible name `Horizontal aim from left to right`, output `Aim: N%` (initially `Aim: 50%`). Range 0–100; changing it changes the aim direction, without changing pinfall or score. Keep the existing range as the keyboard alternative. Lock it during resolution, after completion and on graphics failure.
- **Roll:** Visible and accessible name `Roll Ball` (arrow is decorative). Starts one roll at current aim. During resolution show `Rolling…`; at completion show `Game Complete`. Prevent duplicate rolls until the ball and pinfall animation finish. On graphics failure, do not allow play.
- **New Game:** Exact label `New Game`. Immediately resets both players, rack, aim, scorecards, status and pending interactions without confirmation, including during an animation. If graphics initialization failed, reset must not imply graphics recovered or enable play.
- **Turn display:** Keep `PLAYER N`, `FRAME N`, `ROLL N`, updated on every handoff. Keep the existing `CURRENT` summary and `Pins standing: N` synchronized with the currently displayed rack.
- **Status:** Use the existing polite live status, with actual count/player and next turn or roll. Examples: `Ready. Player 1, Frame 1, Roll 1.`, `Player 1 is rolling…`, `Player 1: 1 pin down. Frame 1, Roll 2.`, `Player 1: 7 pins down. Player 2, Frame 1, Roll 1.`, and `Player 1: Gutter ball. 0 pins down. Player 1, Frame 1, Roll 2.` Use `Strike!` only when all ten fall on the first roll; use `Spare!` when the remaining pins fall on the second roll. A zero result is reported as zero, not as a visually implied pin hit.
- **Scorecards:** Preserve `Player 1 Scorecard` and `Player 2 Scorecard`, frames 1–10, per-roll marks and resolved scores, with `Total: N` or `Total: —`. The recorded count, frame/roll state and visible rack must agree. Keep the existing accessible descriptions for strike, spare, zero pins and pending score; identify player and frame in reading order.

## Keyboard, focus and accessible labels

Keep the existing tab order: `Pocket Arcade home`, Aim range, Roll Ball, New Game; lane and pins are not additional tab stops. Range arrow keys adjust aim; buttons activate with Enter or Space. Preserve visible focus indicators. Keep focus on the activating control through a throw and after reset; do not move focus on turn changes. Retain unavailable state semantics and prevent action/value changes during locked states while keeping New Game reachable.

Keep the lane's image-like accessible description synchronized to state, for example `Bowling lane, Player 1, 10 pins standing, ball ready` and `Bowling lane, Player 1, 9 pins standing, ball rolling`. Announce result, player, pin count and turn/roll through the existing polite status without moving focus or repeatedly announcing the scorecards. Fallen-versus-standing pins must be visually distinguishable without color alone; scorecard marks retain their text alternatives.

## States

- **Ready/reset:** Player 1, Frame 1, Roll 1; ten upright pins, Aim 50%, both scorecards empty and no fabricated result. `Ready. Player 1, Frame 1, Roll 1.`
- **Aiming:** Guide and aim value track together; pins, score and turn do not change. Pointer cancellation does not throw.
- **Rolling:** Lock aim and further throws. Show the ball traveling along the selected guide toward the rack before resolving contact. Keep standing pins visible until impact.
- **Impact and result:** Animate each affected pin from upright to fallen as the ball/pin contacts occur. Any pin-to-pin chain is visibly connected in time to the impact. Pins outside that chain remain upright. Keep the resolved rack visible through the result, then update the roll mark/count, status and turn together; do not finalize early or change unrelated pins. A later roll targets only the remaining rack.
- **No pinfall:** No pin animates/falls; show `Gutter ball. 0 pins down.` with the next roll or turn. Record zero and continue by the normal frame rules.
- **Partial pinfall / validation:** Show only pins contacted directly or in the visible collision chain falling, and record exactly that number. Keep all other pins standing for the next eligible roll. Show `Strike!` only when all ten fall on the first roll. No form-validation state applies; reject impossible pinfall and ignore unavailable/repeated actions rather than recording them.
- **Graphics failure:** Show the existing accessible error in the game area: `The 3D game could not start. Check your browser's graphics support and reload the page.` Do not show a blank playable scene or record rolls. New Game is not a recovery claim.
- **Complete:** Only after both players complete the tenth frame and earned bonuses, show both final totals and the winner/tie. Disable ordinary throws; retain scorecards and New Game.

## Verification handoff

No command or browser checks could be run in this UX environment. The verifying agent should check BBG-041–044 directly: aim at an individual standing pin; verify affected pins animate and unrelated pins stay upright; exercise partial and zero pinfall; verify strike validation and that visible rack, roll mark/count and next eligible roll agree. Also recheck the inherited responsive layout, keyboard/focus/announcements, reset during animation and graphics failure against `requirements.md`.
