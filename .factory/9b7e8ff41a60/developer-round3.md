# Developer fix and recheck — issue #51, verification round 2

## Changes and run

- `use-case/bowling-ball-game/game.js`: retain settled pin poses separately from the logical standing rack, including while the next ball travels; clear them on a rack reset, turn change, New Game or graphics error. Preserve the final settled rack at game completion.
- `use-case/bowling-ball-game/renderer.js`: draw pins represented by fall poses even when they are no longer in the standing set.
- Run from the repository root: `python3 -m http.server 8000 --bind 127.0.0.1`; open `http://127.0.0.1:8000/use-case/bowling-ball-game/`.
- No changes to the agreed artifacts or Tester report. No intended deviation.

## Evidence and reproducible checks

Chromium browser checks used the actual Aim and Roll Ball controls. A test-only wrapper recorded inputs to the real renderer; it did not alter rendering or game state. Normal timing was used for motion and touch checks; for complete games the browser emulated reduced motion and multiplied requestAnimationFrame timestamps by 30.

- **BBG-042–044, consecutive rolls:** Set Aim 11, roll and wait. Status: `Player 1: 1 pin down. Player 1, Frame 1, Roll 2.` The resolved renderer input has nine standing IDs and pin 7 at fall progress 1. Set Aim 20 and roll: the renderer continues to receive pin 7 at progress 1 during the second roll; two additional pins fall and Player 2 receives ten upright pins and no stale poses. Comparing canvas pixels for the same resolved scene with and without the fallen pose changed 86 pixels at 912 x 550; this establishes drawing, not subjective legibility.
- **BBG-019, 039:** New Game after the partial result restores ten standing pins and no fall poses. Also start the second roll after Aim 11, reset during travel, and wait 2.2 seconds: ready status, ten standing pins and no stale fall poses remained.
- **BBG-015–018, 038:** Advance both players through nine frames by rolling Aim 50 once each. In Player 1's tenth, `50, 30, 42` produced strike/full fresh rack, six down/four standing with six settled poses, then four down and a fresh Player 2 rack. Player 2's `50, 50, 50` yielded fresh racks after the first two, then completion with ten final settled poses. A separate complete UI run used Player 1 `30, 42, 50`: the spare restored a fresh rack for the bonus, then handed off to Player 2. Player 2 `50, 50, 50` demonstrated both strike-bonus resets. The latter run preceded the final adjustment preserving the completed rack; the strike/partial/handoff run was repeated after that adjustment.
- **BBG-035, 041–042:** At normal timing, Aim 50 generated 84 observed travel frames, an intermediate direct ball event for pin 1 and an intermediate chain event for pin 4, then a strike. A separate Aim 11 touch-emulated roll captured a frame with pin 7 at fall progress 0.305 and the original ten-pin rack, followed by a resolved nine-standing/one-settled rack. These are renderer-input and canvas-capture observations, not independent visual inspection of contact geometry or fall legibility.
- **BBG-023, 031:** At 390 x 844 in Chromium touch emulation, after loading the local static route, set the browser context offline and use touchStart at lane center, touchMove to 11% and touchEnd. Aim became 11 and the game recorded one pin; the only initial requests were the page and its three local assets. Physical touch hardware was unavailable. The browser runs on another machine and cannot access the actual checkout file path. The earlier round's copied-file offline test applied to the pre-fix files; direct-file testing of the current files remains unverified.
- **Basic checks:** `node --check` passed for both changed scripts; `git diff --check` passed; static localhost HTTP returned 200; browser console showed no errors on the active test page.

## Independent verification needed

Tester should repeat the settled result, second-roll, reset and tenth-rack cases on the current snapshot, and visually inspect the ball/contact chain, intermediate fall and post-result settled pin. Physical touch and direct `file://` loading from the actual checkout require suitable local hardware/access. The temporary renderer wrapper and accelerated animation timing were test-only; no debug UI was added.
