# Bowling Ball Game Scope

- **Source issue:** https://github.com/tvriesde/dark-factory/issues/49
- **Use case:** `use-case/bowling-ball-game/` (update)

## User outcome

Two people sharing a browser can take turns bowling a complete ten-pin game, throwing with a mouse and watching a ball roll toward pins in a realistic-looking alley viewed from the bowler's position. Each player can follow their own score and see the final result.

## Smallest valuable scope

Replace the existing flat lane with the ready design's recognizable 3D alley, perspective, dimensional ball and pins, lighting and visible rolling motion. Keep mouse/touch drag-to-aim and release-to-throw, plus the Aim range and Roll Ball keyboard/touch alternatives. Support two same-device players alternating complete frames, independent standard scoring and tenth-frame bonuses, final scores and winner/tie, and immediate New Game reset. Keep the responsive, accessible, static and offline operation and show an accessible error if required graphics cannot initialize.

## Must-have criterion IDs

- **BBG-001 through BBG-031:** preserved gameplay, scoring, responsive operation and controls, interpreted per player as specified in `requirements.md`.
- **BBG-034 through BBG-040:** 3D scene and roll, two-player turn and state independence, final result, cancellation/reset and graphics failure.
- **BBG-032 and BBG-033:** superseded for this issue; the former fixed 2D lane heights do not apply. Responsive visibility and no horizontal page scrolling remain required under BBG-022.

## Exclusions

- Network play, matchmaking, accounts, customization, leaderboards, persistence, backend services and real user data.
- Professional ball physics, spin, lane oil, exact pin trajectories, gesture strength, audio or a particular framework or visual theme.
- Build steps, external runtime assets or services, analytics and credentials.

## Tradeoffs

- Alternate complete frames, including tenth-frame bonus rolls; two players share one device rather than playing online. Both complete frame 10 before the result.
- Horizontal aim is sufficient; do not add force controls. Preserve accessible range, button and touch input alongside the mouse gesture.
- Require the design's legible perspective, dimensional objects and shading rather than photorealism or professional simulation. Any permitted rendering approach and assets must work locally without a build or network dependency.
- Use the documented responsive wireframes, not the superseded fixed 2D lane heights. A graphics failure must be explicit and prevent rolls, not silently fall back to a falsely playable state.

## Scope decision

**ready**

The issue-specific brief, requirements and ready design align on the smallest outcome and its measurable criteria. Design uses annotated wireframes; neither optional maintainer approval nor verified Figma was requested. Normal architecture, implementation and tester reviews remain required. No material maintainer decision is needed; rendering technology and visual details within these constraints are for architecture and implementation.

## Delivery review

**ship** - issue #49 verification passes for the implementation confirmed by the factory.

- Reviewed the implementation files reported changed: `index.html`, `styles.css`, `game.js` and new local `renderer.js`. They implement the agreed perspective alley, mouse/touch and keyboard controls, two independent players, scoring, restart and explicit graphics failure without a runtime network dependency or build. The separate renderer is permitted by architecture; no scope expansion identified.
- `verification.md` records an issue-specific pass covering BBG-001-031 and BBG-034-040. Core-flow evidence includes a real mouse throw and visible animation, frame handoffs and independent scoring, complete browser games with final scores and winner/tie, reset during animation, graphics failure, responsive layouts and local static-preview loading. BBG-032-033 remain superseded, not waived. The factory confirms that the pass covers the current implementation files.
- Design remains ready with annotated wireframes; neither human review nor verified Figma was requested. No material decision is outstanding.
- Remaining limitations: direct `file://` loading, a physical touch device and a screen reader were unavailable; static preview, touch emulation and accessibility inspection passed. Reset during a drag or impact is not separately evidenced in the test report, although the implementation clears pending pointer and animation state. Follow up with those checks when suitable devices or a local browser are available; report any regression. This review environment cannot run commands or independently inspect the Git changed-file list, so it relies on the developer handoff and factory file coverage confirmation.
