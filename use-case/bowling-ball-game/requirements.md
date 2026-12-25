# Bowling Ball Game Requirements

## Status

- **State:** blocked
- **Source issue:** [tvriesde/dark-factory#46](https://github.com/tvriesde/dark-factory/issues/46)
- **Smallest unresolved question:** Can Triage provide the existing `requirements.md` acceptance criteria and their IDs so unchanged criteria can be retained verbatim?
- **Reason:** The existing requirements file is present on `main`, but its contents were not available to review in this session. Its criterion IDs cannot be preserved safely without them. The criteria below are provisional for issue 46 and must be reconciled with the existing IDs before proceeding.

## Actors and outcome

- **Primary actor:** Player.
- **Supporting actor:** Browser rendering the static bowling game.
- **Outcome:** The bowling ball is visibly red, while the existing bowling game remains playable and behaves as before.

## Prerequisites

- The player opens the existing bowling game in a browser with its local HTML, CSS, and JavaScript available.
- The game has loaded into its ready state. No account, network access, or other setup is required.

## Main flow

1. The player opens the game and sees the ball in the lane, visibly red.
2. The player adjusts the aim and rolls the ball.
3. The ball remains visibly red while it moves and returns to its ready/resting state according to the existing game behavior.
4. The player continues the game and sees the existing frame, roll, pins, and score updates.

## Alternate flows

- The player uses the keyboard controls already offered by the game to aim and roll; the ball remains red.
- The player starts a new game; the existing initial game state is restored and the ball is red.
- The player reaches an existing end-of-game or no-pins-standing state; game flow remains unchanged and any displayed ball remains red.

## Business rules

- This is a presentation-only change to the bowling ball, not a gameplay rule change.
- Use a clearly recognizable red. No exact shade, finish, or color code was requested.
- Apply the requested color consistently to the bowling ball in all states in which the ball is visible; preserve its shape, size, position, movement, and existing visual details except where needed to make its red color apparent.
- Keep the existing local, static implementation model; do not introduce a backend, network dependency, or setup requirement.

## Acceptance criteria

The IDs below are provisional for issue 46. Retain the existing IDs for unchanged behavior when these criteria are merged with the original requirements.

1. **I46-AC1 — Red appearance:** On initial load, the visible bowling ball has a clearly recognizable red body, distinguishable from the lane and pins.
2. **I46-AC2 — Color across states:** The ball remains visibly red while rolling, at rest after a roll, and after starting a new game. No normal gameplay state changes it back to the prior color.
3. **I46-AC3 — Aiming and rolling unchanged:** The existing aim control, on-screen roll button, and supported keyboard aim/roll controls continue to work as before; changing the ball's color does not alter aim or roll outcomes.
4. **I46-AC4 — Game state unchanged:** After a roll, the existing frame and roll indicators, standing-pin count, scorecard, current score, and game status continue to update according to the existing rules. A new game restores the existing initial state, including all ten standing pins and the initial frame/roll.
5. **I46-AC5 — Existing input bounds unchanged:** The aim control continues to accept its existing range of 0 through 100 inclusive; the ball-color change adds no new player input or validation requirement.
6. **I46-AC6 — Empty and terminal states unchanged:** The initial unscored display and any existing completed-game/no-pins state remain as before; the color change does not invent an empty-state message, change game completion, or prevent a new game.
7. **I46-AC7 — Load/error regression:** With the existing local page and assets available, the game loads without a new error and meets I46-AC1. Existing behavior and controls remain available. No new configuration or remote asset is needed to show the red ball.

## Requested requirements

- Make the bowling ball in the existing bowling game red.

## Safe assumptions

- “Red” means clearly red to a player, not a specific shade or finish.
- The request applies to the visible ball whenever the ball is rendered, including normal movement and reset states.
- All game behavior and presentation other than the ball's color should remain unchanged.

## Material unknowns

- The existing acceptance-criteria wording and IDs must be retrieved to preserve unchanged criterion IDs. No product clarification about color shade is needed to proceed once that artifact is available.

## Out of scope

- Changing bowling physics, aiming, pin collisions, scoring, frame progression, keyboard or button controls, or game reset behavior.
- Adding color-selection controls, a new ball design/shape, sound, new gameplay, or responsive-layout changes unrelated to rendering the ball red.
- Adding external assets, network access, a backend, or a build step.
