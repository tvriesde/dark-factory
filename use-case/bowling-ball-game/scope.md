# Bowling Ball Game Scope

- **Source issue:** https://github.com/tvriesde/dark-factory/issues/51
- **Use case:** `use-case/bowling-ball-game/` (update)

## User outcome

A player can aim a bowling throw at individual standing pins. The ball's visible path and contact determine which pins fall; pins outside the contact chain remain standing. The player sees each affected pin fall in an animation, and the rack, roll count and score agree. A strike is recorded only when the first roll clears all ten pins.

## Smallest valuable scope

Update the existing bowling game's pin-resolution behavior and impact presentation to meet BBG-041–044. Reuse the horizontal aim and ball-roll interaction: make aim direct the ball toward a targeted standing pin, resolve only ball-to-pin and visible pin-to-pin contacts, animate each affected pin before finalizing the roll, and preserve the unaffected rack for the next eligible roll. Keep the existing frame progression, scoring, player state, controls, responsive layout, accessibility and static/offline constraints. Use a coherent local collision approximation; professional physics is not required.

## Must-have criterion IDs

- **BBG-041–044:** Individual targeting and contact-based pinfall; observable per-pin fall animation; exact partial/zero pinfall and strike validation; agreement between rack, scorecard, next roll and scoring rules.
- **Inherited behavior remains in scope:** **BBG-001–031 and BBG-034–040** continue to apply as specified in `requirements.md`; this update does not waive existing gameplay, scoring, two-player, accessibility, responsive, static-operation, reset or graphics-failure criteria.
- **Superseded:** **BBG-032–033** remain inapplicable because they specify fixed dimensions for the replaced 2D lane. Responsive behavior remains required by BBG-022.

## Exclusions

- Online multiplayer, accounts, persistence, backends, leaderboards or player customization.
- Professional physics, exact real-world trajectories, pin/ball spin, lane oil or throw-strength controls.
- A separate pin-selection UI, new game modes, unrelated visual redesign, or changes to inherited behavior beyond what is necessary for contact-based pinfall and its animation.
- External runtime assets/services, build steps, analytics or real user data.

## Tradeoffs

- Retain the existing horizontal aim as the targeting control; do not add a pin selector. The path must make the chosen target legible and actually determine contact.
- A simple local collision approximation is acceptable, but no unrelated or random pin count may determine the result. Pins may fall through direct contact or a visibly connected pin-to-pin chain only.
- Keep the post-impact rack visible until affected pins have completed their observable fall; update the roll result and frame flow only after resolution so animation, rack and score remain consistent.
- Prioritize understandable, testable contact and pinfall over professional simulation or photorealism.

## Scope decision

**ready**

The issue-specific requirements define measurable pinfall and animation criteria, and the UX design is marked ready with annotated wireframes and covers those criteria. The brief requests neither maintainer approval nor verified Figma, so neither gate is imposed or waived. No material maintainer decision is needed; collision approximation and animation details can be selected by architecture and implementation within the constraints above.

## Delivery review — issue #51

**ship** — Tester passed the current implementation, with independent browser and visual evidence for BBG-041–044 and applicable inherited criteria in `verification.md`. The evidence covers an isolated animated hit, a visible chain, unaffected pins, zero/partial/strike outcomes, delayed scoring, and a subsequent roll against the remaining rack. Complete games, controls, reset, graphics failure and responsive layouts were also checked.

The reviewed implementation uses contact-based resolution in `game.js`, synchronized pin-deck and lane rendering in `renderer.js`, and responsive sizing in `styles.css`; `index.html` retains local controls and assets. These changes fit the agreed collision approximation and preserved game flow. The ready annotated-wireframe design includes the close-up; Tester's current visual inspection closes its previously unverified readability. Neither optional maintainer-approval nor verified-Figma gate was requested.

**Remaining risks and follow-up:** The maintainer will test physical touch on a real phone; touch emulation passed but is not physical-device evidence. Per the later maintainer instruction, opening directly from disk is not required; served static operation and offline-after-load were checked. Other browser engines and spoken screen-reader output were not tested. This review environment cannot run commands or browser checks; the Tester report supplies the verification and source inspection. Triage should carry these limitations and the phone follow-up into delivery.
