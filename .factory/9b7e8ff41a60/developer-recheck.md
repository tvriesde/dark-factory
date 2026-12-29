# Developer recheck — issue #51

Implementation files unchanged in this round; no reproduced implementation failure. Tester must independently retest the current snapshot. Run from repository root with `python3 -m http.server 8000 --bind 127.0.0.1`, then open `http://127.0.0.1:8000/use-case/bowling-ball-game/`. Browser checks below used Chromium and the static preview. For complete games, reduced motion was enabled and requestAnimationFrame timestamps were multiplied by 30 to shorten waits; all rolls were initiated through the Aim range and Roll Ball controls, without injecting game state.

## BBG-018, 038, 024–026: completed games

For each frame, use the listed Player 1 aims in order; Player 2 uses 0 on every roll. After every Roll Ball activation, wait until the button is available again before the next aim and roll.

- Perfect versus gutter: Player 1 aim 50 twelve times; Player 2 aim 0 twenty times. UI showed 300 and 0, ten Player 1 frame scores of 30, ten Player 2 frame scores of 0, and `Game complete. Player 1: 300. Player 2: 0. Player 1 wins.` Player 1 remained active through tenth rolls 1 and 2, then Player 2 began frame 10 after roll 3; final result appeared after Player 2's second roll. A forced click on the aria-disabled complete button left both cards unchanged.
- Both players aim 50 twelve times each. Player 2 retained the turn through all three tenth-frame strikes; only after the third did the UI show `Game complete. Player 1: 300. Player 2: 300. It's a tie.`
- Both players aim 0 twenty times each. Ten zero frames per player; UI showed 0–0 and a tie. A forced post-completion click did not change either card.
- Mixed Player 1 aims: `41 | 100,37 | 30,42 | 36,50 | 46 | 55 | 47 | 79,57 | 10,30 | 7,30`. Corresponding pinfalls: `10 | 0,10 | 6,4 | 6,4 | 10 | 10 | 10 | 3,7 | 0,6 | 0,6`. Frame scores: `20,16,16,20,30,23,20,10,6,6`; final total 167, Player 2 total 0 and Player 1 wins. This covers strikes, spares and open frames through actual controls.
- The architecture's example 167 sequence has 7, 8 and 9 pinfalls from full racks. Exhaustively checking integer aim 0–100 against the current full-rack contact resolver gives only 0, 1, 3, 6 or 10, so that exact example cannot be entered through controls. The alternative above is a valid 167 game; the previous Tester report separately checked the example in the scoring seam. No change was made to force extra pinfall counts.

## BBG-029–031: pointer and touch

- Mouse: press in lane, drag to 11%, release outside the left edge. Before release, aim changed but pins, score, turn and roll did not; release started one roll. Clicking Roll Ball and pressing/releasing the lane again while rolling did not add a roll. The last in-lane aim remained 11%, and the result was 1 pin down, 9 standing, Player 1 Roll 2.
- Reset; press and drag to 80%, dispatch `pointercancel` with the active pointer ID, then release: status remained Ready, frame 1 roll 1, empty scorecard and ten pins. Reset; drag to 20% and release inside: exactly one roll, 3 pins down, 7 standing.
- Chromium mobile/touch emulation at 390×844: CDP `Input.dispatchTouchEvent` touchStart at lane midpoint, touchMove to 11%, touchEnd; aim became 11 and the throw recorded 1 pin. This is simulated touch, not a physical touch device. Physical touch-only play and assistive-technology output remain unverified.

## BBG-040: initial context failure

Before loading, override `HTMLCanvasElement.prototype.getContext` to return null. The visible `role=alert` said `The 3D game could not start. Check your browser's graphics support and reload the page.` Aim and Roll were aria-disabled. Force-click Roll and activate New Game: the scorecard stayed empty, error remained and Roll stayed unavailable.

## BBG-042: intermediate fall capture

At normal motion, aim 11 and roll. `.factory/9b7e8ff41a60/pin-ready.png` shows the ready rack; `.factory/9b7e8ff41a60/pin-mid-fall.png` captures the canvas during the actual render immediately after direct-contact pin 7 reached fall progress 0.689 (a temporary test-only renderer wrapper sampled the draw input and captured `canvas.toDataURL` immediately after draw; it did not alter rendering or timing). The screenshot shows the far-left contacted pin tipping while the others remain upright. At capture the roll was locked, the first frame still had no recorded roll, and the only falling event was pin 7. The completed result was 1 pin down, 9 standing. To reproduce without instrumentation, use normal motion and capture the lane roughly 1.8 seconds after starting the aim-11 throw, before resolution; timings vary by device.

## BBG-023: local and offline

The preview loaded only the page, local CSS and the two local scripts; requests outside the case were blocked and none occurred. Switching the browser context offline after load still allowed an aim-11 roll and recorded one pin. Because the browser runs on another machine and cannot access `/workspace/repo`, copies of the four served case files were downloaded unchanged to its temporary directory; with the context offline, opening their `file://` index loaded only the four local files and played the same one-pin roll. The actual checkout path could not be opened directly in the remote browser; repeat `file://` against the checkout on the Tester's own machine.

## Checks and handoff

`node --check` passed for `use-case/bowling-ball-game/game.js` and `renderer.js`; `git diff --check` passed. No use-case implementation file or Tester report was edited. Screenshots and this note are developer evidence, not a Tester verdict. Physical touch and local-machine direct-file behavior should be verified independently where available.
