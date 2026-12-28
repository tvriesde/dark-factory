# Bowling Ball Game Requirements

## Status

- **State:** ready
- **Source issue:** Not provided; no source issue link is available in the session brief.
- **Unresolved blocker:** None. The missing issue link is an intake reference gap, not a product decision needed to begin requirements or implementation.

## Overview

Create a distinct, static HTML bowling ball game for one player. The player aims a bowling ball along a lane and rolls it toward ten pins. The game presents the remaining pins, tracks standard 10-pin frame and score state, supports restarting, and works responsively in a modern browser.

## Actors

- **Player:** Starts a game, aims and rolls the ball, views pinfall and scores, and optionally restarts.
- **Static game:** Updates lane and pin state, resolves the roll, calculates the score, and reports the end of the game.

## Outcomes

- A player can complete a standard 10-pin bowling game in the browser.
- The player always has a clear way to aim and roll, understand the current frame and roll, and see a total score.
- The game remains usable on desktop and mobile screens without network access or a build step.

## Prerequisites

- JavaScript is enabled in a modern browser.
- The game loads as static HTML with local CSS and JavaScript; no account, backend, or external assets are required.
- The initial state is an empty, not-yet-started lane ready for the player to begin or roll.

## Requested Requirements

1. Provide a self-contained 10-pin lane experience with a visible bowling ball, ten standing pins, and a roll control.
2. Let the player choose a horizontal aim position before rolling, with mouse drag/release or the existing aim control.
3. Throw the ball by pressing and dragging on the lane, then releasing the pointer when ready; preserve the existing Roll Ball control as a keyboard/accessible alternative.
4. Increase the lane's vertical play area while preserving the pins, controls, and responsive layout.
5. Resolve each roll to leave zero or more pins standing and advance the game state correctly.
6. Calculate and display standard 10-pin scoring, including strikes and spares and the tenth-frame extra rolls.
7. Display the current frame, roll, running or cumulative score, and a frame-by-frame scorecard.
8. Support a restart or new-game action that clears all previous game state.
9. Use responsive HTML/CSS/JavaScript and keep the game functional without a backend or network dependency.

## Safe Assumptions

- The first roll of a frame is aimed toward a fresh set of ten pins.
- A second roll in a frame uses only the pins left standing after the first roll.
- Standard 10-pin rules apply: a strike is 10 pins plus the next two rolls; a spare is 10 pins plus the next roll; the tenth frame awards up to two extra rolls after a strike or spare.
- The lane is a local game animation rather than a real-time physics simulation. Pinfall may be visibly animated, but exact pin trajectories are not specified.
- “Aim” is represented by a horizontal control or lane pointer gesture and no additional real-user or account data is collected.
- A mouse drag/release throws and aims in a horizontal direction; the existing range and Roll Ball remain valid keyboard and touch alternatives.
- Desktop pointer/keyboard and touch input are all valid ways to interact.

## Main Flow

1. The player opens the game and sees a ready lane, all ten pins standing, the starting frame, and a roll control.
2. The player adjusts aim with the mouse, the existing range control, or keyboard input.
3. With the mouse, the player presses on the lane and drags horizontally to set aim, then releases to throw. Alternatively, the player activates Roll Ball.
4. The ball travels down the taller lane toward the selected aim position; the pins knocked down are shown and the standing pins update.
5. The game records the roll and updates the frame scorecard and current score.
6. If the frame continues, the game resets the lane view to show only the standing pins and prompts for the next roll.
7. If the frame ends, the game advances to the next frame and presents a fresh rack of pins.
8. After the tenth frame completes under standard bowling rules, the game shows the final score and a completed-state restart action.

## Alternate and Empty/Error Flows

- **Restart mid-game:** The player activates Restart/New Game; the game asks for no confirmation and immediately returns to frame 1 with ten pins and a zeroed scorecard.
- **Repeated Roll Ball action during animation:** The game ignores or disables roll input until the current roll animation and pinfall resolution finish, preventing extra rolls from being recorded.
- **Mouse release during animation or after completion:** A pointer gesture cannot start an additional roll while a roll is resolving or when the game is complete.
- **Pointer leaves the lane while dragging:** A release anywhere in the viewport resolves the throw using the last horizontal aim captured on the lane; pointer behavior must not duplicate or record an extra roll.
- **Tenth-frame strike/spare:** The game retains the correct extra-roll opportunities and updates only after all required rolls are complete.
- **No pins knocked down:** The roll is recorded as zero and the remaining state advances normally.
- **Roll with no standing pins:** The game starts a fresh rack or completes the tenth-frame state as required; it never permits an extra ordinary roll in an already-complete frame.
- **Game already complete:** Roll Ball is unavailable, and only the new-game/restart action creates a playable state.

