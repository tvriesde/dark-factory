# Bowling Ball Game Architecture

## Status

**Architecture: ready** for a static HTML prototype in `use-case/bowling-ball-game/`.

Source issue: not provided. This gap does not block implementation or verification. The plan preserves the requirements, scope, and Pocket Arcade wireframe in `brief.md`, `requirements.md`, `scope.md`, and `design.md`.

## Solution shape

Create a self-contained single-page game using repository-relative HTML, CSS, and vanilla JavaScript only:

- `use-case/bowling-ball-game/index.html` - semantic page structure, masthead, lane, pin rack, aim range, roll and reset controls, status region, and scorecard.
- `use-case/bowling-ball-game/styles.css` - Pocket Arcade styling, lane and pin rendering, 280px to desktop responsive layout, focus styles, animations, and reduced-motion rules.
- `use-case/bowling-ball-game/game.js` - game state, roll resolution, frame progression, standard scoring, DOM updates, animation lifecycle, and reset behavior.

No package manager, build step, backend, external assets, audio, storage, analytics, or network request is needed.

## Reuse and dependencies

Reuse the repository's established use-case convention: static files under `use-case/<slug>/`, lowercase kebab-case, local relative assets, and no Markdown artifacts in the Pages publication output. Follow the existing Pocket Arcade masthead and masthead-to-footer visual pattern used by `use-case/snake-game/`, while keeping this case independent and self-contained.

Preserve all decisions in the upstream artifacts:

- Standard 10-pin rules, including frame 10 extras.
- One aim range and two game actions.
- No persistence or account behavior.
- Deterministic, maintainable local pinfall rather than realistic physics.
- Desktop and mobile layouts based on `design.md`.

## Data model

Keep state in one plain JavaScript object and derive every view from it; do not maintain a second source of truth in the DOM.

```text
state = {
  frameIndex: 0,            // 0 through 9
  rollInFrame: 0,           // 0-based roll within the current frame/rack
  frames: [                 // one entry per frame 0 through 9
    { rolls: [], resolved: false, type: null }
  ],
  rolls: [],                // all raw rolls in chronological physical-roll order
  standingPins: [1..10],    // ids visible in the current rack
  aim: 50,
  isRolling: false,
  isComplete: false,
  status: "Ready. Frame 1, Roll 1.",
  seed: 0                   // optional local pseudo-random seed for each reset
}
```

Additional derived values are allowed but should be recalculated: frame label, current cumulative score, final score, pins remaining, and bonus resolution. Do not mutate old resolved frame entries unless a later bonus roll has newly made them resolvable.

Each raw roll may be stored as an object if needed for frame 10 rack reset behavior:

```text
{ pins: knockedDownCount, standingBefore: 10-or-current-rack-count }
```

## Frame and rack rules

Frames 1-9:

- First roll: start from `[1..10]`. A roll knocking down 10 pins is a strike, marks the frame resolved for eventual bonus scoring, and advances immediately to a fresh rack and the next frame.
- First roll below 10: save the roll, keep only the remaining pins, and enter Roll 2.
- Second roll: knockdowns are limited to pins standing before the roll. If the remaining count reaches zero, mark a spare; otherwise mark open. Advance to a fresh rack and the next frame.
- No frame advances or rack reset occurs while `isRolling` is true.

Frame 10:

- Roll 1: a strike sets the frame's first symbol and resets to a fresh rack for roll 2. A strike does not complete the frame because two extra rolls remain.
- Roll 1 below 10: retain the remaining pins for roll 2.
- Roll 2: if roll 1 was a strike, the rack is a fresh set, and a second strike reset gives another fresh rack; otherwise the available standing pins are the non-knocked pins from roll 1. A spare across the first two rolls gives one extra roll on a fresh rack; an open total gives no extra roll.
- Roll 3: permitted only after a tenth-frame strike or spare and limited to the current rack rules. The game is complete after this roll.

