# Bowling Ball Game

## Status

- **Source issue:** [tvriesde/dark-factory#46](https://github.com/tvriesde/dark-factory/issues/46)
- **Design status:** `design: ready`
- **Scope:** Change the visible bowling ball to a clearly recognizable red while preserving the existing game, layout, and controls.
- **Acceptance criteria covered:** I46-AC1 through I46-AC7. Existing gameplay acceptance criteria remain unchanged.

## Design direction

Reuse the current Pocket Arcade lane and do not add any new control or badge. The ball keeps its existing size, shape, position, motion, and highlight/detail treatment. Only its main fill is changed to red, for example a medium-to-bright red body with a darker edge and existing highlight retained.

The shade should be unmistakably red and have sufficient contrast against the lane. No exact Pantone, finish, or red color code was specified; use the strongest consistent red already compatible with the existing palette if one is available.

## Desktop layout

At desktop widths, preserve the current two-column game page.

```text
+-----------------------------------------------------------------------+
| POCKET ARCADE                                   CLASSIC SERIES / 10PIN |
+-----------------------------------------+-----------------------------+
| A LITTLE BIT OF BOWLING                 | THE ORIGINAL TIME-KILLER    |
| Bowling.                                | One more                   |
|                                         | roll?                      |
| THE LANES                    [... ]     |                             |
|                                         | HOW TO PLAY                 |
|       [ten white pins]                  | [arrows] Arrow keys to aim  |
|                                         | [Enter] Enter or Space roll |
|            (red ball)                   | [10] Ten frames...          |
|                                         |                             |
| Aim: 50%                               | CURRENT                     |
| [----------o----------]                 | Frame 1 / Roll 1            |
| [ Roll Ball  ] [ New Game ]             | Pins standing: 10           |
| Ready. Frame 1, Roll 1.                | Current score: -            |
|                                         |                             |
| SCORECARD                               |                             |
| [Frame 1] [Frame 2] ... [Frame 10]      |                             |
+-----------------------------------------+-----------------------------+
```

The ball is visually red in the lane at the ready position. It remains red during aim movement, the roll animation, the at-rest position, and after New Game.

## Narrow layout

At narrow widths, preserve the existing single-column flow and stacking order. Do not resize or reposition the ball outside the existing responsive lane behavior.

```text
+--------------------------------+
| POCKET ARCADE  CLASSIC / 10PIN |
+--------------------------------+
| A LITTLE BIT OF BOWLING        |
| Bowling.                       |
| FRAME 1                         |
| ROLL 1                          |
|                                |
| THE LANES                      |
| [ lane with pins and red ball ]|
|                                |
| Aim: 50%                       |
| [----------o----------]         |
| [ Roll Ball ] [ New Game ]     |
| Ready. Frame 1, Roll 1.        |
|                                |
| SCORECARD                      |
| [frames 1 through 10]          |
|                                |
| HOW TO PLAY                    |
| Arrow keys to aim              |
| Enter or Space to roll         |
| Ten frames. Go for the spare. |
|                                |
| CURRENT                        |
| Frame 1 / Roll 1               |
| Pins standing: 10              |
| Current score: -               |
+--------------------------------+
```

## Controls and actions

- **Aim range:** Label `Aim`; exact copy `Aim: 50%` is updated from the existing range value. Range remains 0 through 100 inclusive. It changes aim only and does not change ball color or add validation.
- **Roll Ball:** Exact copy `Roll Ball` plus the existing decorative arrow. It starts the existing roll and the ball remains red throughout movement and rest.
- **New Game:** Exact copy `New Game`. It performs the existing reset and restores a red ball.
- **Keyboard:** Preserve the existing Left/Right arrow aiming and Enter/Space rolling behavior. No new keyboard binding is added.

## Focus and keyboard order

1. Pocket Arcade wordmark link
2. Aim range
3. Roll Ball button
4. New Game button

The lane and decorative pin/ball elements remain outside the Tab order. Preserve native visible focus styling for links, range input, and buttons. Do not trap focus or move focus automatically after a roll or reset. The existing `game-status` live region remains the source of status announcements.

## Accessible labels

- Lane image label: include that the ball is red, while retaining the existing pin/state context, for example `Red bowling ball ready; 10 pins standing`.
- Aim range: retain `Horizontal aim from left to right` and keep `Aim` as the visible label.
- Roll Ball: retain `Roll Ball` as the button name.
- New Game: retain `New Game` as the button name.
- The ball remains `aria-hidden=true` because the lane image provides the state description.
- Do not announce a separate “ball color changed” message; the color is visual presentation, not an action result.

## States

- **Initial/empty:** The visible body is red, all ten pins remain standing, score remains the existing initial value, and status is `Ready. Frame 1, Roll 1.`.
- **Aiming:** The ball stays red while the aim marker and existing lane target respond to the range or arrow keys.
- **Rolling:** The ball stays red through the full movement animation.
- **At rest:** The ball stays red after impact and any existing reset-to-ready movement.
- **New Game:** A red ball is restored with the existing frame, roll, pin, score, and status reset.
- **Terminal/completed:** No new message or presentation is introduced. The existing completion/no-pins state remains unchanged and the ball remains red if visible.

## Validation and errors

There is no validation, form submit, loading state, or network error added by this change. The existing 0–100 aim bounds remain browser-native. If local CSS or assets are unavailable, the ball has no new fallback dependency or remote asset; existing page behavior is not changed beyond the requested local style update.

## Out of scope

No changes to ball size or shape, lane, pins, controls, physics, scoring, focus order, responsive breakpoints, reset behavior, or terminal behavior. No ball-color picker or other settings UI.

## Open questions

- None. The maintainer did not request approval or Figma, and the issue allows a clearly recognizable red with no exact shade required.
