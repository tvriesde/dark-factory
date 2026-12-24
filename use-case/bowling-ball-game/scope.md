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

- Changed implementation files: `index.html`, `styles.css`, and `game.js` only. These implement the agreed static game and stay within the smallest valuable scope and exclusions.
- Verification: `.factory/d8c14a970ebf/verification.md` reports **pass** for the current implementation snapshot. It provides browser evidence for initial state, aiming, animation/input guard, pin bounds, responsive layouts, restart, completed game UI, and scoring cases including perfect, gutter, and mixed games.
- Must-haves and core flow: BBG-001 through BBG-028 are met per the Tester report. A full randomized browser game reached completion with a locked final state and working restart; the scoring engine was also checked against specified game sequences.
- Design: `design.md` is `design: ready` using the documented wireframe fallback. No Figma or maintainer review gate was requested, so no gate was waived.
- Remaining risk/follow-up: deterministic UI-driven perfect-game, all-gutter, and mixed-sequence runs were not performed; the scoring logic was directly verified, and the complete UI flow was exercised with a randomized game. Consider deterministic end-to-end fixtures in future test coverage; this is non-blocking for this delivery.
- Source issue: not provided; recorded as an intake reference gap, not a delivery blocker.
