# Pocket Block Puzzle Requirements

Source issue: #39 - Create tetris game like gameboy

## Status

**ready**

The request is sufficiently specific for UX and product scope to proceed. Remaining presentation details are design choices rather than blockers; the implementation must not reproduce a commercial console or game brand.

## Outcome

A visitor can play a complete falling-block puzzle in a nostalgic, originally designed handheld-style interface. The game runs as a static, self-contained HTML use case with no backend or network dependencies.

## Actors

- **Player:** Starts, controls, pauses, resumes, restarts, and completes or abandons game sessions.

## Prerequisites

- A compatible modern desktop or mobile browser with keyboard or touch input support.
- The use case loads successfully as static HTML with its local assets.

## Requested requirements

- Provide a new, original falling-block puzzle inspired by the retro handheld category, not by proprietary branding or artwork.
- Present a clearly identifiable playfield and active piece.
- Support standard movement, rotation, line clearing, scoring, and game-over behavior.
- Provide keyboard controls and a touch-friendly control surface suitable for handheld-style use.
- Include pause/resume and restart actions.
- Keep all gameplay state local to the page session; do not require accounts or network services.

## Scope assumptions

- The playfield is 10 cells wide and 20 cells high, with pieces spawning near the top.
- Standard tetromino shapes are used, with seven-piece bag randomization.
- A next-piece preview is displayed.
- A soft drop and hard drop are available.
- Clockwise and counter-clockwise rotation are supported where controls allow it.
- The starting level is 1; falling speed increases as line milestones are reached.
- Scoring is based on cleared lines and drop type. Exact point values may be defined during implementation but must remain consistent and visible or inferable from the interface.
- A hold piece is not required unless the UX and product scope explicitly add it.
- A ghost landing preview is not required unless the UX and product scope explicitly add it.
- Sound is optional and may be omitted in the initial implementation.

## Main flow

1. The player opens Pocket Block Puzzle.
2. The game presents an idle or ready state with a Start action and the initial empty 10x20 board.
3. The player starts a new game.
4. A piece enters the playfield at the top, and the preview shows the next piece.
5. The player moves or rotates the piece using keyboard or touch controls.
6. The piece falls automatically and locks when it can descend no farther.
7. When a complete row is filled, the game clears it and shifts rows above downward.
8. The game updates score and line/level information and selects subsequent pieces.
9. The player continues until a new piece cannot enter the playfield.
10. The game displays game-over feedback and offers restart.

## Alternate and error flows

- **Pause:** The player pauses during play; falling, input, and timers stop until the player resumes.
- **Blur/tab inactivity:** The game does not advance unintentionally while paused or while the page is hidden; this may be implemented by pausing automatically.
- **Restart:** The player restarts at any time; the game resets the board, score, line count, level, active piece, preview, and timers to the initial state.
- **Invalid move:** Keyboard or touch input that would move or rotate a piece outside the board or through occupied cells is ignored.
- **Top-out:** A piece that locks with occupied cells outside or above the playable 10x20 area ends the game.
- **Unsupported or unavailable touch controls:** The game remains operable by keyboard on supported desktop browsers.
- **No JavaScript:** The page must display a readable message explaining that the game requires JavaScript.

## Business rules

- BR-1: A tetromino may occupy only empty cells inside the 10x20 playfield.
- BR-2: Horizontal movement is allowed only if every resulting occupied cell is inside the board and empty.
- BR-3: Rotation is allowed only if every resulting occupied cell is inside the board and empty; wall or floor adjustment, if used, must not pass through occupied cells.
- BR-4: A row is cleared when all 10 of its cells are occupied.
- BR-5: Multiple complete rows may be cleared by one lock, and all remaining rows shift downward after clearing.
- BR-6: The next piece is selected from the seven-piece bag sequence before a bag is exhausted; no shape occurs more than seven times across a sequence of 7 pieces except through the boundary with a new bag.
- BR-7: Soft drop and hard drop cannot move pieces through occupied cells.
- BR-8: Falling speed increases with level; level progression must be deterministic from cleared lines.
- BR-9: A game-over state stops piece movement and future timers until restart or replay.
- BR-10: Pause state prevents movement, falling, scoring, clearing, and piece spawning until resume.

## Required unchanged behavior

Because this is a new use case, there is no existing case behavior or criterion ID to preserve.

