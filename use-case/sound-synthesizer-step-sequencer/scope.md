# Scope: Sound synthesizer and step sequencer

- **Source:** [Issue #34](https://github.com/tvriesde/dark-factory/issues/34)
- **Scope decision:** `ready` — on 2026-12-08 the maintainer waived Figma
  design work for issue #34. Revised AC-1 replaces that gate, and the ready
  annotated-wireframe handoff in `design.md` meets it. Architecture and
  implementation may proceed within this scope; no separate scope or design
  approval pause was requested.
- **Delivery verdict:** `ship` for the tested snapshot — independent
  verification passes the required feasible checks. The maintainer authorized
  the unavailable physical-device listening and screen-reader checks as
  explicit limitations; neither is represented as passed.

## User outcome and smallest valuable scope

A visitor can audition a synthesized sound, program a single 16-step
sequence of notes and rests, and start and stop its audible loop. The
prototype runs locally from static files, supports editing and playback
without a network, and resets its temporary state on reload.

The minimum includes the specified sound and tempo controls, live editing,
transport feedback, validation and audio recovery, keyboard access and
responsive layouts. The details in `requirements.md` are prototype
assumptions, not additional features requested by the issue. The layouts in
`design.md` are the finalized annotated-wireframe handoff, not evidence of a
working implementation.

## Must-have criteria

All current criteria in `requirements.md` are must-haves for issue #34; none
is waived or deferred:

- **AC-1:** Before implementation, a ready issue #34 design with annotated
  wireframes for 1280 px and 320 px and the specified interaction,
  recovery, keyboard and responsive notes. The finalized `design.md`
  satisfies this revised criterion; Figma is not required.
- **AC-2:** Static, self-contained, offline-capable operation.
- **AC-3–AC-6:** Initial state, step and pitch editing, waveform and volume
  controls, and audible preview and sound changes.
- **AC-7–AC-12:** Ordered looping and playhead, measured timing, tempo,
  live changes, stop and replay behavior, and reset on reload.
- **AC-13–AC-15:** Tempo validation, empty-pattern guidance, and audio
  failure recovery.
- **AC-16–AC-17:** Keyboard and accessible state support, and usable
  layouts at 320 px and 1280 px.

## Exclusions and tradeoffs

- One monophonic pattern, 16 steps, 12 pitches and four basic waveforms
  favor an immediately usable instrument over synthesis complexity.
- No multiple tracks, polyphony, presets, advanced envelopes or effects,
  MIDI or external instruments, recording or export.
- No saved or shared patterns, accounts, collaboration, backend, build step
  or runtime network dependencies. Reload deliberately loses the pattern.
- Timing precision, audible output, error recovery, accessibility and
  responsive usability remain essential despite the small prototype scope.
  Their verification cost is not a reason to waive them.

## Decision and material questions

The maintainer's chat decision, recorded in `brief.md`, supersedes the
original Figma gate. Revised AC-1 retains a design handoff requirement, met
by the issue-linked, ready 1280 px and 320 px annotated wireframes and
interaction notes in `design.md`. The maintainer separately authorized
proceeding without physical-device listening and unavailable screen-reader
testing; these remain disclosed unrun checks, not waived product behavior.

No material decision is currently needed to proceed. Resolve any proposed
material scope change explicitly rather than silently widening or reducing
the agreed scope.

## Delivery review — issue #34

- **Delivery verdict: `ship` for the tested snapshot.** The independent
  `verification.md` verdict is pass for required feasible checks, with
  evidence for AC-1–AC-17 and the core configure, audition, sequence, edit,
  stop and replay flow. No must-have is marked failed or blocked. The
  maintainer's 2026-12-08 authorization accepts the unavailable
  physical-device listening and screen-reader checks as delivery limitations;
  it does not waive product behavior or represent those checks as passed.
- **Design:** `design.md` remains ready and revised AC-1 is met by the
  annotated 1280/320 wireframes and interaction handoff. The Figma waiver is
  recorded; no Figma work is claimed.
- **Implementation review:** Inspected the case's actual `index.html`,
  `styles.css` and `sequencer.js`. They implement the bounded static
  single-pattern instrument, local audio controls/scheduling, and responsive
  interface without widening the agreed feature scope. The inline favicon
  removes the reported missing-icon request. Independent retest measured
  disabled Preview text contrast at 5.0036:1, above the 4.5:1 target.
- **Verified snapshot:** `verification.md` identifies tested base
  `fdd6edb3682cd5b23074da8c2bc194c1ade5124b` and tested working-tree
  implementation hashes: `index.html`
  `528cd628bf4a675c3f2ff2e60441e2caea037ded718219ca3e2a701c84d7418c`,
  `styles.css`
  `dce2de722605370fc86b245d079c41490db74e58d3a63ba672bca31804853269`,
  and `sequencer.js`
  `7b4e7ec0c30ba73b04076141aad8c7bc78382cdf57e51da72900da3b6f7e2537`.
  The tester states `sequencer.js` is unchanged from the prior tested
  snapshot; index and styles contain the favicon and contrast fixes. These
  are working-tree contents, not a claim that they are committed at HEAD.
  Delivery must use this tested implementation snapshot; any implementation
  change requires retest.
- **Accepted limitations and residual risks:** Physical listening of
  Preview, waveform/volume differences and the full sequence was not run;
  browser audio-graph evidence verifies generated signals and timing, not
  that a person heard output from a physical device. Screen-reader
  navigation/announcements were not run; browser accessibility snapshots,
  keyboard checks and visible focus are the available evidence. Web Audio
  cannot reliably identify muted/disconnected physical output, and measured
  audio-clock timing does not guarantee speaker/OS latency or performance
  through arbitrary foreground stalls. These are explicit limitations, not
  passing test results. Browser checks did pass the favicon fix, responsive
  widths, feasible keyboard/control flows, audio graph behaviors, recovery,
  and the quantitative contrast retest.

**Follow-up:** Triage/Deployment should ensure the delivery contains the
tested implementation hashes above and reconcile the complete delivery diff
against the case artifacts. Preserve the two authorized unrun checks and
audio-device/timing caveats in handoff; do not describe them as passed.
Retest if implementation changes. No further product-scope decision is
needed for this delivery.
