# Verification — Bowling game 3D update

- **Verdict:** pass
- **Source issue:** https://github.com/tvriesde/dark-factory/issues/49
- **Tested revision:** `146016fa194a709d4254d3fd18000bb79be78303` (working tree clean after validation cleanup).
- **Implementation paths and SHA-256:**
  - `use-case/bowling-ball-game/index.html` — `2b67bf2797cc9102ab422394323a02649dd0619de3ceaf0b71bd5eb079a5421a`
  - `use-case/bowling-ball-game/styles.css` — `1d7a1dd387ef44993ee6449abb823b1c241f390a29749b95ecdc7eb20c11de4a`
  - `use-case/bowling-ball-game/game.js` — `6aa684bb125c07e5b589cbd6ab0113e08aaeed52c2dd07edcb2438f077554b60`
  - `use-case/bowling-ball-game/renderer.js` — `d4e3c5de3d1dad27552c8941398d02de64b348f688a78cc18b4c83b83b78f013`

## Evidence by criterion

- **BBG-001-003, 021, 028, 034:** Opened the chosen localhost route at desktop size. Ready state showed Player 1 / Frame 1 / Roll 1, Aim 50%, full rack and empty scorecards. Browser inspection showed a lane receding to a triangular pin rack, gutters, dimensional ball/pins, lane markings, back wall and lights. Mouse drag changed Aim to 62% without changing turn, pins or score. New Game restored both empty cards and ten pins.
- **BBG-004-006, 020, 027, 029-031, 035, 039:** Real mouse drag/release started one locked roll; releasing outside used the last in-lane aim, and pointer cancellation recorded none. During a normal-motion roll, the accessible status remained “rolling” at 250ms and 700ms; sampled canvas pixel hashes differed, then the roll resolved. Keyboard ArrowRight changed Aim 50→51; Enter rolled once, repeated Enter was ignored, and focus stayed on Roll Ball. Aim arrows were blocked while `aria-disabled`. Reset during animation restored the rack, aim, scorecards and turn after the old animation deadline. A 360px touch-enabled browser context changed Aim and completed a roll without mouse input.
- **BBG-007-014, 020-021, 024-026, 036-037:** Exercised the exposed pure transition/scoring functions with interleaved player rolls. Player 1’s 12 strikes scored 300 while Player 2’s 20 gutters scored 0; two all-gutter games completed at 0 each; the specified mixed sequence scored 167 with frame scores `20, 19, 9, 18, 8, 10, 6, 30, 28, 19`. A 3-pin then 4-pin frame kept Player 1 active until roll two; Player 2 then started the same frame and a strike handed play to Player 1’s next frame. Player bonus rolls remained independent. Duplicate/invalid pin IDs were rejected.
- **BBG-015-017, 038:** Transition tests confirmed tenth-frame rack/roll cases: X/X/X uses fresh 10-pin racks; X/7/3 retains three pins for roll three; 7/3/X resets for the bonus; 7/2 ends after two rolls. In complete browser UI games, both scorecards reached frame 10 with no pending scores. A default-aim run ended Player 1 215, Player 2 241, Player 2 wins; a run at Aim 73 ended 149–149 with “It’s a tie.” After completion, another roll event changed neither result nor totals.
- **BBG-018-019, 027-028:** Final browser state displayed both totals and winner/tie, locked ordinary rolls, and retained New Game. Keyboard New Game preserved focus and returned to Player 1 / Frame 1 / Roll 1 with empty totals. Reset during roll produced no delayed result.
- **BBG-022:** Browser measurements at widths 280, 360, 390, 761 and 1280px showed document width equal to viewport; lane, controls and both scorecards fit, with five-column wrapped cards on narrow screens. Drag instruction remained visible.
- **BBG-023:** Served and opened `http://127.0.0.1:8000/use-case/bowling-ball-game/`; HTML, CSS and both scripts returned successfully. The page loaded without a build or external runtime dependency; observed requests were local case assets. Direct `file://` access was attempted but the remote browser could not access the workspace file path. The local server was stopped after testing.
- **BBG-031, 040:** Accessibility snapshot exposed the lane as an image with dynamic description, polite status, alert for graphics failure and player-labelled scorecards. Tab order was home, Aim, Roll Ball, New Game. Forced `getContext` failure showed the accessible error, locked Aim/Roll and recorded no roll; New Game did not clear it. A simulated context-loss event also locked play and showed the error.
- **BBG-032-033:** Superseded for this issue by `requirements.md`; no fixed 2D lane-height assertions applied.

## Checks and limitations

`node --check` passed for `game.js` and `renderer.js`; `python3 -m unittest tests.test_build_pages` passed (3 tests); `git diff --check` passed. Normal-motion and reduced-motion rolls both showed changing canvas frames before resolution. No physical touch device or screen reader was available. An optional same-origin `/favicon.ico` 404 appeared in one browser context; no required game asset failed. The only other console output was from deliberate graphics-failure injection or canvas-readback verification instrumentation, not a normal game load.