## Business Rules

1. A game contains ten frames and, in the tenth frame only, up to three rolls subject to strike/spare rules.
2. A frame containing a strike ends after one roll, except that the tenth-frame strike requires the next two rolls.
3. A frame containing a spare ends after two rolls, except that the tenth-frame spare requires one extra roll.
4. An open frame has no bonus; its score is the number of pins knocked down in that frame.
5. A strike score is 10 plus the pinfall from the next two rolls; a spare score is 10 plus the pinfall from the next roll.
6. A frame is not final until all bonus rolls needed to score it are available.
7. The cumulative score may show dashes or a blank for unresolved frames and must show a number once resolved.
8. A roll cannot be negative or exceed the number of pins standing at the start of that roll.
9. Restarting removes prior frame records, scores, aim state, and animation state.
10. The initial game never invents or displays a score other than zero or unresolved for each frame.
11. A mouse/touch pointer starts aiming only in a playable, non-complete state; dragging changes the horizontal target and release starts exactly one roll.
12. The existing aim range and Roll Ball activation remain operational so keyboard and touch users can play without mouse dragging.

## Existing Behavior

- [BBG-001] through [BBG-028] describe the verified existing game behavior and remain applicable unless a criterion below explicitly supersedes them.
- The existing horizontal Aim range and Roll Ball control remain supported as unchanged alternatives; mouse dragging is additive, not a replacement for accessible controls.
- Standard 10-pin scoring, frame progression, pin reset, Restart/New Game, final-state behavior, static operation, responsiveness, and the existing acceptance criteria remain unchanged.

## Out of Scope

- Multiplayer, accounts, leaderboards, persistence, matchmaking, or real-time network play.
- Backend services, APIs, secrets, analytics, or external assets.
- Realistic ball weight, oil patterns, spin physics, commercial lane equipment, or exact professional pin physics.
- League tables, player profiles, custom bowling shoes, paid items, or settings beyond the in-game controls needed to play.
- Audio, if not implemented, is not required; there is no audio service or asset dependency.
- Source issue maintenance or issue-link creation.

## Acceptance Criteria

