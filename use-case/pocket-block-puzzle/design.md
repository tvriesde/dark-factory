# Pocket Block Puzzle design

- **Source issue:** [#39 - Create tetris game like gameboy](https://github.com/tvriesde/dark-factory/issues/39)
- **Design status:** `wireframe-fallback`
- **Figma:** Not required by the brief. No Figma write tool or approved destination is available in this session, so this fallback is the design source for implementation.
- **Scope:** Original, static Pocket Arcade-style falling-block puzzle. It uses no commercial console branding, proprietary artwork, or protected screen identity.

## Design direction

Use a small, framed handheld screen inside a warm editorial arcade page, consistent with the repository's retro Pocket Arcade games without copying a named console. The playfield is the visual and spatial priority. Build from an original olive-black dot-matrix palette, cream casing, muted red accent, and squared controls. Use only local CSS shapes and text; no external fonts or assets.

## Annotated desktop wireframe

```text
+--------------------------------------------------------------------------------------------------+
| POCKET ARCADE                                      CLASSIC SERIES / 02                         |
+--------------------------------------------------------------------------------------------------+
|                                                                                                  |
|  A LITTLE BIT OF NOSTALGIA                         [NEXT]                                       |
|  Pocket Block Puzzle.                             +--------------+                              |
|                                                   | NEXT PIECE   |                              |
|  +-------------------------------------------+    |  [  2x2 ]    |                              |
|  | SCORE 000000   LINES 000   LEVEL 01       |    +--------------+                              |
|  +-------------------------------------------+                                                      |
|  | [screen top: POCKET ARCADE / READY]       |    [Pause] [Restart]                            |
|  |                                           |                                                    |
|  |  10 x 20 PLAYFIELD                        |    HOW TO PLAY                                     |
|  |  . . . . . . . . . .                     |    <- ->  Move                                      |
|  |  . . . . . . . . . .                     |    Z / X  Rotate                                    |
|  |  . . . # # # # . . .                     |    Down  Soft drop                                  |
|  |  . . . . # . . . . .                     |    Space Hard drop                                  |
|  |  ... empty / locked / active cells ...    |    P      Pause                                     |
|  |                                           |                                                    |
|  +-------------------------------------------+    One more line.                                |
|  [ Start game ]                             READY - Press Start to begin                         |
|  [<-][Rotate L][Rotate R][->]                                                               |
|  [Soft drop][Hard drop]                                                                    |
+--------------------------------------------------------------------------------------------------+
```

The desktop layout uses a two-column play area: left game column and right utility/notes column. The 10x20 board remains square per cell and scales to fit the viewport. Score, lines, and level stay visible above or beside the board. Next-piece preview, Pause, and Restart remain separate and visually secondary to gameplay.

## Annotated narrow wireframe

```text
+--------------------------------+
| POCKET ARCADE          / 02    |
+--------------------------------+
| A LITTLE BIT OF NOSTALGIA      |
| Pocket Block Puzzle.            |
| SCORE 000000  LINES 00  LV 01   |
| NEXT [small tetromino]         |
| +----------------------------+ |
| | 10 x 20 playfield          | |
| | active piece / locked rows | |
| |                            | |
| +----------------------------+ |
| [Start / Restart] [Pause]      |
| [<-][Rotate L][Rotate R][->]  |
| [ Soft drop ] [ Hard drop ]    |
| Ready - Press Start            |
+--------------------------------+
```

At narrow widths, content stacks in one column. The board uses the available width with no horizontal overflow; controls use at least 44x44px targets. Pause and Restart remain within thumb reach. Long labels wrap rather than shrinking below readable size.

## Copy

- Title: **Pocket Block Puzzle**
- Eyebrow: **A little bit of nostalgia**
- Start action: **Start game**
- Running action: **Restart**
- Paused primary action: **Resume**
- Paused secondary action: **Restart**
- Game-over title: **Puzzle complete**
- Game-over description: **The stack reached the top.**
- Game-over action: **Play again**
- Empty board status: **Ready when you are.**
- Running status: **Piece moving.**
- Invalid move status: **Move blocked.**
- Pause status: **Paused. The puzzle is waiting.**
- Line-clear status: **1 line cleared.** or the corresponding 2-4 line count.
- Level status: **Level 2. Falling faster.**
- Automatic visibility pause: **Paused while the tab is hidden.**
- No-JavaScript message: **Pocket Block Puzzle requires JavaScript. Enable JavaScript and reload to play.**

## Controls and key behavior

- Keyboard: Left/Right arrows move horizontally; Z and X rotate counter-clockwise and clockwise; Down arrow soft drops; Space hard drops; P or Escape pauses/resumes.
- Touch: Separate Left, Rotate left, Rotate right, Right, Soft drop, and Hard drop buttons. Rotation is omitted only when the control strategy cannot support both? The requirements allow both but require visible controls for move, rotate, soft drop, and hard drop. Show one dedicated Rotate button and optionally both directions on desktop; for narrow layouts preserve one visible clockwise Rotate button plus a visible counter-clockwise control if implementation supports it.
- Invalid moves are ignored without an intrusive modal or shifting focus.
- Arrow keys and Space prevent page scrolling only while the game is running or paused but not while focus is in a text input or another editable control.
- P/Escape toggle pause only when the game is running or paused. They do not restart or submit.
- Restart always requires only one direct action; no confirmation dialog, because it is fast and reversible only as a new run.
- Controls keep focus after activation. The board itself is not an extra tab stop unless its state needs keyboard focus; keyboard play can start from the page.

## Focus and accessibility

- Page and board have a logical heading structure: h1 title, h2 Next piece/How to play, status text as a polite live region.
- Every control is a native button with a visible focus ring and a descriptive accessible name.
- Disabled controls are not focusable. Pause is disabled before Start and after game over; Restart is available while running or game over.
- Use text and state labels in addition to color for active pieces, locked blocks, pause, and game over.
- The live region announces start, pause/resume, line clear, level change, restart, and game over; rapid movement and fall ticks are not announced.
- Respect `prefers-reduced-motion`: no decorative animation or flashing. Line clears may use an instant cell-state change; avoid blinking.
- Minimum contrast targets: dark ink on cream and screen colors; focus outline uses two visible colors or at least a 3:1 contrast ring.
- No external font, icon library, audio, or motion dependency is required.

## States

### Initial/ready

- Empty 10x20 playfield.
- Score `000000`, lines `000`, level `01`, and an empty or labeled next-preview slot.
- Primary **Start game** action. Pause disabled. Restart available only if it has a meaningful reset action? Keep Restart hidden or disabled initially.
- Status: **Ready when you are.**

### Running

- Spawned active tetromino near the top; next piece preview identifies the queued shape.
- Score, lines, level, and status update only for actual legal events.
- Pause enabled; Restart enabled.
- Soft drop, hard drop, movement, and rotation controls remain enabled while running.
- Blocked input produces no board change and a restrained **Move blocked** status only if a clear feedback state is useful.

### Paused

- Board freezes in place and timers stop. Overlay text reads **Paused** plus **Resume** and **Restart** actions.
- Movement and drop controls are disabled or inert.
- Pause action changes to **Resume**.
- Losing tab visibility pauses automatically and may show the same paused state if visible again.

### Line clear

- Cleared rows are removed, remaining rows shift down, and the board immediately shows the new state.
- Status announces the number of lines, score, and new line/level state. Avoid modal interruption; feedback is a short live-region message.

### Game over

- Falling stops and all piece controls become disabled.
- Overlay displays **Puzzle complete** and **The stack reached the top.**
- Primary **Play again** starts a clean run. **Restart** may remain available as the same clean-start action.
- Final score, lines, and level remain visible.

### Restart

- Starting again empties the board, sets score 0, lines 0, level 1, creates a new bag sequence, spawns a piece, previews the next piece, and starts timers.
- Status announces **New game started.**
- Focus remains on Restart/Start or moves to the board only if the implementation has an intentional game-keyboard focus pattern.

### Validation and no-JavaScript states

- There are no user-entered values or validation forms.
- Invalid gameplay movement is a harmless blocked action, not an error.
- No-JavaScript content appears with the readable message above and is not falsely presented as an active game.

## Responsive behavior

- Desktop: board and information rail fit a typical 1440x900 viewport with no page-level overflow.
- Narrow mobile: 280px minimum test width; board remains square and 10x20 aspect ratio, controls wrap naturally, and no horizontal page overflow occurs.
- Short mobile viewports prioritize the board and controls; instructional notes move below the game and can scroll.
- Landscape narrow viewports may use two compact columns only if the board remains at least readable and controls stay 44px tall.
- The 10x20 board is visually rectangular only through 10 equal columns and 20 equal rows; do not alter cell shape into the viewport aspect.

## Criteria coverage

- PBP-01, PBP-02: initial, start, active piece, preview, and fall behavior.
- PBP-03, PBP-04, PBP-05, PBP-06: keyboard/touch movement, rotation, and blocked actions.
- PBP-07, PBP-08, PBP-09: soft drop, hard drop, and automatic fall.
- PBP-10, PBP-11, PBP-12: line clearing, multi-line clearing, and score feedback.
- PBP-13, PBP-14: next preview and bag sequence status.
- PBP-15: visible level and level-change feedback.
- PBP-16, PBP-17, PBP-18: pause/resume, restart, and game over.
- PBP-19: desktop and narrow responsive layouts.
- PBP-20, PBP-21, PBP-22: static delivery, no-JavaScript fallback, and original brand-safe presentation.
- PBP-23: automatic visibility pause.
