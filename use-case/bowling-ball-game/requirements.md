# Bowling Ball Game Requirements

## Status

- **State:** ready
- **Source issue:** https://github.com/tvriesde/dark-factory/issues/49
- **Unresolved blocker:** None.
- Prior design, scope, architecture and verification describe an earlier update, not approval or verification of issue #49.

## Outcome and actors

Two players share a browser game, taking turns bowling a standard ten-pin game in a realistic-looking 3D bowling alley viewed from the bowler's position. They can see each ball roll toward the pins, follow their individual scores, and finish or restart a game.

- **Players 1 and 2:** aim and throw, follow turns and scores, and restart.
- **Game:** renders the alley and roll, resolves pinfall, enforces turns and bowling rules, and reports scores and completion.

## Prerequisites

- A modern browser with JavaScript and the graphics capability required by the selected renderer; no account or player data required.
- The static case and all required scripts and assets are available locally, without a build, backend or external network dependency. A 3D JavaScript game framework is permitted, not mandatory.
- Both players have access to the same device and browser session.

## Requested requirements

- Replace the existing game view with a realistic-looking 3D bowling-alley view from the perspective of a person standing at the lane.
- Let players throw with a mouse and see the ball rolling toward the pins (called cones in the request).
- Support two-player gameplay in the browser.
- Preserve the existing scoring, frame progression, restart, responsive layout, and accessible input alternatives except where the new view and two-player play require an explicit change below.

## Safe assumptions and decisions for this update

- Local, same-device, two-player play; Player 1 starts, then players alternate **complete frames**, including all tenth-frame bonus rolls. Each has an independent ten-frame game, rack and score history. Both complete frame 10 before the game ends.
- The existing mouse/touch press-drag-release interaction and Aim range and Roll Ball button remain available; horizontal aim rather than throw strength is sufficient. Touch and keyboard alternatives remain usable.
- Realistic-looking means a recognizable, coherent bowling alley with a perspective lane, dimensional ball and pins, and depth and lighting/shading cues. Exact art direction and physics fidelity are not specified; the UX stage should define an inspectable presentation. A 3D view need not simulate professional physics.
- Default player labels are sufficient; names, setup and selection screens are not required. Final scores for both players and the higher score or a tie are shown.
- Player rolls, standing pins and strike/spare bonuses never affect the other player's state. No persistence across page reload is required.

## Main flow

1. Players open the static game. Player 1 sees a ready first frame, a full rack, controls and separate empty scorecards.
2. The active player aims by dragging the lane horizontally, or with Aim; the player releases the drag or activates Roll Ball to throw.
3. The ball visibly rolls down the 3D lane toward the rack. Input is locked until the result is resolved; standing pins and the active player's roll and score update.
4. If the frame requires another roll, the same player continues with the correct remaining pins. Otherwise the other player starts the same-numbered frame with a fresh rack; after Player 2's frame, Player 1 starts the next frame.
5. Each player completes the tenth frame, including any earned bonus rolls. The game displays both final totals and the result, and stops ordinary rolls.
6. Either player may start a new game at any point, resetting both players and returning to Player 1, frame 1, roll 1.

## Alternate, empty and error flows

- **No pinfall:** Record zero for the active roll and continue under ordinary frame rules.
- **Strike, spare or tenth-frame bonus:** Resolve and display bonuses using that player's subsequent rolls only; retain or reset pins as standard rules require.
- **Roll while resolving or after completion:** Ignore it without recording an additional roll or changing player state. A completed Player 1 does not end the game before Player 2 completes frame 10.
- **Pointer leaves lane or is cancelled:** Release outside uses the last valid lane aim and throws once; cancellation throws nothing. Reset cancels an active drag and any pending roll.
- **Fresh/reset game:** Show both empty scorecards, no invented scores, and ten standing pins for Player 1.
- **Graphics initialization fails or required graphics support is unavailable:** Show an understandable, accessible failure message rather than a blank or apparently playable game; do not record rolls. Recovery can be a reload after support is restored. No particular fallback renderer is required.

## Business rules

