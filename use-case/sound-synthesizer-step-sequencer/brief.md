# Issue 34: Sound synthesizer and step sequencer

- Source: https://github.com/tvriesde/dark-factory/issues/34
- Classification: New use case; no existing case has the same workflow.
- Request: Create an HTML-based sound synthesizer and step sequencer.
- Constraints: A static, self-contained prototype with no backend, build step,
  secrets, real user data, or network dependencies.
- Gates: The issue originally required a verified Figma design; the maintainer
  waived that gate in chat. No scope and design approval pause was requested.
- Maintainer decisions: On 2026-12-08, the maintainer authorized skipping
  Figma design work for issue 34, superseding the original issue gate.
- Stage: Implemented and retested after one targeted fix. Independent
  verification is blocked and delivery is on hold: physical listening,
  screen-reader and complete contrast and responsive checks remain unverified
  in this environment. See `verification.md` and `scope.md`.
- Next action: Obtain independent physical-audio, screen-reader, contrast,
  and complete 320 px and 1280 px interaction evidence against the checkpoint,
  then have Tester update the verdict and Product Manager reconsider delivery.
- Checkpoint: The branch is a work-in-progress only and must not be merged
  as a delivery until verification passes and Product Manager records ship.
