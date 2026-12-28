# Bowling Ball Game Design

## Status and coverage

- **Source issue:** https://github.com/tvriesde/dark-factory/issues/49
- **Design status:** `design: ready`; `wireframe-fallback` (no approved Figma destination or Figma tool available). Verified Figma and human review were not requested.
- **Acceptance criteria:** BBG-001-031 and BBG-034-040 in `requirements.md`. BBG-032-033 are superseded; do not carry the old fixed 2D lane heights forward. Scoring sequences and offline operation remain implementation and verification responsibilities.
- **Open questions:** None requiring a maintainer decision. Exact rendering technology and physical simulation are for architecture; do not introduce strength or spin controls.

## Presentation

Retain the Pocket Arcade masthead, typography, muted green/paper controls, lane frame, notes and scorecard styling. Inside the frame, replace the flat lane with a bowler's standing viewpoint: a wooden lane narrowing toward a full triangular rack, gutters and surrounding alley surfaces, a dimensional ball in the foreground, and lighting/shadows that make ball, pins and depth legible. Keep the aim indicator visible over the lane. The ball travels and visibly rotates into depth toward the chosen direction before pinfall appears. Avoid a top-down or overhead view. Keep the ball and rack visible and the scene usable at both widths; do not impose the retired lane heights.

## Desktop layout (above 760px)

```text
+----------------------------------------------------------------------------------+
| POCKETARCADE                                             CLASSIC SERIES / 10PIN |
| Bowling.                             PLAYER 1 / FRAME 1 / ROLL 1   [A]          |
| +----------------------------------------------------------+  +---------------+ |
| | THE LANES                                                |  | HOW TO PLAY   | |
| |          wall / lights                                   |  | drag, release | |
| |                pins                                      |  | keyboard hints| |
| |              /      \      [B] receding lane + gutters   |  |               | |
| |             / target \                                   |  | CURRENT       | |
| |            /    ball  \                                  |  | player, frame | |
| +----------------------------------------------------------+  | pins, score   | |
| | Aim                          Aim: 50%                    |  +---------------+ |
| | [-----------------------o---------------------------]    |                    |
| | [ Roll Ball  ↗ ]                            [ New Game ] |                    |
| | Ready. Player 1, Frame 1, Roll 1.             [C]       |                    |
| +----------------------------------------------------------+                    |
| PLAYER 1 SCORECARD / TOTAL: —     frames 1 ... 10        [D]                    |
| PLAYER 2 SCORECARD / TOTAL: —     frames 1 ... 10                               |
+----------------------------------------------------------------------------------+
```

[A] Active player and frame/roll are visible as text, not color alone. [B] Lane is the mouse/touch interaction area. [C] Status communicates roll and turn changes. [D] Separate labeled scorecards show each player's frame marks and scores; Player 1 and Player 2 are always distinguishable. Use the existing main column and right-side notes layout.

## Narrow layout (760px and below)

```text
+--------------------------------+
| POCKETARCADE             10PIN |
| Bowling.                       |
| PLAYER 1 / FRAME 1 / ROLL 1 [A]|
| +----------------------------+ |
| | THE LANES                  | |
| |          pins              | |
| |        /      \            | |
| |       / target \       [B] | |
| |      /   ball   \          | |
| +----------------------------+ |
| Drag across the lane to aim,   |
| then release to roll.          |
| Aim                   Aim: 50% |
| [------------o--------------]  |
| [ Roll Ball  ↗              ]  |
| [ New Game                  ]  |
| Ready. Player 1, Frame 1,      |
| Roll 1.                  [C]   |
| PLAYER 1 SCORECARD / TOTAL: —   |
| 1 | 2 | 3 | 4 | 5             |
| 6 | 7 | 8 | 9 | 10        [D] |
| PLAYER 2 SCORECARD / TOTAL: —   |
| 1 | 2 | 3 | 4 | 5             |
| 6 | 7 | 8 | 9 | 10            |
| HOW TO PLAY / CURRENT          |
+--------------------------------+
```

Stack actions, scorecards and notes. Reuse the existing five-column scorecard wrap per player, retaining all ten frame numbers and three tenth-frame roll slots when earned. Keep the short drag instruction visible on narrow screens even if the longer notes are collapsed or hidden as today. All content is reachable by vertical scrolling; neither scorecard nor page requires horizontal scrolling. Do not rely on the side notes alone to identify the active player or game result.

## Controls, copy and behavior

