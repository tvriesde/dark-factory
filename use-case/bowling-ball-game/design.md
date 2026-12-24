# Bowling Ball Game

- **Source issue:** Not provided; no source issue link is available in the session brief.
- **Design status:** `design: ready` — no maintainer/Figma review was requested, so this is a ready wireframe fallback.
- **Scope:** Standard 10-pin, single-player HTML game. The interface covers acceptance criteria BBG-001 through BBG-028: lane and pin state, aiming and rolling, frame and roll state, frame-by-frame scoring, restart, tenth-frame rules, final state, gutter balls, and responsive/static use.

## Existing pattern reuse

Follow the Pocket Arcade catalog pattern: masthead, concise game heading, one primary play column, a small instructional side column on wide screens, and a compact mobile stack. Use only local HTML/CSS/JavaScript. Do not introduce accounts, networking, persistence, sound, or additional settings.

## Desktop wireframe

```text
+----------------------------------------------------------------------------------+
| POCKET ARCADE                                            CLASSIC SERIES / 10PIN |
+----------------------------------------------------------------------------------+
| A little bit of bowling                                                        |
| Bowling.                                                          FRAME 1  ROLL 1 |
|                                                                                 |
| +-----------------------------------------------+  +---------------------------+
| |  LANE                                         |  | THE ORIGINAL TIME-KILLER  |
| |                                               |  |                           |
| |                 [1][2][3][4]                  |  | ONE MORE ROLL?            |
| |                   [5][6][7]                  |  | Aim across the lane and    |
| |                     [8][9][10]               |  | send the ball toward the   |
| |                                               |  | remaining pins.            |
| |                     BALL                       |  |                           |
| |                     [ o ]                     |  | HOW TO PLAY                |
| |                                               |  | Arrow Left/Right: aim      |
| |  <----------------+---------------->           |  | Tab: move between controls |
| |  AIM                      50%                 |  | Enter/Space: activate      |
| |  [=====================|=======]               |  |                           |
| |  [      Roll Ball      ]  [ New Game ]        |  | CURRENT                    |
| |  Rolling... or Roll recorded: 4 pins down      |  | Frame 1 / Roll 1           |
| +-----------------------------------------------+  | Pins standing: 10          |
|                                                   |  | Current score: —           |
| |  SCORECARD                                      |  +---------------------------+
| | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10          |
| | - -| - -| - -| - -| - -| - -| - -| - -| -- --    |
| | -  | -  | -  | -  | -  | -  | -  | -  | -  | -    |
| +--------------------------------------------------+
+----------------------------------------------------------------------------------+
| MADE FOR THE IN-BETWEEN MOMENTS                                  © POCKET ARCADE |
+----------------------------------------------------------------------------------+
```

- The lane occupies the dominant left area. Pins appear at the top and the ball starts at the bottom.
- Aim is one labeled range control; a target marker follows the selected horizontal position and is visible against the lane.
- “Roll Ball” is the primary action. “New Game” is a secondary action, available in every non-complete state and in the final state.
- The frame heading, roll heading, pins standing, and current cumulative score remain visible near the controls.
- The scorecard is a 10-frame grid below the lane. Each frame has one or two roll boxes; frame 10 has three boxes only when a tenth extra roll is relevant. Frame score appears below its rolls and unresolved totals use “—”.
- Header/edition and footer are decorative; no navigation is required.

## Narrow wireframe

```text
+--------------------------+
| POCKET ARCADE    / 10PIN |
+--------------------------+
| A little bit of bowling |
| Bowling.    FRAME 1     |
|             ROLL 1      |
|                          |
| +----------------------+ |
| | LANE                 | |
| | [1][2][3][4]         | |
| |   [5][6][7]          | |
| |     [8][9][10]       | |
| |          BALL [ o ]   | |
| +----------------------+ |
| Aim                      |
| <--------|------------>  |
| [====|===============]   |
| [     Roll Ball      ]   |
| [      New Game      ]   |
| Rolling... / roll result |
|                          |
| Pins standing: 10        |
| Current score: —         |
|                          |
| SCORECARD                |
| |1|2|3|4|5|             |
| |-|-|-|-|-|             |
| |6|7|8|9|10|            |
| |-|-|-|-|-- --|         |
+--------------------------+
| NO WIFI. JUST ONE MORE   |
| TRY.                     |
+--------------------------+
```