If no external deterministic fixture is required, the app may maintain a reset seed and use an internal pseudo-random function. Pinfall counts must always satisfy `0 <= pins <= standingBefore.length`. The aim value may influence the distribution or selected pin pattern, but no real physics is promised. Cap or remap impossible values, and never mutate the rack before the roll animation resolves.

## Scoring engine

Implement small pure functions in `game.js`:

- `calculateFrame(frameIndex, frames, maybeExtraRolls)` returns `null` until its required bonus rolls exist, otherwise its standard frame score.
- `calculateCumulativeScore(frames, rolls)` returns the sum only of resolved frame totals through the 10-frame array.
- `isGameComplete(state)` encodes the tenth-frame completion conditions.
- `resolveRoll(state, aim)` resolves a bounded pin count and applies frame/rack rules.
- `resetGame()` recreates the initial state and removes stale animation classes and timers.

For frames 1-9, scoring is:

- Strike: 10 plus the next two physical rolls, unresolved until both exist.
- Spare: 10 plus the next physical roll, unresolved until it exists.
- Open: sum of the frame's two rolls, resolved after the second roll.

The cumulative display is the sum of resolved frame scores. It is `—` before resolved confirmed totals or `0` only if an explicit resolved gutter-frame total is part of the model. The scorecard uses `—` for unresolved frame totals and never invents a strike/spare/bonus result.

The perfect game sequence (12 strikes) must produce frame totals 30 for each frame and final total 300. The all-gutter sequence must produce 20 gutter rolls, zero frame totals, and final total 0.

## Interactions and state transitions

Initial state:

- Ten standing pin elements; aim 50%; Frame 1/Roll 1; no frame roll marks or frame totals; Roll Ball enabled; New Game enabled.

Aim input:

- Range input updates `state.aim`, visible target marker, and visible aim text immediately.
- Aim changes do not mutate pin or frame state.
- Changes made while rolling are allowed by the control but must not alter the already-captured roll parameters. The roll captures the aim value when activated.

Roll Ball:

- Guard with `isRolling` and `isComplete` before changing state.
- Set `isRolling`, disable Roll Ball, change text to `Rolling…`, and preserve stable focus.
- Run a short CSS/timeout-based ball travel and pinfall transition.
- Resolve only once, then update pin rack and record the roll; update frame state, status, scorecard, and lane label.
- Re-enable Roll Ball unless the game is complete.

Roll Ball repeated activation, including keyboard activation, is a no-op while disabled or rolling.

New Game:

- Clear all roll records, rack state, frame records, aim, animation classes, status, timers, and completion state.
- Return to ten standing pins, aim 50%, Frame 1/Roll 1, and ready status immediately.

Final state:

- Disable or relabel Roll Ball as `Game Complete`.
- Keep New Game available.
- Display the final cumulative score in status and a clearly identified final score area.
- No ordinary extra roll is accepted after game completion.

## DOM and accessibility

Use static semantic elements and stable IDs rather than rebuilding the whole document:

- `main`, masthead, game heading, lane image, range control, two buttons, status region, and scorecard.
- Lane container uses `role="img"` and an updated accessible label with frame, roll, and standing-pin count.
- Status uses `role="status"` and `aria-live="polite"`; animation progress and pinfall outcome are also textual.
- Aim range uses an accessible label and displays its current text value.
- Pin elements use `aria-hidden="true"` if the lane label and status provide equivalent information.
- Scorecard uses `aria-label="Bowling scorecard, frames 1 through 10"` and 10 labeled frame regions/cells.
- At final completion, keep focus where it is and do not programmatically steal it.

Preserve keyboard behavior:

- Tab order: Aim, Roll Ball, New Game, then any nonessential page links.
- Range supports native Arrow Left/Right.
- Native Enter/Space behavior activates buttons; no custom key handler should double-submit.
- Repeated roll activation is guarded in JavaScript as well as with `disabled`.

## Responsive and visual constraints

