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

**hold** - preliminary, before implementation and issue-specific verification.

- The inspected `index.html`, `styles.css` and `game.js` still describe the earlier flat, single-scorecard game; the 3D and two-player must-haves are not yet delivered. The actual changed-file list could not be checked in this command-disabled environment and must be compared during delivery review.
- `verification.md` reports a pass for an earlier update, not issue #49. It is not evidence that the present issue's must-haves or core flow pass. Design is ready with wireframe fallback and no requested Figma gate.
- Follow-up: architecture and developer must implement the agreed scope; Tester must verify the current implementation and record an issue #49 pass with core-flow evidence, including mouse roll in depth, both-player turn/scoring and tenth-frame completion, reset during interaction, graphics failure, responsive/accessibility and local/offline operation. Triage/product review must compare the actual changed files, current verification, design and remaining risks before any ship verdict.
