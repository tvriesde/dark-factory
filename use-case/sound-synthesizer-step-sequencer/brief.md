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
  maintainer subsequently authorized proceeding without physical-device and
  screen-reader checks unavailable in this environment.
- Stage: Implemented; Tester passed the feasible checks and Product Manager
  recorded ship for the tested snapshot. Physical listening and screen-reader
  testing remain explicitly unrun per maintainer authorization.
- Next action: Deployment to open a PR containing the exact tested
  implementation and the recorded delivery limitations.
- Checkpoint: The branch is a work-in-progress only and must not be merged
  as a delivery until verification passes and Product Manager records ship.
