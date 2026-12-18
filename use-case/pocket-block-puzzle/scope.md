# Pocket Block Puzzle Scope

Source issue: #39 - https://github.com/tvriesde/dark-factory/issues/39

## User outcome

A visitor can open a static, original falling-block puzzle, play a complete run with keyboard or touch controls, pause or restart, and reach a clear game-over state.

## Smallest valuable scope

Deliver one responsive, complete 10x20 falling-block puzzle in the existing `use-case/pocket-block-puzzle/` directory. The player can start, move, rotate, soft drop, hard drop, clear lines, score, level up, pause/resume, restart, and finish a run. The implementation uses only local HTML, CSS, JavaScript, and assets, with no account or network dependency.

## Must-have criterion IDs

PBP-01, PBP-02, PBP-03, PBP-04, PBP-05, PBP-06, PBP-07, PBP-08, PBP-09, PBP-10, PBP-11, PBP-12, PBP-13, PBP-14, PBP-15, PBP-16, PBP-17, PBP-18, PBP-19, PBP-20, PBP-21, PBP-22, PBP-23

## Exclusions

- Hold piece and ghost-piece previews
- Multiplayer, accounts, profiles, online sharing, analytics, or network scores
- Persistent high scores and leaderboards
- Native app packaging or device-hardware integration
- Commercial Game Boy/Tetris branding, logos, artwork, fonts, or sounds
- Any design or implementation not supported by the local static-use-case contract

## Tradeoffs

- Exact scoring values, line-milestone interval, and fall-speed curve are deferred to implementation, but the implementation must document them consistently and visibly or inferably.
- One dedicated clockwise touch control is preferred, with counter-clockwise support retained where the design can accommodate it.
- Sound is omitted. A ghost preview and hold slot are omitted unless separately approved by a future scope change.
- The original wireframe-fallback design is sufficient; no Figma gate was required or requested.

## Review gates

- Maintainer approval after scope/design: Not requested; no approval decision is needed to proceed.
- Verified Figma design: Not required; design status is `wireframe-fallback` and it is the implementation source.
- Repository static contract: Preserved; no build step, backend, secrets, real user data, or external network dependency.

## Scope decision

**ready** - The issue outcome, requirements, and design provide a coherent playable scope with no unresolved blocker. The brief also authorizes implementation details for presentation, scoring, and speed to be resolved in normal design and architecture work.

## Material decision

No maintainer decision is required. Figma, hold, ghost, persistent scores, and sound remain excluded under the current issue.

## Delivery verdict

**pending** - Implementation, verification evidence, and the final changed-file comparison do not exist yet. Delivery review must remain pending until architecture, implementation, and tester artifacts are complete.
