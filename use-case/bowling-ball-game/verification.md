# Verification - Bowling pinfall update

- **Verdict:** fail
- **Source issue:** https://github.com/tvriesde/dark-factory/issues/51
- **Tested revision:** `37be9daba243c57cdbc05470e20c8496dfdcd514`; implementation working tree clean before this report.
- **Implementation SHA-256:** `game.js` `8d3f88b9bf125862315900d17985068c3a5db6593ffc934b763038399faafa9a`; `renderer.js` `845cbf31a6bcd5875a38e310a49a10ddf21207202f6991b5ec06fa1d413c4263`; `index.html` `2b67bf2797cc9102ab422394323a02649dd0619de3ceaf0b71bd5eb079a5421a`; `styles.css` `1d7a1dd387ef44993ee6449abb823b1c241f390a29749b95ecdc7eb20c11de4a`.
- **Environment:** Chromium via preview proxy, directly at `/use-case/bowling-ball-game/`, served from the checkout. The server was stopped afterwards. Tests used real browser controls. Full games and isolated screenshot poses used a test-only requestAnimationFrame clock; no game state was injected. Normal-time rolls and touch emulation were also exercised separately. Screenshots taken in the remote browser were visually inspected but are not available in the checkout.

## Findings

### BBG-022, BBG-042 - medium - fall is not visually readable

At 390 x 844, open the route, set Aim to 11 and roll. Expected: the contacted pin visibly tips and settles, distinguishable from the nine upright pins, with a readable rack at narrow width. Actual: the entire rack is about 30 CSS pixels wide, with each pin only a few pixels wide; the falling pin, its orientation and the other individual pins are not distinguishable at ordinary scale. At 1280 x 720, a captured half-fall pose enlarged approximately sevenfold showed the affected pin looking shorter but still upright, rather than visibly tipping; the depth-directed fall is strongly foreshortened. The resolved pin is drawn (visible as a small horizontal shape on the left of the enlarged rack), so the prior disappearance defect is fixed, but the required observable tip is not established by drawing a pose alone. Normal-time rolling remained locked at 1.6 seconds and resolved to one pin, so the issue is not premature scoring.

For deterministic inspection, intercept requestAnimationFrame in the browser without changing game state, activate Aim 11 and Roll Ball, then deliver timestamps 0 and approximately 1710 ms with reduced motion disabled. The status is still rolling and pin 7 is halfway through its 650 ms fall. Inspect the canvas at its ordinary desktop/mobile size and compare the enlarged crop around the rack. With Aim 50, captured contact and chain poses showed the ball reaching the head pin and pins changing height, but the close overlapping, foreshortened shapes did not make individual secondary contacts visually verifiable. This leaves the visible contact-chain part of BBG-035/041 unverified as well.

### BBG-031 - low - physical touch retest unrun

Reproduce on a physical touch device: drag horizontally on the lane and release. Expected: aiming and a single throw work without a mouse. Actual: physical hardware was unavailable. Chromium mobile/touch emulation at 390 x 844, using touchStart/move/end, changed aim to 11 and recorded one pin; this is not physical-device evidence.

### BBG-023 - low - exact checkout-path file retest unrun

Reproduce with networking unavailable: open the checkout's `use-case/bowling-ball-game/index.html` directly in a local browser and play a roll. Expected: the local assets load and the game plays. Actual: the browser runs on another machine and `file:///workspace/repo/use-case/bowling-ball-game/index.html` returned `ERR_FILE_NOT_FOUND`; the checkout has no installed local browser. Static-route loading requested only the page, CSS and two local scripts; after loading, taking the browser context offline and rolling Aim 11 worked. This does not verify opening the actual checkout file offline.

## Criterion evidence

- **BBG-001-003, 021, 028, 034:** Browser ready state showed Player 1, Frame 1, Roll 1, ten pins, empty scorecards, Aim 50 and Roll Ball. Keyboard and pointer changed aim. Visual inspection showed a bowler's-eye lane, dimensional ball and shaded rack. The small rack legibility issue above applies especially on mobile.
- **BBG-004-009, 020, 027:** Browser Aim 11 recorded one and nine standing; a second roll at 20 recorded two, ending Player 1's open frame with Player 2's fresh rack. Aim 0 produced gutters; Aim 50 produced strikes. The mixed full game included spares. A forced repeat during the first roll added no roll.
- **BBG-010-014, 024-026, 036-037:** Full browser-control games produced Player 1 perfect 300 versus Player 2 all-gutter 0, and a mixed game 167 versus 0. Mixed Player 1 frame aims were `41 | 100,37 | 30,42 | 36,50 | 46 | 55 | 47 | 79,57 | 10,30 | 7,30`; displayed frame scores were `20,16,16,20,30,23,20,10,6,6`. Player 2 rolled aim 0 twice per frame. Player 1 remained active until a frame ended; Player 2 then played that frame. These games exercised pending bonuses and separate scorecards.
- **BBG-015-018, 038:** In the perfect/gutter game Player 1 completed three tenth-frame strikes before Player 2 began frame 10; the 300-0 winner appeared only after Player 2's two gutters. Forced post-completion activation left the scorecard unchanged. In a separate game Player 1's tenth aims `30,42,50` produced six, spare and a fresh-rack bonus; Player 2's `50,30,42` produced strike, six and spare, then the 20-20 tie. The rack was fresh after earned resets and had four standing after the six-pin bonus roll.
- **BBG-019, 039:** Reset during the second roll after a partial hit, then waiting 2.4 seconds in a normal-time session, left the ready status. Keyboard-started roll reset also restored Aim 50 and the ready state without accepting a stale callback.
- **BBG-022:** Browser document width matched the 390px mobile viewport with no horizontal scrolling. Rack readability fails as described above; do not treat fitting the viewport as a pass.
- **BBG-023:** Route assets and offline-after-load passed; direct checkout file test unrun, as described above.
- **BBG-029-031:** Mouse drag to 11 changed aim without changing ready status; release outside used 11 and produced one result despite a repeated click. Pointer cancellation after dragging to 80 produced no roll. Keyboard ArrowRight changed Aim 50 to 51; Tab and Enter activated Roll, with focus retained and aria-disabled true during resolution. Touch emulation passed; physical touch unrun.
- **BBG-032-033:** Superseded, not applicable.
- **BBG-035, 041-044:** Aim 11 produced an isolated one-pin result; Aim 20 on the remaining rack produced two; Aim 0 and 50 produced zero and ten. Mid-fall and settled canvas images were independently visually inspected. The previously missing settled pose is now drawn, and the partial rack and score agree, but its fall and the chain are not adequately legible as described in the finding. No-contact, partial and strike counts were reflected in the UI, and the next roll used the remaining rack.
- **BBG-040:** Before page load, forcing canvas context initialization to return null displayed the graphics alert and aria-disabled Roll; forced activation left the first frame empty.

## Checks and limitations

`node --check` passed for both scripts and `git diff --check` passed. The route and all three required assets returned 200; an automatic `/favicon.ico` request returned 404 and generated a console error. No game asset failed. The browser displayed the captured images, but its filesystem is separate from the checkout, so the new screenshots were not retained as repository artifacts. Spoken screen-reader output was not tested. No implementation files were edited.
