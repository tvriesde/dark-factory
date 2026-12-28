# Triage brief: 3D bowling game

- Source issue: https://github.com/tvriesde/dark-factory/issues/49
- Use-case path: `use-case/bowling-ball-game/`
- Classification: **Update**. The existing bowling game has the same goal and workflow; the request changes its view and adds a second player.

## Request

Make the browser bowling game a realistic-looking 3D experience from the perspective of someone standing in a bowling alley. Players should throw using the mouse and see the ball roll toward the pins. Support two-player gameplay. A 3D JavaScript game framework may be used.

## Constraints and assumptions

- Keep the existing static, self-contained case: no build step, backend, secrets, real user data, or network dependencies. Any 3D framework and assets must work locally.
- Assume two players take turns on the same device; networked play was not requested and conflicts with static-only constraints.
- Preserve existing standard bowling scoring, game progression, restart, responsive behavior, and accessible input alternatives unless the requested changes require otherwise. Review existing artifacts for relevant behavior; prior requirements excluding multiplayer are superseded by this issue.
- The precise gesture, rendering approach, and degree of visual realism are not specified; specialists should resolve them within the request and static constraints.
- No open PR for issue #49 was found in searches for the issue reference, issue number, or title phrase.

## Reviews and decisions

- Normal requirements, UX, scope, architecture, implementation, and verification stages apply.
- Neither optional maintainer approval after scope/design review nor verified Figma design was requested.
- No additional maintainer decisions recorded.
- Current stage: triage complete; next: business analysis of this update.
- Verification note: this environment cannot run commands; the verifying agent must run the applicable checks and browser tests.