At wide widths, use a primary play column and narrow notes column consistent with `design.md`. At mobile widths, stack controls, lane, status, and the scorecard. Avoid horizontal page scrolling at 280px and common mobile widths.

- Scorecard wraps to two rows of five on narrow screens; frame 10 keeps separate extra-roll slots.
- Aim range and action buttons have at least 44px targets.
- Lane, pins, ball, controls, status, and scorecard remain visible without fixed height clipping.
- Use CSS shapes or text for pins and ball; no external font or image dependency.
- Honor `prefers-reduced-motion`: shorten or remove travel and pinfall transitions while retaining textual state updates.
- Keep layout readable and operational in desktop pointer, touch, and keyboard use.

## Sample data and test seams

For manual and automated verification, use these sequences:

- Perfect game: 12 rolls of 10 pins: final 300.
- All gutter: 20 rolls of 0 pins: final 0.
- Mixed known example: `10, 7,3, 9,0, 10, 0,8, 8,2, 0,6, 10, 10,10, 8,1` is 167 with standard scoring.

Keep roll resolution and scoring as separately callable pure functions inside `game.js`, or in a local logic section with no DOM dependency, so Tester can verify scoring sequences without relying on animation timing. UI test paths may drive DOM roll controls repeatedly and wait for the resolved state. Do not add a debug-only API or build-only test dependency solely for production.

## Verification plan

The Tester should verify at least:

1. **Static loading - BBG-001, 023, 028:** Open `index.html` directly and through the local static preview. Confirm no network requests or build step and no stale state in the fresh load.
2. **Ready state - BBG-001, 002, 021:** Ten pins, centered aim, Frame 1/Roll 1, empty scorecard, and no fabricated score.
3. **Aim - BBG-003:** Range pointer/keyboard/touch movement updates target and label, with no frame or pin mutation.
4. **Roll lock - BBG-004, 027:** Roll Ball disables and ignores repeated activation until resolution; no extra pinfall or frame record appears.
5. **Pin limits - BBG-005, 020:** Every resolved roll stays within standing pins, records gutter correctly, and never creates negative pinfall.
6. **Frame progression - BBG-006 through 009:** Verify second-roll rack, strikes, spares, open frames, and rack reset for frames 1-9.
7. **Scorecard - BBG-010:** Frame and roll slots update, frame 10 shows extra slots only when relevant, and frame totals use `—` until resolved.
8. **Bonuses and cumulative score - BBG-011 through 014:** Test unresolved strike/spare bonuses and cumulative totals after each resolved frame.
9. **Tenth frame - BBG-015 through 018:** Test tenth strike, tenth spare, tenth open, extra roll counts, and completion lock.
10. **Restart - BBG-019, 028:** Restart mid-roll, mid-game, and complete-game; confirm pins, aim, scorecard, timers, and status are reset.
11. **Perfect, gutter, mixed games - BBG-024 through 026:** Execute the three sample sequences and confirm exact totals and frame outcomes.
12. **Repeated and impossible actions - BBG-027:** Repeated clicks and keyboard activation during rolling or completion add no records.
13. **Responsive - BBG-022:** At 280px and common desktop/mobile widths verify no horizontal overflow and that controls, lane, status, and scorecard remain usable.
14. **Accessibility and motion - BBG-001 through 028:** Check labels, live status, keyboard order, focus stability, and reduced-motion behavior.
15. **Repository publication:** Confirm build/Pages inclusion copies `index.html`, CSS, JavaScript, and local assets but excludes Markdown and hidden files.

## Tradeoffs and blockers

- A local pseudo-random pinfall approximation is preferable to realistic physics and keeps the prototype static and maintainable.
- A seeded local roll distribution makes behavior reproducible while aim remains meaningful; random timing is not required.
- Score calculation stays independent of animation and DOM timing so all 10-pin rules can be verified directly.
- The source issue URL remains unknown, but it is recorded and not a blocker to a static prototype.
- No visual identity, audio, persistence, network service, or Figma review is introduced because it is outside the approved scope.