1. Each player has ten frames. Frames 1-9 end after a strike or two rolls; frame 10 has up to three rolls only when a strike or spare earns them.
2. A strike is 10 plus that player's next two rolls; a spare is 10 plus that player's next roll; an open frame is the sum of its rolls. Unavailable bonus scores remain unresolved.
3. A roll's pinfall cannot be negative or exceed the pins standing at its start. A non-strike second roll uses the remaining pins. Racks reset at frame changes and during tenth-frame bonuses as standard rules require.
4. Players alternate by complete frame, not individual roll. The active player retains their turn for all rolls of the frame, including tenth-frame bonuses; only their rolls and score change. Player 2 follows Player 1 in each frame.
5. After both players complete the tenth frame, ordinary rolls are unavailable until New Game. Restart immediately clears both players' rolls, scores, pins, aim and pending interaction/animation state.
6. Roll locking and pointer cancellation must never create a duplicate roll, credit the wrong player or advance a turn.

## Existing behavior and criterion continuity

- **BBG-001 through BBG-031** remain applicable. References to a single player, current frame or score are interpreted per active player, except completion and restart now cover both players. Individual scoring and control behavior are unchanged.
- **BBG-032 and BBG-033 are superseded for issue #49:** their exact 2D lane pixel heights constrain the replaced view and are not required for a 3D scene. Responsive visibility and no horizontal page scrolling remain covered by BBG-022. Do not reuse these IDs for new criteria.
- The previous exclusion of multiplayer is superseded; the previous specific 2D visual layout is not a requirement for the new view.

## Acceptance criteria