- **Lane:** Visible instruction `Drag across the lane to aim, then release to roll.` Mouse or touch press and horizontal drag changes the target and synchronized Aim value without changing game state. Release starts exactly one roll; release outside uses the last valid lane aim. Pointer cancellation starts none. Ignore additional pointers and roll actions while resolving or after completion. Reset cancels any drag and pending animation/result.
- **Aim:** Visible label `Aim`, accessible name `Horizontal aim from left to right`, output `Aim: N%` (initially `Aim: 50%`). Range 0-100; changing it moves the target direction without rolling. The input is unavailable during resolution, after game completion and if graphics initialization fails.
- **Roll:** Visible and accessible name `Roll Ball` (the existing arrow is decorative). Starts one roll at the current aim. While resolving, show `Rolling…` and expose the unavailable state; at game end show `Game Complete`. Ignore activation in either state and on graphics failure. No force setting is needed.
- **New Game:** `New Game` immediately resets both players, rack, aim, scorecards, status and pending interactions, including during a roll; no confirmation. If graphics initialization has failed, resetting must not imply that graphics recovered or enable play.
- **Turn display:** `PLAYER 1` or `PLAYER 2`, `FRAME N`, `ROLL N`. The player retains the turn until their complete frame, including tenth-frame bonus rolls; then the next player's frame starts with the correct rack. Update the display on every handoff.
- **Status:** Use a polite live status, e.g. `Ready. Player 1, Frame 1, Roll 1.`, `Player 1 is rolling…`, `Player 1: 7 pins down. Frame 1, Roll 2.`, `Player 1: Strike! Player 2, Frame 1, Roll 1.` and `Player 1: Spare! Player 2, Frame 1, Roll 1.` Include the result, player and next turn/roll in comparable messages for gutter, open and tenth-frame bonus results. Use the actual counts and player names.
- **Scorecards:** Headings `Player 1 Scorecard` and `Player 2 Scorecard`; each names frames 1-10, recorded roll marks, resolved frame scores and its own `Total: N` or `Total: —` when no frame score is resolved. Use `X` for a strike, `/` for a spare, `–` for zero and `—` for an unresolved score; leave unrolled slots empty. Give symbols accessible text such as `strike`, `spare`, `zero pins` and `score pending`, with each frame and player identifiable. Bonuses and totals use only that player's rolls; do not show pending bonuses as resolved.
- **Result:** Once both players finish, show `Game complete. Player 1: N. Player 2: N. Player 1 wins.`, substituting `Player 2 wins.` or `It's a tie.` as appropriate. Show both final totals and keep `New Game` available.

## Keyboard, focus and accessible labels

Tab order remains wordmark (`Pocket Arcade home`), Aim range, Roll Ball, New Game; scorecards and the lane do not add tab stops. The native range supports arrow keys; buttons support Enter and Space. Provide visible focus indicators. Keep keyboard focus on the activating control during a roll and after keyboard reset; do not move focus on turn changes. When an unavailable focused control is retained in the tab order, communicate its unavailable state with `aria-disabled` and prevent its action, including value changes; repeated activation must not roll. Keep New Game reachable.

Give the lane an image-like accessible description reflecting state, e.g. `Bowling lane, Player 1, 10 pins standing, ball ready` or `Bowling lane, Player 1, ball rolling`. The range and button provide the keyboard alternative to direct manipulation. Associate each scorecard with its player heading and expose frame numbers, roll results, pending scores and totals in reading order. Announce roll results, handoffs, completion and graphics failure without forcing focus or repeatedly announcing the entire scorecard.

## States

- **Ready/reset:** Player 1, Frame 1, Roll 1; ten standing pins; Aim 50%; both scorecards empty with pending scores and no invented results. `Ready. Player 1, Frame 1, Roll 1.`
- **Aiming:** Target and percentage change together; no pinfall, score, turn or frame change. Cancellation leaves the game unrolled.
- **Rolling/resolution:** Lock aiming and further throws; animate the ball from the foreground to the rack before showing the recorded pinfall. Preserve remaining pins for another roll; at frame handoff and tenth-frame bonuses reset the rack only when the bowling rules require it. A reset prevents any late result from updating the new game.
- **No pinfall/validation:** Report `Player N: Gutter ball. 0 pins down.` with the next turn or roll; record zero normally. There is no separate form validation. Reject impossible pinfall and ignore repeated/unavailable throws rather than recording them.
- **Graphics failure:** In the game area, expose an accessible error: `The 3D game could not start. Check your browser's graphics support and reload the page.` Do not present an apparently playable blank lane or record rolls. Keep the error visible until graphics actually initialize; New Game is not a recovery claim.
- **Complete:** Only after both tenth frames and earned bonuses, show both totals and winner/tie; disable ordinary throws, retaining the scorecards and New Game.

## Verification handoff

This UX environment cannot run commands or browser checks. The verifying agent should check offline/local loading, graphics failure, desktop and narrow layouts, mouse/touch cancellation and outside release, keyboard/focus and accessible announcements, independent two-player scoring/turns including tenth-frame bonuses, and reset during drag and animation against `requirements.md`.
