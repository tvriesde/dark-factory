# Bowling Ball Game Scope

## Source and decision

- **Source issue:** No GitHub issue link or number was provided; the request is recorded in `.factory/f10d86badf62/brief.md`.
- **Scope status:** `ready` — this is a focused update to the existing bowling game workflow.
- **Rationale:** The requested interaction and lane-height change are bounded by the current requirements and design. No material maintainer decision is needed.
- **Design gate:** `design: ready`; annotated wireframes are included in `design.md`. No Figma review gate or human approval was specified, so none is being waived.

## User outcome

A player throws by pressing the on-lane ball, swiping upward with the mouse, and releasing; the ball visibly follows the drag and the release launches one roll. The track is visibly taller at desktop and narrow/mobile widths while pins and ball remain usable. Existing ten-pin play and scoring continue to work.

## Smallest valuable scope

1. Replace the separate aim-and-roll interaction with a direct upward mouse drag starting on the ready ball, including clear drag feedback, release handling, and cancellation of invalid gestures.
2. Increase the track's vertical play area at desktop and narrow/mobile widths without clipping its game elements.
3. Update throw instructions and ready/cancel status to match the gesture.
4. Preserve the existing game lifecycle, pinfall, standard scoring, scorecard, progress/status, responsive presentation, and New Game reset; do not broaden or redesign them.

## Must-have criteria

- **BBG-029:** Instructions accurately describe click-ball, swipe-up, release; no separate aim/roll sequence is required.
- **BBG-030:** A press on the ready ball starts a drag; a press elsewhere does not throw.
- **BBG-031:** The ball follows the pointer or otherwise clearly indicates an active drag.
- **BBG-032:** A valid upward swipe and release launches exactly one roll through the existing game flow.
- **BBG-033:** Clicks without sufficient upward movement and non-upward drags cancel without changing game state; the ball returns ready and status remains understandable.
- **BBG-034:** Release outside the ball ends the gesture and cannot leave it stuck dragging.
- **BBG-035:** Input during animation or after completion cannot cause overlapping or extra scoring rolls.
- **BBG-036:** The track is visibly taller at the same desktop and narrow/mobile viewport sizes, with ball and pins visible and usable.
- **Preservation baseline:** BBG-001–028 remain intact, especially ten-frame progression, standard scoring, responsive usability, and New Game reset.

## Exclusions

Multiplayer, accounts, leaderboards, persistence, network/backend features, realistic bowling physics, new assets/audio, unrelated visual redesign, horizontal aiming, and new control modes. No broad accessibility work beyond the gesture's understandable instruction and feedback is included.

## Tradeoffs and constraints

- Use a direct pointer/mouse drag and existing arcade simulation; no separate aim slider or roll button remains necessary.
- A modest upward-distance threshold may distinguish intentional swipes from clicks; exact threshold is implementation detail, but invalid gestures must not consume a roll.
- No exact height increment was requested; use a clear increase on both viewport classes while preserving responsive layout.
- Keep the implementation static, self-contained, and free of external runtime dependencies.

## Delivery review

- **Verdict:** Pending; this scope review is not a delivery review.
- **Reason:** No implementation changes or `verification.md` are present yet, so changed-file conformance, must-have evidence, verification verdict, and remaining delivery risks cannot be assessed. Do not treat this as approval to ship; run a delivery review after implementation and testing. A delivery review must record `ship` or `hold`; any non-passing verification, unmet must-have, or missing core-flow evidence requires `hold`.