1. **[BBG-001] Ready state:** On opening, the active player sees the lane, ball, ten pins, a usable aim control and Roll Ball control.
2. **[BBG-002] Start state:** Player 1 is active at Frame 1, Roll 1, with no pins down and no resolved frame score.
3. **[BBG-003] Aim control:** Changing horizontal aim before a roll visibly changes the target direction.
4. **[BBG-004] Roll animation:** Activating Roll Ball starts one observable roll and disables or ignores further roll activation until resolution.
5. **[BBG-005] Pin resolution:** Each roll displays the resulting standing pins and records no negative or impossible pinfall.
6. **[BBG-006] Second roll:** After a non-strike first roll, the same player rolls at only the remaining pins before the frame advances.
7. **[BBG-007] Strike:** A first-roll ten in frames 1-9 is marked as a strike and ends the active player's frame; the next player receives a fresh rack.
8. **[BBG-008] Spare:** Clearing all ten across two rolls in frames 1-9 is marked as a spare and ends the active player's frame; the next player receives a fresh rack.
9. **[BBG-009] Open frame:** A frame leaving pins standing after two rolls is recorded as open and ends that player's frame.
10. **[BBG-010] Scorecard:** Each player's scorecard identifies frames 1-10 and each recorded roll, including tenth-frame extras.
11. **[BBG-011] Strike bonus:** A strike remains unresolved until that player's next two rolls exist, then scores 10 plus those rolls.
12. **[BBG-012] Spare bonus:** A spare remains unresolved until that player's next roll exists, then scores 10 plus that roll.
13. **[BBG-013] Open-frame score:** An open frame resolves to its two rolls' combined pinfall, without a bonus.
14. **[BBG-014] Cumulative total:** Each displayed running total equals the sum of that player's resolved frame scores, without prematurely adding unresolved bonuses.
15. **[BBG-015] Tenth strike:** A tenth-frame first-roll strike awards exactly two extra rolls to the same player, with standard rack resets.
16. **[BBG-016] Tenth spare:** A tenth-frame spare awards exactly one extra roll to the same player and then completes that player's frame.
17. **[BBG-017] Tenth open frame:** A tenth frame without a strike or spare ends after two rolls, without an extra roll.
18. **[BBG-018] Final state:** After both tenth frames are complete, ordinary rolls are unavailable and both final cumulative scores and a clear restart action are shown.
19. **[BBG-019] Restart:** Restart at any point clears both scorecards, pin, frame, roll and visible animation states and returns to Player 1, Frame 1, Roll 1.
20. **[BBG-020] Gutter ball:** Zero pinfall is recorded as zero/gutter and advances normally.
21. **[BBG-021] Zero state:** A new game shows no fabricated frame result, strike, spare or bonus for either player.
22. **[BBG-022] Responsive layout:** On common desktop and mobile portrait viewports, the lane, pins, aim, roll control and both scorecards are visible and operable without horizontal page scrolling.
23. **[BBG-023] Static operation:** Opening index.html locally or through static preview loads and plays without external network requests or a build step.
24. **[BBG-024] Perfect game:** A player's 12 strikes produce a final score of 300 and no further ordinary roll for that player.
25. **[BBG-025] All gutter:** A player's 20 zero rolls produce ten zero frame scores and a final score of 0.
26. **[BBG-026] Mixed scoring:** A valid mixed open/spare/strike sequence produces that player's correct standard frame and cumulative scores.
27. **[BBG-027] Invalid repeated roll:** Roll actions during animation or after overall completion add no pinfall or frame record.
28. **[BBG-028] Empty/reset state:** With no game data or after restart, both scorecards are empty and the active player has ten standing pins, without stale results.
29. **[BBG-029] Pointer aiming:** A mouse/touch lane drag visibly changes horizontal aim without changing pins, player, frame, roll or score before release.
30. **[BBG-030] Pointer throw:** Releasing a valid drag starts exactly one roll; an outside release uses the last valid lane aim, cancellation starts none, and repeats cannot add a roll before resolution or after completion.
31. **[BBG-031] Existing controls retained:** Aim and Roll Ball remain operable, including keyboard activation and the roll lock; touch users can play without a mouse.
32. **[BBG-032] Superseded:** Former 420px desktop 2D lane-height requirement; not applicable to the 3D view.
33. **[BBG-033] Superseded:** Former 330px/300px mobile 2D lane-height requirements; not applicable to the 3D view.
34. **[BBG-034] 3D alley:** On a supported browser the ready scene depicts an alley from a bowler's standing perspective, with a lane receding toward a dimensional rack, ball and pins, and visible depth and lighting/shading cues.
35. **[BBG-035] Rolling in depth:** After a valid mouse throw, the ball visibly rolls from the player's end toward the rack in the 3D scene before pinfall is resolved; its direction reflects the selected aim and the displayed standing pins match the recorded result.
36. **[BBG-036] Two-player turns:** Starting with Player 1, play a non-strike first roll, a second roll, and a strike on the other player's turn: the first player retains the turn until their frame ends, then Player 2 plays the same frame and Player 1 starts the next. The active player and frame/roll are identifiable throughout.
37. **[BBG-037] Independent state:** When players have different pinfalls and one has an unresolved strike or spare, the other player's rolls do not alter the first player's scorecard, standing pins for their next roll, bonus or total; only the first player's subsequent rolls resolve their bonus.
38. **[BBG-038] Tenth-frame handoff and result:** Player 1 completes all earned tenth-frame bonus rolls before Player 2 starts frame 10. Only after Player 2 completes all earned rolls does the game show both final scores and identify the higher score or a tie; no further roll is accepted.
39. **[BBG-039] Reset during play:** Restart during a drag or animated roll cancels the pending action and restores Player 1, a full rack, default aim and two empty scorecards; no delayed result changes the reset game.
40. **[BBG-040] Graphics failure:** If required graphics initialization fails or support is unavailable, an accessible, understandable error is shown and the game records no roll or false success.

## Out of scope

- Online/network multiplayer, matchmaking, accounts, profiles, leaderboards, persistence and backend services.
- Professional ball weight, spin, lane oil, exact real-world pin trajectories or a particular physics engine; gesture-speed/force controls are not required.
- Player customization, paid items, league play, audio and a particular visual theme or framework.
- External runtime assets, services, analytics, credentials, build steps or real user data.

## Material unknowns

- Exact visual style, lighting, camera details, 3D technology and realism level beyond the observable baseline are unspecified. UX and architecture can resolve them within the local static constraints; no maintainer decision is required to proceed.
- Gesture strength and detailed collision physics were not requested; the existing aim-only interaction and bounded pinfall are the safe baseline, subject to visually coherent 3D behavior.

## Verification handoff

The business-analyst environment cannot run commands or browser checks. The verifying agent must exercise the acceptance criteria, including local/offline loading, graphics failure, desktop/mobile input, both-player turn and reset paths, tenth-frame rack/bonus cases and independent perfect, gutter and mixed scoring sequences.
