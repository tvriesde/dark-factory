# Bowling Ball Game Verification

- **Verdict:** fail
- **Source issue:** No issue link provided; intake request is recorded in `.factory/f10d86badf62/brief.md`.
- **Tested revision / snapshot:** Session implementation snapshot served from the factory preview; implementation file `use-case/bowling-ball-game/index.html`, SHA-256 `dedbb9631e5bbf6725ff4828f0627ca3ce36e3d8026ee2de3ec763743dc43333` (8734 bytes). This is the current session snapshot, not a Git commit.
- **Changed paths:** `use-case/bowling-ball-game/index.html` (developer handoff reports only this implementation path changed).

## Evidence

### FAIL - BBG-029/BBG-031/BBG-032/BBG-036 - Assets and rendered experience
**Severity:** critical

Manual/browser: Loaded `https://df2-web.proudglacier-6c1a412a.switzerlandnorth.azurecontainerapps.io/preview/f10d86badf62/864bd8ef2b5f456facbcfbe58d3146ed/use-case/bowling-ball-game/` at 1280x720 and 390x844.

- Browser console contains 404 errors for `game.js` and `styles.css`.
- The lane is rendered at 530px desktop and 450px narrow, but the external stylesheet is absent, so ball/pins/layout are not styled and the ball has a 0px height (desktop/narrow measurement: ball width 1264px/374px, height 0px).
- The required visible instructions remain in the DOM, but the complete styled interaction is unavailable.

Expected: the existing CSS/JS assets load and render the taller styled lane with a usable ball. Actual: both assets 404 in the preview and no usable 2D ball target is present.

### FAIL - BBG-030/BBG-031/BBG-032/BBG-033/BBG-034 - Mouse gesture cannot execute
**Severity:** critical

Manual/browser: At 390x844, attempted a real mouse swipe from the apparent ball location (195,263), a press elsewhere, a short/no-movement release, and a horizontal swipe.

- The `ball` element has 0px height and cannot be targeted as a ball; the drag did not enter `ball.dragging` state.
- Valid, outside, click, and horizontal attempts left frame `FRAME 1`, roll `ROLL 1`, pins standing `10`, score `—`, and status unchanged.
- The valid swipe did not advance the existing game or show pinfall/status feedback.
- No active dragging state was observable, and no invalid-gesture cancellation status appeared.

Expected: press on ball starts feedback; valid upward release launches one roll; invalid gestures cancel and announce “Swipe up to throw. Try again.”; outside release cleans up. Actual: no gesture can be performed against a usable target and game state never changes.

### FAIL - BBG-002 through BBG-028 - Core gameplay/lifecycle unverified and unavailable
**Severity:** high

Manual/source: `game.js` 404s, so the existing scoring, animation, frame progression, pin state, completion lockout, and reset logic are not loaded in the browser. Repeated sample fixture or complete-game play cannot be verified.

- Initial values visible in static markup: frame 1, roll 1, ten pins, score `—`.
- Browser input did not change those values after a valid swipe.
- Tenth-frame, strike/spare/open, complete-game, reset state, and repeated-input lockout were not exercised with a functioning JS game.

Expected: existing ten-frame lifecycle remains playable. Actual: core gameplay is unavailable because `game.js` does not load.

### FAIL - BBG-022/BBG-023/BBG-036 - Narrow layout and overflow
**Severity:** high

Manual/browser: At 390x844, lane width 374px and lane height 450px, document scroll width 390px; no horizontal overflow was reported. However, this is unstyled layout and not evidence of a usable taller game surface because the ball and pins lack their stylesheet rules and the lane children are not visibly usable.

Expected: responsive layout keeps ball/pins/control/scorecard visible and usable with the lane visibly taller. Actual: only the lane's inline height survived; external layout and game element styling are missing.

### PASS - static markup partial checks
**Severity:** informational

Manual/source: The served HTML snapshot contains ten pin elements, frame/roll labels, scorecard container, New Game button, exact requested ready/status instruction, and hides the old aim and Roll Ball controls in markup/CSS declarations.

This pass does not substitute for runtime behavior: the external CSS/JS assets are missing and the core flow failed.

### PASS - New Game reset target remains in markup
**Severity:** low

Browser: New Game remains present in the DOM and the inline reset listener updates the status to the ready instruction. This pass is limited to the inline listener; it was not used to validate a functioning in-memory reset because `game.js` is unavailable.

## Unrun/unresolved checks
- Perfect game, all-spares, and open-game fixture progression through `game.js`.
- Tenth-frame extra-roll behavior and completion lockout.
- Ball drag feedback and release-outside behavior with functioning CSS/JS assets.
- Desktop/narrow styled screenshots, scorecard readability, focus order, and console cleanliness after assets load.
- Keyboard/tab/focus checks beyond DOM presence; New Game focus behavior could not be validated as a complete styled flow.

## Re-test notes
Changes to the implementation or asset paths require a fresh preview load and a fresh browser pass. The preview must serve `styles.css` and `game.js` at their relative URLs, and the styled ball must have a non-zero target size.
