# Bowling Ball Game Scope

## Product outcome
Let a one-player browser user aim and throw a bowling ball naturally with mouse or touch dragging while completing the standard 10-pin game on a taller, responsive lane. Preserve the existing range and button controls for keyboard and touch users.

## Smallest valuable scope
Update the existing static bowling game to add press-drag-release lane aiming and throwing, increase the lane play area to 420px on desktop and 330px/300px on mobile, and preserve complete 10-pin bowling behavior and the existing Aim, Roll Ball, and New Game controls.

## Must-have criterion IDs
- BBG-029 through BBG-033
- BBG-001 through BBG-028 remain in scope because existing behavior must be preserved.

## Exclusions
- Speed or force-based throwing and any drag-threshold model.
- Realistic ball weight, spin, lane oil, or professional pin trajectories.
- A mouse-only interaction replacement for existing controls.
- Multiplayer, accounts, leaderboards, persistence, matchmaking, backend, APIs, analytics, network play, or external assets.
- Audio, additional settings, visual identity changes, and source issue-link maintenance.

## Tradeoffs
- Use press-drag-release with horizontal aim only; no gesture strength or launch-force model.
- Pointer and touch use the lane, while the existing Aim range and Roll Ball remain keyboard and touch alternatives.
- Taller lane heights take precedence over an incremental design change; desktop lane height becomes 420px, 330px at mobile widths above 360px, and 300px at 360px and below.
- Preserve existing Pocket Arcade layout, controls, scorecard, 780ms roll-lock behavior, and standard 10-pin rules.
- Treat the missing source issue URL as an intake reference gap, not a blocker for implementation.

## Source issue
Not provided. The request is recorded in `.factory/2aa5c8c71880/brief.md` and `use-case/bowling-ball-game/sessions/issue-update.jsonl`.

## Scope decision
**ready**

Rationale: The brief, requirements, and design agree on the update's interaction and measurable lane heights. BBG-029 through BBG-033 define the mouse/touch behavior and responsive dimensions, while BBG-001 through BBG-028 protect existing gameplay. No material maintainer choice or Figma gate remains unresolved.

## Material decision needed
None. Mouse/touch press-drag-release behavior and lane heights are settled for implementation. No visual or physics embellishments are required.

## Delivery review
**ship**

Rationale: The changed implementation files (`index.html`, `styles.css`, and `game.js`) match the agreed scope: pointer drag-to-aim and release-to-throw, the exact 420px/330px/300px lane heights, and retention of existing controls and 10-pin behavior. The design is marked ready, with its interaction and responsive layouts documented; no Figma gate remains. `verification.md` reports pass with evidence for BBG-029 through BBG-033, preserved behavior, responsive dimensions, keyboard controls, reset, scoring functions, and static operation. The factory confirms that the Tester pass covers these exact implementation files.

Follow-up: No blocking risk identified. The static preview emitted a non-impacting `/favicon.ico` 404, and full perfect/gutter/mixed sequences were checked through scoring functions rather than full UI runs; these do not contradict the passing evidence or agreed must-haves.