- UCB-1: Repository static-use-case constraints remain unchanged: no build step, external network dependencies, backend, secrets, or real user data.
- UCB-2: Any later change must keep the existing issue context and update the same use-case directory rather than creating a duplicate falling-block puzzle case.

## Out of scope

- Copying protected Game Boy/Tetris branding, logos, screen layouts, artwork, fonts, or sounds.
- Multiplayer or competitive networking.
- Accounts, profiles, cloud saves, leaderboards, or analytics.
- Online sharing or server-side score storage.
- Persistent high scores unless explicitly added in a later issue.
- Native app packaging.
- Hold piece and ghost piece unless separately approved by scope.
- Mobile device-specific hardware integration.

## Material unknowns

- The exact retro visual palette and control proportions are left to UX design.
- The exact scoring table, line-milestone interval, and speed curve are implementation details not specified by the issue.
- Whether persistent high scores are desired was not requested and is excluded from this use case.

## Acceptance criteria

1. **PBP-01 - Initial state:** Opening the use case displays an empty 10x20 playfield, a Start action, and no active falling piece before the player starts.
2. **PBP-02 - Start:** Activating Start begins a new game, shows an active tetromino in the spawn area, and starts the next piece preview and fall behavior.
3. **PBP-03 - Keyboard movement:** Left and right movement keys move the active piece one cell horizontally when the destination cells are empty and inside the board.
4. **PBP-04 - Touch movement:** On a touch-capable layout, visible controls allow the active piece to move left, move right, rotate, soft drop, and hard drop.
5. **PBP-05 - Rotation:** A valid clockwise or counter-clockwise rotation changes the active piece's occupied cells without intersecting existing blocks or leaving the board.
6. **PBP-06 - Invalid movement:** A blocked left, right, rotational, or downward movement leaves the piece unchanged or locks it only according to the downward-lock rule.
7. **PBP-07 - Soft drop:** A soft-drop action moves the active piece down one cell when valid and otherwise initiates or schedules the normal lock behavior.
8. **PBP-08 - Hard drop:** A hard-drop action moves the active piece to the lowest valid position immediately and then locks it.
9. **PBP-09 - Automatic fall:** When play is running and not paused, the active piece descends at the level-defined interval and locks when it can descend no farther.
10. **PBP-10 - Line clearing:** Filling a complete row removes that row and places the same number of newly cleared slots at the top by shifting all above rows down.
11. **PBP-11 - Multi-line clearing:** One valid lock may clear more than one complete row, update the line count for every cleared row, and preserve the correct relative order of un-cleared rows.
12. **PBP-12 - Scoring:** A legal line clear updates the score; a soft or hard drop applies only the documented drop-score rules; restarting resets the score to zero.
13. **PBP-13 - Piece preview:** After a piece is spawned, the preview identifies the next piece that will spawn.
14. **PBP-14 - Piece sequence:** Spawned pieces follow seven-piece bag randomization, so every one of the seven standard tetromino shapes appears once before a new bag begins.
15. **PBP-15 - Level progression:** Clearing the configured line threshold advances the level and increases or otherwise changes the fall speed according to the implementation's documented rule.
16. **PBP-16 - Pause:** Pause changes the game to a paused state and stops falling, input actions, and the game timer; Resume restores play without resetting the board or score.
17. **PBP-17 - Restart:** Restart from playing or game-over state creates a clean initial game with an empty board, zero score, zero lines, level 1, a new active piece, and a next preview.
18. **PBP-18 - Game over:** If a spawned or locked piece cannot fit in its legal top spawn area, play ends, all falling stops, and a game-over message and restart action are displayed.
19. **PBP-19 - Responsive layout:** The playfield and controls remain usable on a typical narrow mobile viewport and a desktop viewport without horizontal page overflow.
20. **PBP-20 - Static delivery:** The use case loads and plays with local HTML, CSS, JavaScript, and assets only, with no backend or external network request required.
21. **PBP-21 - No JavaScript:** If JavaScript is unavailable, the page displays a readable message that JavaScript is required instead of presenting a falsely active game.
22. **PBP-22 - Brand safety:** The delivered interface and assets are original and do not copy a named commercial console or game logo, proprietary artwork, or protected screen identity.
23. **PBP-23 - Visibility:** If the browser tab becomes hidden during play, the game is paused or otherwise prevented from advancing until the player resumes or the tab becomes visible again.
