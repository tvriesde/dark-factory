# Issue 34: Sound synthesizer and step sequencer

- Source: https://github.com/tvriesde/dark-factory/issues/34
- Classification: New use case; no existing case has the same workflow.
- Request: Create an HTML-based sound synthesizer and step sequencer.
- Constraints: A static, self-contained prototype with no backend, build step,
  secrets, real user data, or network dependencies.
- Gates: The issue originally required a verified Figma design; the maintainer
  waived that gate in chat. No scope and design approval pause was requested.
- Maintainer decisions: On 2026-12-08, the maintainer authorized skipping
  Figma design work for issue 34, superseding the original issue gate. The
  maintainer subsequently requested proceeding without further testing.
- Stage: Implemented and retested after one targeted fix. Additional checks
  found disabled Preview text below the design's contrast target. Physical
  listening and screen-reader testing remain unavailable. Tester verdict is
  fail and delivery remains on hold; see `verification.md`.
- Next action: Resolve the contrast finding and obtain a passing independent
  Tester verdict and Product Manager delivery decision before deployment.
  The maintainer requested no further testing, but the delivery workflow
  requires a Tester pass.
- Checkpoint: The branch is a work-in-progress only and must not be merged
  as a delivery until verification passes and Product Manager records ship.
