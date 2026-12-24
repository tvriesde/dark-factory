# Bowling Ball Game Requirements

## Status

- **State:** ready
- **Source issue:** No issue link was provided; intake request is recorded in `.factory/f10d86badf62/brief.md`.
- **Open questions:** None that block implementation.

## Actors and outcome

- **Primary actor:** A solo player using the game in a browser with a mouse.
- **System:** The existing self-contained bowling game.
- **Outcome:** The player can complete a standard ten-frame bowling game by clicking the on-lane ball, swiping upward, and releasing to throw. The lane/track is visibly taller than before.

## Prerequisites

- The game page has loaded, and the ball is in its ready position.
- The game is not currently animating a throw or complete; the current frame/roll accepts a throw.
- The player can see the ball, track, standing pins, current frame, and score.

## Main flow

1. The player presses the mouse button on the ready ball.
2. The player swipes upward from the ball; the ball follows the drag as feedback.
3. The player releases the mouse button; the game launches the ball up the track and resolves visible pinfall.
4. The game updates standing pins, roll/frame state, scorecard, current score, and status according to standard ten-pin rules.
5. The player repeats throws until the game ends, then sees the final result and can start a new game.

## Alternate and validation flows

- A press that starts off the ball does not throw or start a drag.
- A click/release with no meaningful upward drag, or a drag that is not upward, does not throw; the ball returns to ready and the game remains on the same roll.
- A pointer release outside the ball still ends an active drag and resolves it according to the drag direction; it must not leave the ball stuck in a dragging state.
- Input during a throw animation or after the game is complete does not cause an additional throw or alter the completed score.
- A player may use **New Game** at any time to reset the board, scorecard, frame/roll, pins, and ball to a fresh game.

## Business rules and preserved behavior

- Keep the existing single-player, static, self-contained game; do not introduce backend, network, external assets, or persistence.
- Preserve the existing ten-pin arrangement, pinfall/standing-pin feedback, ten-frame progression, standard scoring (including strike/spare bonuses and tenth-frame extra rolls), scorecard, current frame/roll and score displays, status feedback, and new-game reset.
- Preserve responsive presentation and the existing visual style except for the requested taller track and updated throw instructions/controls.
- The throw is initiated by a mouse drag beginning on the ball and completed on release. The previous aim-and-activate-a-roll interaction is replaced; it must not remain necessary to aim using a separate control and then activate a separate roll button.
- A drag must result in at most one throw. A canceled/invalid drag must not consume a roll or change scoring state.

## Assumptions

- “Actual mouse” means a direct mouse/pointer drag that starts on the ball, moves upward, and throws on release; this does not require keyboard or touch input to emulate the throw.
- “Increase the height” means the rendered track is taller than the current version at the same viewport size on desktop and narrow/mobile layouts. No exact pixel increase was requested.
- Upward drag distance may control the simulated throw strength, but the game remains an arcade simulation; realistic bowling physics are not required. Horizontal aiming is not required for this request.
- A short minimum upward movement may be used to distinguish an intentional swipe from a click; its exact threshold is an implementation detail as long as invalid gestures do not throw.

## Acceptance criteria

The existing behavior identifiers **BBG-001 through BBG-028** remain assigned to the unchanged game behavior below. The new mouse interaction and lane-height requirements use new identifiers; the superseded separate aim-and-roll interaction is not required.

1. **BBG-001** — On page load, the game is ready at frame 1, roll 1, with all ten pins standing and the ball at its ready position.
2. **BBG-002** — The game displays the current frame and roll and updates them when play advances.
3. **BBG-003** — The ten pins are visibly represented in their bowling formation.
4. **BBG-004** — The lane shows the ball, pins, and pinfall/standing state throughout a roll.
5. **BBG-005** — After each valid roll, the display reflects which pins remain standing and how many remain.
6. **BBG-006** — The scorecard shows all ten frames and their roll results as the game progresses.
7. **BBG-007** — The game follows standard ten-pin frame progression for strikes, spares, and open frames.
8. **BBG-008** — A strike records a strike and applies its next-two-roll bonus when those rolls are available.
9. **BBG-009** — A spare records a spare and applies its next-roll bonus when that roll is available.
10. **BBG-010** — An open frame records the pins knocked down across its rolls and advances to the next frame.
11. **BBG-011** — The second roll of a frame can knock down only pins still standing after the first roll.
12. **BBG-012** — Pinfall never exceeds the number of pins standing before the roll.
13. **BBG-013** — The current score display and scorecard show calculated scores as their required bonus rolls become available.
14. **BBG-014** — In the tenth frame, a strike or spare grants the appropriate extra roll(s) and resets pins for those extra rolls.
15. **BBG-015** — The tenth frame ends without an extra roll when its rules do not grant one.
16. **BBG-016** — After the final tenth-frame roll, the game displays the completed score and final result.
17. **BBG-017** — A complete game can be played through to the final result without reloading the page.
18. **BBG-018** — New Game restores all ten pins, frame 1/roll 1, the ready ball, and a fresh scorecard.
19. **BBG-019** — Starting a new game clears prior game results; scores and pin state do not carry over.
20. **BBG-020** — The status area communicates ready state and roll/game progress to the player.
21. **BBG-021** — Frame, roll, standing-pin, and score information remain visible during play.
22. **BBG-022** — The game remains usable at narrow viewport widths without the game controls or score information becoming inaccessible.
23. **BBG-023** — The track and its game elements remain visible and usable at desktop and mobile/narrow widths.
24. **BBG-024** — The game loads and runs without network access or external runtime dependencies.
25. **BBG-025** — A completed game cannot accept another scoring roll until New Game starts a fresh game.
26. **BBG-026** — Repeated input during a roll animation cannot start overlapping rolls or award duplicate pinfall.
27. **BBG-027** — Each valid roll updates the game once, then leaves it ready for the next legal roll after its animation resolves.
28. **BBG-028** — New Game remains available after game completion and makes another full game playable.
29. **BBG-029** — Instructions explain that the player clicks the ball, swipes upward, and releases to throw; a separate aim-then-roll-button sequence is not presented as the required throw flow.
30. **BBG-030** — Pressing the mouse button on the ready ball begins a drag; pressing elsewhere does not start a throw or change the current roll.
31. **BBG-031** — While dragging, the ball visibly follows the pointer or otherwise provides clear feedback that the drag is active.
32. **BBG-032** — Releasing after an intentional upward swipe that began on the ball launches exactly one roll and updates pinfall/game state through the existing game flow.
33. **BBG-033** — A click without sufficient upward movement or a non-upward drag cancels without consuming a roll or changing pins, score, or frame; the ball returns to its ready position and status remains understandable.
34. **BBG-034** — Releasing outside the ball after a valid drag ends the active gesture and does not leave the game stuck in a dragging state.
35. **BBG-035** — Mouse input during a roll animation or after game completion is ignored for scoring; it cannot start an overlapping or extra roll.
36. **BBG-036** — At the same viewport size, the track is visibly taller than the existing implementation on both desktop and narrow/mobile layouts, and pins and ball remain visible and usable within it.

## Out of scope

- Multiplayer, accounts, leaderboards, matchmaking, networking, backend, APIs, analytics, or saved game state.
- Realistic lane, ball, spin, oil, weight, or professional pin physics.
- New audio, external artwork/assets, or unrelated visual redesign.
- New control modes or broad accessibility work beyond what is needed to use and understand the requested mouse throw.
