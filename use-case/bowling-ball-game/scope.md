# Bowling Ball Game Scope

## Product outcome
The player sees the existing bowling ball clearly red in all normal visible gameplay states, without changing the game's layout, controls, physics, scoring, reset behavior, or accessibility.

## Smallest valuable scope
Update the existing static bowling game presentation so the ball's visible main fill is red while preserving the current shape, size, position, motion, lane, pins, controls, and all gameplay behavior.

## Must-have criterion IDs
- I46-AC1 through I46-AC7
- Existing baseline: BBG-001 through BBG-028

The issue-specific IDs are used for the red-ball change. Existing BBG IDs remain must-haves for unchanged bowling behavior and should be retained as-is during requirements reconciliation.

## Exclusions
- Changing ball size, shape, position, motion, lane, pins, layout, responsive breakpoints, controls, physics, frame scoring, reset, or terminal behavior.
- Adding a shade picker, settings UI, badge, new control, animation, sound, game mode, asset, backend, network dependency, or build step.
- Replacing or removing existing visual details except as needed for the red main fill.
- Maintainer approval or Figma evidence beyond the documented ready design fallback; neither gate was requested.

## Tradeoffs
- Use a clearly recognizable medium-to-bright red with sufficient lane contrast; no exact shade or Pantone was requested.
- Preserve the existing highlight and darker edge treatment where available instead of redesigning the ball.
- Keep the red local and static through the existing implementation assets; do not add a new remote dependency.
- Preserve the existing lane label, status region, Tab order, aim bounds, and keyboard bindings.

## Source issue
- [tvriesde/dark-factory#46](https://github.com/tvriesde/dark-factory/issues/46)

## Scope decision
**ready**

Rationale: The request is narrow and the requirements and design agree on a presentation-only red fill across initial, aiming, rolling, at-rest, reset, and terminal states. The existing static implementation model is preserved, no new player decision or external design gate is requested, and no maintainer choice is material. Existing game behavior remains a regression must-have rather than scope expansion.

## Material decision needed
None. A clearly recognizable red is sufficient; if a maintainer later requires an exact brand shade or finish, that is a new design decision rather than a blocker to this scope.

## Delivery review
Deferred until implementation and verification are complete. Do not ship with a failing verification verdict, unmet must-haves, or missing core-flow evidence.
