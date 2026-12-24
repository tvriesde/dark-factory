# Developer verification

## Files produced
- `use-case/bowling-ball-game/index.html`
- `use-case/bowling-ball-game/styles.css`
- `use-case/bowling-ball-game/game.js`

## Run
Open `use-case/bowling-ball-game/index.html` directly, or serve the repository root locally with `python3 -m http.server 4173` and visit `http://localhost:4173/use-case/bowling-ball-game/`.

## Acceptance mapping
- BBG-001-003, 019, 021-023, 028: semantic ready-state markup, aim range, lane/pins/ball, reset, relative assets, responsive CSS, and empty scorecard are implemented.
- BBG-004-009, 020, 027: guarded roll action, 780 ms animation lock, bounded rack pinfall, second-roll rack, frame advancement, gutter handling, and reset timer clearing are implemented.
- BBG-010-014: ten-frame scorecard and cumulative/strike/spare/open scoring functions are implemented.
- BBG-015-018, 024-026: tenth-frame strike/spare/open branches, completion lock, and pure scoring logic cover perfect, gutter, and mixed sequences.

## Evidence
- Standard score cases are isolated in `window.BowlingGameLogic.calculateCumulativeScore` and `calculateFrame`.
- The pure logic is reachable as `window.BowlingGameLogic` for direct browser-console verification of perfect and gutter sequences.
- No external assets, scripts, fonts, network calls, storage, or build tools are used.
- Responsive rules cover 280px, mobile portrait, and wide desktop layouts.

## Unexecuted checks
The environment has no execute profile or browser automation, so browser rendering and automated score-sequence execution remain for Tester.

## Deviation
No approved-artifact deviation; implementation follows the ready scope, wireframe, and architecture.