1. **[BBG-001] Ready state:** When the page opens, the player sees the lane, a visible bowling ball, ten pins, a usable aim control, and a Roll Ball control.
2. **[BBG-002] Start state:** The initial frame is Frame 1, the first roll state is Roll 1, no pins are knocked down, and no resolved frame score is shown.
3. **[BBG-003] Aim control:** The player can move the aim position horizontally before a roll, and the ball's visible target direction changes accordingly.
4. **[BBG-004] Roll animation:** Activating Roll Ball starts one observable ball roll and disables or ignores additional roll activation until that roll is resolved.
5. **[BBG-005] Pin resolution:** Each completed roll leaves the correct remaining standing pin count and never records negative or impossible pinfall for the pins available.
6. **[BBG-006] Second roll:** After a non-strike first roll, the next roll uses only the pins left standing and Frame 1 advances only after its first or second roll according to standard rules.
7. **[BBG-007] Strike:** A roll that knocks down all ten pins on the first roll in Frames 1 through 9 is shown as a strike, ends that frame, and advances to the next frame with a fresh rack.
8. **[BBG-008] Spare:** A frame in Frames 1 through 9 that knocks down all remaining ten pins across two rolls is shown as a spare and advances to the next frame with a fresh rack.
9. **[BBG-009] Open frame:** A frame that leaves pins standing after both rolls in Frames 1 through 9 is recorded as open and advances to the next frame.
10. **[BBG-010] Scorecard:** The scorecard shows frames 1 through 10 and a separate or clearly identified roll entry for each roll, including tenth-frame extra rolls.
11. **[BBG-011] Strike bonus:** When two following rolls are available, a strike frame is scored as 10 plus those two rolls; until they are available, its bonus remains unresolved.
12. **[BBG-012] Spare bonus:** When the roll following a spare is available, the spare frame is scored as 10 plus that roll; until it is available, its bonus remains unresolved.
13. **[BBG-013] Open-frame score:** An open frame has no bonus and is resolved to the two rolls' combined pinfall once the frame completes.
14. **[BBG-014] Cumulative total:** The displayed running or cumulative score equals the sum of resolved frame scores and does not increase for unresolved bonus frames beyond the confirmed frame totals.
15. **[BBG-015] Tenth strike:** If the tenth-frame first roll is a strike, the player receives exactly two extra rolls and pins are reset for those rolls as standard 10-pin rules require.
16. **[BBG-016] Tenth spare:** If the tenth-frame first two rolls make a spare, the player receives exactly one extra roll and the tenth frame completes after that roll.
17. **[BBG-017] Tenth open frame:** If the tenth frame's first two rolls do not make a strike or spare, it ends after those two rolls and grants no extra roll.
18. **[BBG-018] Final state:** After the tenth frame is complete, the game stops accepting ordinary rolls and shows the final cumulative score and a clear restart/new-game action.
19. **[BBG-019] Restart:** Activating restart at any point clears the scorecard, pin state, frame and roll state, and visible animation state and returns to the ready state of Frame 1, Roll 1.
20. **[BBG-020] Gutter ball:** A roll that knocks down zero pins is recorded as zero/gutter for that roll and follows normal frame advancement rules.
21. **[BBG-021] Zero state:** The new game has no fabricated frame result, strike, spare, or bonus score and remains in an unresolved/ready state until rolls occur.
22. **[BBG-022] Responsive layout:** At a common desktop viewport and a common mobile portrait viewport, lane, pins, aim control, roll control, and scorecard remain visible and operable without horizontal page scrolling.
23. **[BBG-023] Static operation:** Opening index.html locally or through the repository's static preview shows and plays the game without external network requests or a build step.
24. **[BBG-024] Completion with perfect game:** In a 12-strike perfect game, the final score is 300 and no ordinary roll remains after the tenth-frame completion.
25. **[BBG-025] Completion with all gutter balls:** In a 20-roll all-gutter game, all frame pinfall values are zero and the final score is 0.
26. **[BBG-026] Completion with mixed open/spare/strike frames:** Given a valid mixed pinfall sequence, the scorecard and cumulative score match standard 10-pin bonus and cumulative scoring rules.
27. **[BBG-027] Invalid or impossible repeated roll:** If a roll action occurs while the game is animating or already complete, no additional pinfall or frame record is added.
28. **[BBG-028] Empty/reset state:** When no game data exists or Restart is used, the UI represents an empty scorecard and ten standing pins rather than stale or partially resolved results.
29. **[BBG-029] Mouse aiming:** Pressing a mouse/touch pointer on the lane and dragging horizontally while the game is ready or between rolls visibly changes the aim target and does not change pins, frame, roll, or score until release.
30. **[BBG-030] Mouse throw:** Releasing the pointer after a valid lane drag starts exactly one roll; a repeated release or subsequent pointer action cannot add another roll before resolution or after game completion.
31. **[BBG-031] Existing controls retained:** The Aim range and Roll Ball button remain operable and produce the same aim-and-roll behavior as before, including keyboard activation and the existing roll lock.
32. **[BBG-032] Taller desktop lane:** At a desktop viewport of at least 761px wide, the lane has a 420px tall play area, from the existing 360px, and the ball travel, pins, and lane bounds remain fully visible.
33. **[BBG-033] Taller responsive lane:** At mobile portrait widths, the lane has a 330px tall play area for widths above 360px and a 300px play area at 360px and below, while controls and scorecard remain visible without horizontal page scrolling.

## Material Unknowns

- No maintainer-specified visual design, theme, artwork, sound, difficulty, or target physics model was provided.
- The brief does not specify whether the intended experience is a full 10-pin game or an arcade simplification. This specification adopts standard 10-pin gameplay as the safest complete interpretation; a later maintainer decision could narrow or change that scope, but it is not required to implement a working first version.
- The mouse gesture has been specified as press-drag-release; no alternative gesture, drag threshold, or speed-based throw strength was requested and all of these remain outside scope.
