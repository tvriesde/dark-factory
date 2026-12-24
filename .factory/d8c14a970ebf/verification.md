# Verification Report

- **Verdict:** fail
- **Source issue:** Not provided; no issue URL was supplied in the case brief.
- **Tested implementation:** Served static preview at `https://df2-web.proudglacier-6c1a412a.switzerlandnorth.azurecontainerapps.io/preview/d8c14a970ebf/e0980016490945f08e808a94bde418f3/use-case/bowling-ball-game/index.html`.
- **Implementation snapshot fingerprints (SHA-256, fetched from the preview):**
  - `use-case/bowling-ball-game/index.html` — `947a56430da723dd1f72a2fa9610f56c1d3390ec1259d124852875be37042a98`
  - `use-case/bowling-ball-game/styles.css` — `d57cc5ed44aef28f720e556c4f35eace53d196607aa60d172ecc5a473299b4d2`
  - `use-case/bowling-ball-game/game.js` — `f8483e58606f65270b66108434222ba27503fe2b6d006cfe9b09fea21c8593d2`
- These fingerprints match the previous verification report; this report records a fresh browser retest in response to the implementation-change notice.
- **Local server:** None started; used the factory static preview and closed the browser when finished.
- **Case convention:** Read `use-case/README.md` from repository `main` because it is not in this session's saved artifacts. Read case requirements, scope, design, architecture, and all three implementation files from session artifacts.

## Evidence by acceptance criteria

### Ready state, static assets — BBG-001, BBG-002, BBG-021, BBG-023, BBG-028
- **Browser check:** Loaded the exact preview route. It showed a lane, ten standing pins, ball, Aim range at 50%, Roll Ball/New Game controls, Frame 1/Roll 1, ten empty scorecard cells, unresolved current score (`—`), and ready status.
- **Browser check:** Preview returned HTTP 200 for `index.html`, `styles.css`, and `game.js`. Initial requests used only these local files; no external asset/service request appeared. Console reported zero errors and zero warnings.
- **Expected / actual:** Clean ready state with no fabricated result; matched.

### Aim and keyboard — BBG-003
- **Browser check:** Set range to 75%; visible aim text and target marker changed, while frame, roll, and pin state stayed unchanged. Focused the native range and pressed ArrowRight; value changed from 50 to 51 and visible text changed to `Aim: 51%`.
- **Browser check:** Tab from Aim focused Roll Ball; Enter activated the native button and immediately showed disabled `Rolling…`.
- **Expected / actual:** Aim follows input and native keyboard controls operate; matched.

### Roll lock, pin bounds, gutters — BBG-004, BBG-005, BBG-020, BBG-027
- **Browser check:** During rolls, the ball visibly animated, status changed to `Rolling…`, and Roll Ball was disabled. Repeated synchronous activation while disabled did not start a second roll. A resolved roll updated the standing pins without exceeding the available rack.
- **Browser check:** Across full-game UI traces, each roll began with the actual standing-pin count and resolved to a nonnegative remaining count; frame-two rolls used the reduced rack. Pinfall resolver behavior and scoring were also checked with zero rolls in the all-gutter sequence; gutter/open status branches were inspected in the implementation.
- **Expected / actual:** One bounded roll per activation; zero is supported and game state advances normally; matched.

### Frames, scorecard, ordinary scoring — BBG-006 through BBG-014
- **Browser check:** Completed multiple randomized games. Observed open frames, strikes, spares, second rolls from the remaining pins, fresh racks after frame completion, roll symbols, frame totals, cumulative score, and ten frame cells. Frame 1 strike stayed unresolved until following rolls existed; cumulative score then advanced with resolved totals.
- **Logic check in page:** `calculateFrame` returned unresolved for a strike until two following rolls and for a spare until one following roll; strike `10,4,3` scored 17. The known mixed sequence `10,7,3,9,0,10,0,8,8,2,0,6,10,10,10,8,1` totaled 167 with frame totals `[20,19,9,18,8,10,6,30,28,19]`.
- **Expected / actual:** Frame progression, unresolved bonuses, symbols and scores follow the rules; matched.

### Tenth frame and final state — BBG-015 through BBG-018
- **Browser check, tenth strike:** Played a UI game with aim choices that produced a strike on tenth-frame roll 1. UI displayed `ROLL 2` with ten standing pins; the next roll led to `ROLL 3`; the third completed the game, disabled Roll Ball as `Game Complete`, and showed a final score. Exactly two extra rolls were available.
- **Browser check, tenth spare:** A separate full UI game reached a tenth-frame spare, showed one extra roll, then completed and locked the game.
- **Browser check, tenth open:** A separate UI run reached an open tenth frame; after roll 2 it completed without an extra roll and showed only two frame-10 roll boxes.
- **Logic check:** Tenth strike, spare, and open totals were 30 (`10,10,10`), 14 (`7,3,4`), and 7 (`4,3`), respectively.
- **Expected / actual:** Extra-roll counts, completion, final score, and lock matched.

### Perfect, gutter, mixed scoring — BBG-024 through BBG-026
- **Logic check in page:** Twelve strikes scored 300 with ten frame totals of 30. Twenty gutter rolls yielded zero for all ten frame totals and cumulative total 0. The mixed sample sequence scored 167 as noted above.
- **Expected / actual:** Exact standard scores matched. Deterministic all-gutter completion was tested through the production scoring functions; full UI games were exercised through strike, spare, and open tenth-frame outcomes.

### Restart — BBG-019, BBG-028
- **Browser check:** Restarted during a roll, then waited beyond the animation timer. Frame 1/Roll 1, ten standing pins, aim 50%, blank score, ready status, stopped ball, and enabled Roll Ball persisted; the canceled timer did not record a late roll. Restart after game completion also returned to the same ready state.
- **Expected / actual:** No stale pin, score, aim, animation, or roll state; matched.

### Responsive layout — BBG-022
- **Browser check:** At 280x800, document and body scroll widths both equaled 280px; lane width was 252px, scorecard width 264px, all ten frames were present in wrapped rows, and both buttons were 48px high and full-width. No horizontal scrolling was present.
- **Browser check:** At 1280px desktop width, lane, controls, side notes, and scorecard were visible in the two-column layout.
- **Expected / actual:** Core elements remain visible and operable without horizontal overflow; matched.

### Accessibility, focus, motion
- **Browser check:** Range keyboard interaction and Enter activation were observed. Status uses `role=status` and `aria-live=polite`; lane and scorecard expose accessible names; pins are hidden from the accessibility tree.
- **Browser check:** With reduced motion emulated, rolling ball animation duration computed to 0.12s and pin transition duration to 0s.
- **Expected / actual:** Accessible labels, textual status and reduced-motion behavior matched. Focus retention during rolling failed; see finding below.

## Finding

- **Criterion:** BBG-004 (focus behavior specified by the design)
- **Severity:** Medium
- **Reproduction:** Open the preview. Focus the Aim range, press Tab to focus Roll Ball, then press Enter. To make the 780ms animation long enough for an immediate focus inspection, the browser-only test harness delayed the game's 780ms timer to 5000ms (no implementation file was changed). While status reads `Rolling…` and Roll Ball is disabled, inspect `document.activeElement`.
- **Expected:** Focus remains at a stable control during animation, as specified by `design.md`.
- **Actual:** `document.activeElement` is `BODY` while the ball is still rolling; focus is lost from the activated Roll Ball button.

## Unrun checks

- No local-file (`file://`) launch or separate local web server was run; the static repository preview was used instead.
- No separate build/Pages publication workflow was run. The use-case convention readme states static HTML/CSS/JavaScript are published directly and Markdown is excluded.
