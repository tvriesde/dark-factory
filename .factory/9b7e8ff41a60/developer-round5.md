# Developer recheck: issue #51, restored-browser retry

## Outcome and implementation

Ready for independent Tester retest, not a replacement for `verification.md`.

Changed `use-case/bowling-ball-game/renderer.js` only among implementation files:

- Render the complete pin surface, rather than the half-surface intended for the original lane camera. The oblique close-up previously exposed the missing half, making pins look thin and skewed.
- Rigidly rotate each pin's whole body during tipping, including its cross-section, and lift the fallen radius off the floor. Previously only the centerline tipped and the body collapsed in height.
- Depth-sort mesh faces using each view's actual viewing direction; sort close-up pins and ball together using their moving centers. Ball/contact visibility no longer depends on drawing the ball over every pin.
- Give the close-up additional headroom so the isolated pin's head stays inside the panel while it tips. Retain the already-designed synchronized lane and close-up, temporary secondary-contact links, controls and responsive layout.

No collision geometry, contact event, score, timing, input, rack transition or HTML/CSS change. No new UI, dependencies or runtime services. No deviation from the current UX-approved close-up design. Specialist-owned artifacts and the verification report were not edited.

## Run

From the repository root:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open `http://127.0.0.1:8000/use-case/bowling-ball-game/`. Disable browser cache or hard reload to avoid reusing the previous renderer. Browser checks below used the checkout served through the factory preview, Chromium, and reduced motion disabled.

## Acceptance mapping and observed checks

| Criteria | Reproducible check and observed result |
| --- | --- |
| BBG-022/042 | At both 390x844 and 1280x720, New Game, Aim 11, Roll Ball. At 1710 ms, pin 7 visibly leans diagonally, with its full head/body inside the close-up; nine other pins have distinct upright silhouettes. At 2600 ms, pin 7 is visibly lying on the deck and remains present, with nine upright pins. Inspected browser screenshots at ordinary CSS scale, not just renderer inputs. |
| BBG-035/041/042 | At both sizes, New Game, Aim 50, Roll Ball. At 1200 ms the rolling ball is visible immediately in front of the rack in both views; at 1750 ms the leading pins are tipped and secondary pins are beginning to move, with temporary source-target links. At 2644 ms the outermost chain pins are nearly settled and the inner pins are horizontal. Contact sources 2→4 and 3→6 precede 4→7 and 6→10. All screenshots use the unchanged collision events/trajectory. |
| BBG-043/044, 006/009/036 | At each size, Aim 11 records one with nine standing. Next Aim 20 records two, resolves Player 1 frame 1 as 3, and hands Player 2 a clean ten-pin rack. Aim 50 on a new rack records a strike and hands off a clean rack. Scores stay pending during the frozen mid-fall/chain views. Document width equals viewport width in all these states. |
| BBG-019/028/039 | Reset during Aim 11's mid-fall; deliver the old later timestamp. Ready status, Aim 50, full upright rack and empty cards remain; no stale result. Reset also clears previously settled poses. |
| BBG-015–018/024/025/027/038 | Complete browser-control game: Player 1 Aim 50 every roll, Player 2 Aim 0 twice per frame. Player 1 retains all three tenth rolls with fresh racks, then Player 2 completes. Final result: 300–0, Player 1 wins. Forced click after completion leaves scorecard unchanged. |
| BBG-015/016/038/044 | Separate browser-control game: first nine frames both players use two Aim 0 throws. Player 1 tenth aims 50,11,20: racks 10 after strike, 9 after isolated bonus hit, fresh Player 2 rack after last bonus. Player 2 tenth aims 30,42,50: six leaves four standing, spare gives fresh bonus rack, last strike completes 13–20 and Player 2 wins. |
| BBG-004/031/042 | Native-time mobile-emulated Aim 11 roll, with no synthetic clock: still locked at the 1700 ms observation; resolves to one pin, nine standing. 138 native animation callbacks were observed, with maximum inter-callback gap 33.4 ms in this run; no page errors. Touch-only CDP start/move/end changed Aim to 11 and produced exactly one recorded roll. This is emulation, not real-phone evidence. |
| BBG-023 | Served route uses local HTML/CSS/two scripts. A fresh native-time browser context played Aim 11 after being taken offline following load. Actual direct-file opening was intentionally not repeated: the maintainer explicitly waived it. |

Syntax checks for `game.js` and `renderer.js`, `git diff --check`, and static HTTP 200 passed. Current-page console had no errors. No project test runner or build/dependencies were added.

## Persisted visual evidence

All paths below are under `.factory/9b7e8ff41a60/`. These are actual browser PNGs copied back to this checkout, not canvas mocks. Lane-element screenshots preserve ordinary CSS resolution: mobile 346x429, desktop 912x550. The close-up remains approximately the same readable size in both; it is not an enlarged post-capture crop.

| View | Aim 11 mid-fall | Aim 11 settled | Aim 50 ball arrival | Aim 50 early chain | Aim 50 final fall |
| --- | --- | --- | --- | --- | --- |
| 390x844 | `mobile-aim11-mid.png` | `mobile-aim11-settled.png` | `mobile-aim50-ball.png` | `mobile-aim50-chain.png` | `mobile-aim50-final-fall.png` |
| 1280x720 | `desktop-aim11-mid.png` | `desktop-aim11-settled.png` | `desktop-aim50-ball.png` | `desktop-aim50-chain.png` | `desktop-aim50-final-fall.png` |

Aim 50 final-fall images are at 2644 ms, less than 1 ms before the last two chain events finish; the score is intentionally uncommitted. After completion a strike immediately hands off a fresh rack, so these images must not be interpreted as a committed strike-result rack. Aim 11 settled images are after commit and demonstrate retained fallen geometry.

For exact frozen-pose reproduction, add this test-only initialization in Playwright **before navigating**; do not put it in the application:

```js
await page.addInitScript(() => {
  let next = 1;
  const callbacks = new Map();
  window.requestAnimationFrame = callback => {
    const id = next++;
    callbacks.set(id, callback);
    return id;
  };
  window.cancelAnimationFrame = id => callbacks.delete(id);
  window.stepRoll = time => {
    const batch = [...callbacks.values()];
    callbacks.clear();
    batch.forEach(callback => callback(time));
  };
});
```

Set the viewport, load the route, fill `#aim` with `11` or `50`, click `#roll-button`, then call `stepRoll(0)` and `stepRoll(1710)` for the isolated mid-fall. Use 2600 for its committed result. For the strike use 1200, 1750, 2644, then 3000 for commitment. Capture `#lane` to avoid Playwright's control-click scrolling placing the upper close-up outside a viewport-only screenshot. No game state is injected. For ordinary play omit the initialization entirely.

## Remaining independent verification

Tester must retest visual readability and gameplay on these exact files; screenshots and this developer check are evidence, not the Tester verdict. Physical phone hardware is unavailable here; the maintainer said they will test on a real phone. Direct checkout-file testing is no longer a delivery gate per the maintainer. Spoken screen-reader output was not checked. No other untestable path blocked this rework.
