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

## Delivery review

**Not yet reviewed for issue #51.** The current design and issue #51 criteria are ready for architecture and implementation, but there is no issue #51 verification evidence to establish delivery. Existing implementation, architecture, verification and prior scope conclusions refer to issue #49 and cannot substantiate the new must-haves. Do not ship until BBG-041–044 and inherited applicable criteria have passing verification and core-flow evidence, with design status and remaining risks reviewed against the actual changed files.

**Follow-up for delivery review:** Compare the issue #51 implementation files with this scope; verify aimed individual hits, direct and chain falls, unaffected pins, zero and partial pinfall, strike-only-on-ten, animation completion before result finalization, and rack/score/next-roll agreement. Recheck inherited behavior and record any limitations or outstanding risks before deciding ship or hold.
