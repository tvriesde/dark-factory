# Scope: Sound synthesizer and step sequencer

- **Source:** [Issue #34](https://github.com/tvriesde/dark-factory/issues/34)
- **Scope decision:** `blocked` — the proposed scope is defined, but the
  mandatory MCP-created Figma design and independently verified node are
  missing. Do not start implementation until AC-1 is satisfied.
- **Delivery verdict:** `hold` — there is no implementation or passing
  verification evidence for this issue in the case workspace.

## User outcome and smallest valuable scope

A visitor can audition a synthesized sound, program a single 16-step
sequence of notes and rests, and start and stop its audible loop. The
prototype runs locally from static files, supports editing and playback
without a network, and resets its temporary state on reload.

The minimum includes the specified sound and tempo controls, live editing,
transport feedback, validation and audio recovery, keyboard access and
responsive layouts. The details in `requirements.md` are prototype
assumptions, not additional features requested by the issue. The layouts in
`design.md` are proposals, not a verified Figma design.

## Must-have criteria

All current criteria in `requirements.md` are must-haves for issue #34; none
is waived or deferred:

- **AC-1–AC-2:** MCP-created and verified Figma node before implementation;
  static, self-contained, offline-capable operation.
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

## Blocker and material decision

`design.md` records that Figma MCP is unavailable and no destination is
approved or created; there is no verified node or inspection evidence.
Connecting MCP and authorizing a destination are separate requirements.
Triage should request a connected, writable Figma MCP session and maintainer
authorization of an editable file or a specific team and optional project,
with suitable access. UX must create the design using MCP, independently
inspect its nodes, and record links and verification evidence in `design.md`
before implementation.

No separate maintainer scope or design approval pause was requested. The
destination authorization is not such a pause. No product scope decision
from the maintainer is currently needed; any proposed material scope change
must be resolved rather than silently made.

## Delivery review and follow-up

- The case workspace contains the brief, requirements, draft design and
  session record; no `index.html`, implementation assets or
  `verification.md` were found. The repository diff was not available for
  this review, so actual changed files have not been independently checked.
- AC-1 is unmet. AC-2–AC-17 have no implementation or test evidence;
  in particular, there is no core-flow evidence for audition, programming,
  looping and stopping. A draft wireframe is not Figma verification.
- Remaining risks include browser audio and gesture restrictions, timing
  tolerance, offline operation, accessibility and narrow-screen usability.

After the Figma gate is satisfied, proceed with implementation and testing.
Before reconsidering delivery, compare the actual changed files with this
scope, review current design evidence and a passing `verification.md` for
issue #34, including evidence for every must-have and the full core flow,
and resolve or explicitly follow up any remaining risks. Never ship on a
non-passing verdict, an unmet must-have, or missing core-flow evidence.
