# Bowling Ball Game

- **Source issue:** No issue link or number provided; request is recorded in `.factory/f10d86badf62/brief.md`.
- **Design status:** `design: ready` — no human review was requested.
- **Acceptance criteria covered:** BBG-001–028 (preserve existing game flow and responsive UI); BBG-029–036 (direct ball drag, taller lane, gesture feedback, validation, and input lockout).
- **Open questions:** None. No exact lane-height increase was specified; make it visibly taller than the current version at the same viewport size.

## Design direction

Keep Pocket Arcade's existing palette, type, masthead, game/notes columns, scorecard, and frame/status panels. Replace only the separate aim slider and Roll Ball button with a direct upward mouse swipe on the ready ball. Increase the lane's vertical height at desktop and narrow widths, keeping the pins and ball visible. No new game mechanics or controls.

## Desktop layout

```text
┌──────────────────────────────────────────────────────────────┐
│ POCKET ARCADE                               CLASSIC / 10PIN  │
├─────────────────────────────────────┬────────────────────────┤
│ A little bit of bowling   FRAME 1   │ The original time-killer│
│ Bowling.                  ROLL 1    │ One more roll?          │
│ ┌───────────────────────────────┐   │ HOW TO PLAY             │
│ │ THE LANES                     │   │ Click the ball, swipe   │
│ │                               │   │ up, then release.       │
│ │        [pins / target]        │   │ 10 frames. Go for spare.│
│ │                               │   │ CURRENT                 │
│ │           [ball]              │   │ Frame / roll            │
│ │      Taller lane ↓            │   │ Pins standing / score   │
│ └───────────────────────────────┘   │                         │
│ Ready. Click the ball, swipe up,    │                         │
│ then release to throw.              │                         │
│ [New Game]                          │                         │
│ SCORECARD: frames 1–10              │                         │
└─────────────────────────────────────┴────────────────────────┘
```

Keep the taller lane as the primary game surface. Place the status directly below it and New Game beside or below the status without competing with the ball. Keep the existing current-game information in the side panel and scorecard below the play area.

## Narrow layout

```text
┌──────────────────────────────┐
│ POCKET ARCADE     CLASSIC    │
│ Bowling.          FRAME 1    │
│                   ROLL 1     │
│ ┌──────────────────────────┐ │
│ │ THE LANES                │ │
│ │      [pins / target]     │ │
│ │                          │ │
│ │                          │ │
│ │        [ball]            │ │
│ │   Taller lane ↓          │ │
│ └──────────────────────────┘ │
│ Ready. Click the ball, swipe │
│ up, then release to throw.   │
│ [New Game]                   │
│ CURRENT                      │
│ Frame / roll                 │
│ Pins standing / score        │
│ SCORECARD: frames 1–10       │
└──────────────────────────────┘
```

Stack the current information and scorecard below the lane; preserve readable scorecard access at narrow widths. Scale the lane to the available width while giving it more vertical play area than the existing narrow layout. Do not let the ball or pins clip outside the lane.

## Controls, copy, and behavior

- **Throw gesture:** On the ready ball, press and hold the primary mouse button, swipe upward, then release. The ball follows the pointer during the drag. Releasing after a meaningful upward movement launches one roll; no separate aim or roll control remains.
- **Invalid gesture:** A press elsewhere does nothing. A click without an upward swipe or a non-upward drag cancels, returns the ball to its ready position, and does not change pins, frame, roll, or score. On cancellation, status reads: **“Swipe up to throw. Try again.”**
- **Release outside ball:** End the active drag on release; use the recorded drag direction to resolve it. Never leave the ball in a dragging state.
- **New Game:** Keep the existing button and exact label **“New Game”**. It resets the pins, ball, frame/roll, scorecard, score, and status to the initial ready state, including during play or after completion.
- **Instructions:** Replace aim/keyboard-to-roll directions with the exact line **“Click the ball, swipe up, then release to throw.”** Keep the existing **“10 frames. Go for the spare.”** line. Remove the arrow-key aiming and Enter/Space-to-roll guidance.
- **Status:** Initial text: **“Ready. Click the ball, swipe up, then release to throw.”** Keep the existing polite live status area. During a drag, provide visible ball-following feedback; on release use the existing roll/result status flow. Ignore drag input during animation and after completion.

## Keyboard order, focus, and accessible names

- Preserve the page's natural order: Pocket Arcade home link, then **New Game**; the non-interactive scorecard does not become a tab stop. The drag remains the requested mouse gesture and has no separate keyboard roll control.
- Keep a visible focus indicator on the home link and New Game. Reset does not move focus; after activation it remains on New Game while the ready status announces the reset.
- Give the pointer target the accessible name/instruction **“Bowling ball. Click, swipe up, and release to throw.”** Keep decorative lane lines and pin art hidden from assistive technology; expose changing pins, frame/roll, and score through the existing named lane and status/current-game text, not color alone.
- Do not use a disabled or hidden New Game button during animation or after completion; it remains available as specified.

## States

- **Ready / initial:** All ten pins stand, ball is at its start position, frame 1 / roll 1 and scorecard are visible. Announce the initial ready instruction above.
- **Dragging:** Ball visibly tracks pointer movement. No pinfall or score changes until release; do not start a second gesture/roll.
- **Invalid / canceled:** Return ball to ready; retain all game state. Announce **“Swipe up to throw. Try again.”**
- **Rolling:** Show the existing ball travel and pinfall animation and progress status. Ignore additional presses until resolution.
- **Success / progress:** Update standing pins, frame/roll, scorecard, and current score per existing rules; announce the existing result/progress message through the polite status area. Return the ball to its ready position for the next legal roll.
- **Game complete:** Preserve the existing final score/result and block further throws. Keep **“New Game”** available.
- **Reset:** Restore the initial ready state and announce **“Ready. Click the ball, swipe up, then release to throw.”**
- **Empty/error:** No separate empty or error screen is needed; a new game begins with ten pins standing, and invalid input uses the cancellation state above.
