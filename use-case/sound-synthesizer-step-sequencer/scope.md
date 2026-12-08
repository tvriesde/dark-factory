# Scope: Sound synthesizer and step sequencer

- **Source:** [Issue #34](https://github.com/tvriesde/dark-factory/issues/34)
- **Scope decision:** `ready` — on 2026-12-08 the maintainer waived Figma
  design work for issue #34. Revised AC-1 replaces that gate, and the ready
  annotated-wireframe handoff in `design.md` meets it. Architecture and
  implementation may proceed within this scope; no separate scope or design
  approval pause was requested.
- **Delivery verdict:** `hold` — the independent retest for issue #34 is
  `blocked`, not passing. Physical listening, accessibility and complete
  responsive interaction evidence for must-haves remains missing.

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
interaction notes in `design.md`. This decision does not waive any other
criterion or independent delivery review.

No material decision is currently needed to proceed. Resolve any proposed
material scope change explicitly rather than silently widening or reducing
the agreed scope.

## Delivery review and follow-up

Reviewed on 2026-12-08 against issue #34's agreed scope and independent
retest in `verification.md`:

- The ready annotated design satisfies revised AC-1; the maintainer waived
  Figma, not independent verification or any other must-have.
- The actual `index.html`, `styles.css` and `sequencer.js` were inspected:
  they implement the local single-pattern interface, controls, audio
  scheduling and responsive layout within the agreed boundaries. The
  tester's working-tree snapshot reports those three files and
  `architecture.md` as untracked, and the brief, requirements, design,
  scope and session log as modified; `verification.md` records the retest.
  The tester identifies base `ebaf5ca` and content hashes. A repository-wide
  change list and current hashes could not be independently confirmed with
  the available file-reading tools; Triage must reconcile the full diff and
  tested implementation snapshot before delivery.
- The tester passed AC-1, AC-3–AC-4, AC-8–AC-9 and AC-11–AC-15, including
  retests of the two prior audio-recovery defects. AC-2, AC-5–AC-7, AC-10
  and AC-16–AC-17 remain blocked. Browser-rendered audio and programmed
  playhead evidence are useful but do not establish physical audibility,
  waveform and volume perception, or the complete audible core flow.
  Screen-reader announcements, complete contrast and control operation at
  both required widths remain unverified. Timing measurements are of
  rendered audio, not a guarantee of speaker or operating-system latency.
- A minor favicon 404 remains; it is not by itself a reason to waive or
  fail a must-have. The brief's stage and next action still describe the
  earlier checkpoint and need updating by Triage. Web Audio cannot reliably
  detect muted or disconnected physical output; arbitrary foreground stalls
  also cannot be guaranteed away. Escalate to Triage if AC-15 or AC-8 is
  interpreted as requiring those universal guarantees.

**Next actions:** Arrange independent checks on an unmuted physical device:
listen to Preview, all waveforms and volume changes, the full programmed
notes-and-rests loop, live edits and Stop/replay, and repeat audition and
playback offline after loading. Complete screen-reader announcements and
contrast checks, and operate every control and error state at 320 and
1280 px. Record results against the tested implementation hashes, or retest
after implementation changes; reconcile the full changed-path list and the
minor favicon issue. Triage should update the brief and arrange the missing
checks. Reconsider delivery only with an independent passing verdict,
evidence for every must-have and the full core flow, and resolved or
explicitly followed-up remaining risks. No material scope change is
authorized or needed to request these checks.