- The lane and controls fit a 280px minimum viewport without horizontal page scrolling.
- The scorecard wraps into two rows of five frames. Frame 10 retains separate roll slots without widening the page.
- The aim control and both action buttons use full usable width. Action targets are at least 44px high.
- The frame/roll status and roll result use the space between the lane and scorecard rather than overlaying the lane.

## Controls and exact copy

| Control | Copy | Action |
| --- | --- | --- |
| Aim range | **Aim**; accessible value `0%` to `100%`, with live text such as `Aim: 50%` | Changes the horizontal target for the next roll. Arrow Left/Right or touch/pointer adjustment moves the target; the lane marker updates immediately. |
| Roll Ball | **Roll Ball** | Begins one roll. The button changes to **Rolling…** and is disabled until pinfall resolution is complete. It is ignored while rolling or after game completion. |
| New Game | **New Game** | Immediately resets frame and roll state, scorecard, standing pins, aim, and animation, with no confirmation. |

Status copy examples:

- Ready: `Ready. Frame 1, Roll 1.`
- After first open-frame roll: `Roll recorded: 4 pins down. Roll 2.`
- Gutter: `Gutter ball. 0 pins down.`
- Frame outcome: `Strike!`, `Spare!`, or `Frame 1 complete: 7 pins.`
- Animation: `Rolling…`
- Final: `Game complete. Final score: 300.` or `Game complete. Final score: 0.`

No additional confirmation, alert, or error copy should appear for valid UI actions. Invalid repeated activation is prevented at the control level and does not add state.

## Keyboard and focus

1. Tab order is the Aim range, Roll Ball, New Game, then page links if any are added by the catalog shell.
2. If the Aim range is omitted while rolling, focus remains where it was and Roll Ball remains disabled rather than disappearing.
3. Pressing Arrow Left/Right on Aim adjusts it. Pressing Enter or Space on Roll Ball starts a roll. Pressing Enter or Space on New Game resets immediately.
4. Do not steal focus after a roll resolves or a frame advances. Roll Ball returns to enabled and receives no forced focus move.
5. At final completion, Roll Ball is disabled and New Game remains available. Focus stays stable when state changes.
6. The lane has `role="img"` with an updated label such as `Bowling lane, 10 pins standing, ball ready`; pin-by-pin detail is announced through the concise status region.

Accessible labels:

- Aim: `Horizontal aim from left to right`
- Roll Ball: `Roll Ball`
- New Game: `Start a new game`
- Lane: `Bowling lane: [frame], [roll], [pins] pins standing`
- Scorecard: `Bowling scorecard, frames 1 through 10`

## State behavior

- **Ready/reset:** Ten pins stand, aim is visually centered, Frame 1/Roll 1 is shown, scorecard cells are empty, and cumulative score is “—” or `0` only where labels clearly represent a no-score/unresolved state. The initial state must not fabricate pinfall or bonus results.
- **Aiming:** Pins and frame state do not change. Aim text and lane target update.
- **Rolling:** Roll Ball is disabled and reads `Rolling…`; aim may remain usable but should not alter an already-started roll. Pins do not update until resolution.
- **Pinfall:** Standing pins visually drop or fade; resolved standing pins remain in place. The status announces pin count and strike/spare/gutter/open outcome.
- **First roll, open frame:** Remaining pins stay downed; next state is Roll 2 and only those standing pins may be knocked down.
- **Strike/spare/frame advance:** After frames 1–9, complete a strike or spare and advance immediately to a fresh rack and the next frame. Open frames also advance after two rolls.
- **Tenth frame:** Preserve the exact extra-roll rules and show extra slots only as needed. A strike starts with a reset rack and permits exactly two extra rolls; a spare permits exactly one extra roll; an open frame ends after two rolls.
- **Complete:** Roll Ball is disabled and visually labeled `Game Complete`; New Game remains primary or clearly emphasized; status and a final score panel show the final cumulative total.
- **Restart:** No stale pins, roll records, bonus values, animation classes, or aim position remain.

## Motion and fallback

- Use a short, observable ball travel and pinfall transition. Honor `prefers-reduced-motion` by removing travel bounces and reducing pinfall transitions to a brief or no animation.
- Every state must also be communicated through text: no pinfall state may rely on animation or color alone.
- State transitions must not cause page scrolling or change focus unexpectedly.

## Open questions

- No confirmed visual identity beyond the repository’s Pocket Arcade convention; a later maintainer decision could supply a distinct theme or artwork.
- No confirmed lane or pin artwork is specified; use clear CSS shapes, not external assets.
- No Figma source or issue URL was provided. The wireframes in this file are the design source until a human supplies one.
