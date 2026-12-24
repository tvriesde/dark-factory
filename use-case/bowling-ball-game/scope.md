# Bowling Ball Game Scope

## Product outcome
Allow a one-player browser user to complete a standard 10-pin bowling game on a responsive, self-contained HTML/CSS/JavaScript page, with aim control, animated rolls, pin state, accurate frame scoring, restart, and clear final results.

## Smallest valuable scope
Deliver a static, local game that implements one complete ten-frame game, one horizontal aim control, one roll action, visible pinfall and standing-pin state, frame-by-frame standard scoring, tenth-frame extras, a new-game reset, and responsive desktop/mobile presentation. Audio, accounts, networking, persistence, and realistic physics are excluded.

## Must-have criterion IDs
- BBG-001 through BBG-028

## Exclusions
- Multiplayer, accounts, leaderboards, matchmaking, persistence, backend, APIs, analytics, or network play.
- External artwork, assets, or network dependencies.
- Realistic lane, ball, spin, oil, weight, or professional pin physics.
- Sound and nonessential settings or progression systems.
- Source issue-link creation or issue maintenance.

## Tradeoffs
- Use a local CSS/JavaScript pinfall approximation rather than realistic physics so the game remains deterministic, static, and maintainable.
- Use the Pocket Arcade responsive layout and wireframes as the design fallback because no Figma or maintainer visual gate was requested.
- Adopt standard 10-pin rules; any arcade simplification or themed visual identity is intentionally deferred to a later decision.
- The aim control affects the visible target and roll resolution; exact physical trajectories are not part of the outcome.

## Source issue
Not provided. The source issue link is an intake reference gap, not a blocker to requirements or implementation.

## Scope decision
**ready**

Rationale: The brief, requirements, and design are internally aligned on the static HTML implementation, and no material maintainer decision or review gate is blocking a first complete version. The missing issue URL is recorded but does not change the scope.

## Material decision needed
None to start implementation. A later maintainer decision could add a distinct visual identity, Figma source, audio, or a simplified bowling mode, but these are not required for the smallest valuable scope.

## Delivery review
**ship**

- **Current implementation:** The latest revision changes `game.js` and `styles.css` from the previously reviewed implementation; `index.html` remains unchanged. The full implementation is limited to `index.html`, `styles.css`, and `game.js`, all within the agreed static game scope and exclusions.
- **Verification:** `use-case/bowling-ball-game/verification.md` reports **pass** for the current implementation (snapshot `3ff4500eecb5`); the factory confirms the Tester covered these exact implementation files. Browser checks retested keyboard focus during the roll lock and after resolution, repeated activation guards, scoring, tenth-frame progression, restart, responsive layout, and static local-resource loading.
- **Must-haves and core flow:** BBG-001 through BBG-028 are met per the Tester report. Core-flow evidence includes full browser games, all tenth-frame completion paths, and restart; perfect, all-gutter, and mixed exact sequences were also checked using the production scoring functions.
- **Design:** `design.md` remains `design: ready` with the documented wireframe fallback. No Figma or maintainer design gate was requested or waived.
- **Remaining risks/follow-ups:** Direct `file://` launch, screen-reader announcement quality, physical touch devices, and publication were not tested. Perfect-game and all-gutter exact sequences were scoring-function checks, not deterministic full UI runs; consider deterministic UI fixtures in later test coverage. These are non-blocking given the passed verification and exercised end-to-end flows.
- **Intake/deployment follow-up:** No source issue link was provided. The brief records that deployment PR creation previously failed with HTTP 403 due to missing permissions; a maintainer must grant PR creation access before deployment can proceed. This is a deployment prerequisite, not a reason to hold the verified implementation.
- **Decision:** Ship this exact Tester-verified implementation. Do not expand scope to address the listed follow-ups before delivery.
