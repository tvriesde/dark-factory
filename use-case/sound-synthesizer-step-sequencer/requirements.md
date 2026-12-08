# Requirements: Sound synthesizer and step sequencer

- **Source:** [Issue #34](https://github.com/tvriesde/dark-factory/issues/34)
- **Classification:** New use case.
- **Status:** `ready` for design and scope review; no requirements question
  blocks progress.
- **Design handoff:** The maintainer authorized skipping Figma design work in
  chat on 2026-12-08, superseding issue #34's original Figma gate. AC-1
  replaces that gate with the annotated-wireframe handoff below. UX must
  finalize `design.md` before implementation; scope must also be revisited.
  No separate scope or design approval pause was requested.

## Sources and boundaries

**Requested:** An HTML sound synthesizer and step sequencer. The original
Figma gate was waived by the maintainer's later decision above. The brief and
repository rules require a static, self-contained prototype: no backend,
build step, secrets, real user data, or network dependencies.

**Safe prototype assumptions:** The instrument, controls, ranges, defaults,
audio behavior and accessibility details below are choices for a usable first
version, not features expressly specified in the request. They may be
revisited in design and scope review. An annotated-wireframe handoff follows
the repository workflow and the brief's next action; it is not a request for
Figma work.

**Material unknowns:** The issue does not specify instrument complexity,
visual style, persistence, or a supported-browser matrix. The assumptions
below allow work to proceed without a maintainer decision. There are no
blocking questions; a different product intent for any of these choices would
need a scope decision.

**Existing behavior:** This is a new case with no existing implementation or
visitor flow to preserve. AC-2 through AC-17 are unchanged from the prior
requirements; their IDs remain in place. AC-1 is explicitly replaced below.
Future updates must retain IDs for unchanged behavior.

**Downstream artifacts:** The checkpoint's `design.md` and `scope.md` still
describe the superseded Figma gate. Their owners must update those artifacts;
requirements readiness does not mean design, scope, implementation or
delivery is ready.

## Actors, outcome and prerequisites

- **Visitor:** Configures sounds and a repeating sequence and listens to it.
- **Browser and audio output:** Generate and play the sound locally.
- **UX designer and reviewer:** Finalize and review the annotated wireframes
  and interaction handoff before implementation.
- **Outcome:** The visitor can audition a synthesized sound, program a
  sequence of notes and rests, and start and stop its audible loop.
- **Prerequisites:** The page is loaded from a static host or local server in a
  current browser with JavaScript and audio support, with working audio
  output. A visitor gesture is needed to start audio; the device must not be
  muted for audible verification.

## Flows

### Main flow

1. The visitor opens the page, sees the synthesizer and 16-step sequencer,
   and starts with an empty pattern and stopped transport.
2. The visitor selects a waveform and volume, selects a step, chooses its
   pitch, and enables it. They may audition the selected pitch while stopped.
3. The visitor enables and edits other steps, sets a tempo, and starts
   playback. Enabled steps sound in order; disabled steps are rests.
4. The visitor observes the current step as the sequence repeats. They may
   edit steps, waveform, volume or tempo during playback.
5. The visitor stops playback; the pattern and settings remain available for
   further editing and replay in the current page session.

### Alternate and error flows

- **Empty pattern:** Starting with no enabled steps leaves playback stopped
  and explains how to add a note.
- **Edit while playing:** Changes apply as specified in the rules below; the
  visitor need not restart the loop.
- **Invalid tempo:** The visitor sees the permitted range and the last valid
  tempo remains in effect. They can correct and apply the value.
- **Audio unavailable or blocked:** The page explains that audio could not
  start and suggests checking browser audio permission or device output.
  Editing remains possible and the visitor can retry through a user gesture.
- **Reload:** The temporary pattern and settings reset to their defaults.

## Rules and assumptions

- **BR-1 [Requested]** The prototype runs locally in the browser after its
  static files are loaded, without runtime network dependencies or a backend.
- **BR-2 [Assumed]** One monophonic, looping pattern has 16 ordered steps,
  four steps per beat. Every step has an enabled/rest state and one pitch.
  Available pitches are the 12 chromatic notes C4 through B4, using standard
  equal temperament with A4 at 440 Hz.
- **BR-3 [Assumed]** Initially all steps are rests, each pitch is C4, step 1
  is selected, the waveform is sine, volume is 30%, and tempo is 120 BPM.
  Audio does not start on page load.
- **BR-4 [Assumed]** Waveforms are sine, square, triangle and sawtooth. The
  selected waveform is used for newly triggered notes. Volume is adjustable
  from 0% to 100% and affects sounding notes immediately; 0% is silent.
  Preview sounds the selected step's pitch for half a second, even if the
  step is a rest. Preview is available only while stopped; a new preview
  replaces any previous preview, and Play stops an active preview.
- **BR-5 [Assumed]** Tempo is a whole number from 40 to 240 BPM, inclusive.
  Applying an empty, non-numeric, fractional or out-of-range value shows an
  error and retains the last valid tempo. A valid applied value clears the
  error and takes effect at the next step boundary if playing.
- **BR-6 [Assumed]** Play starts at step 1 and loops after step 16. An enabled
  note sounds for half its step duration; a rest is silent. Edits to a step
  take effect when that step is next reached, and waveform changes affect
  the next triggered note. At 120 BPM, a step is 125 ms and a loop is 2 s.
- **BR-7 [Assumed]** Stop silences playback, clears the current-step
  indication and preserves the pattern and settings. The next Play starts
  at step 1. Starting with an empty pattern does not start the transport.
- **BR-8 [Assumed]** State is temporary: no account, saving or persistence.
  Reloading restores the initial state.

## Acceptance criteria

The criteria implement the requested outcome using the assumptions above.
They are numbered for traceability, not priority.

### Design and delivery constraints

- **AC-1 [Replaced]:** The original MCP-created and verified Figma requirement
  is waived for issue #34. Before implementation, `design.md` identifies
  issue #34, marks the design ready, and contains annotated wireframes for
  1280 px and 320 px layouts. Its annotations or accompanying interaction
  notes describe setup, preview, editing, play and stop, tempo validation,
  empty-pattern and audio-error recovery, and keyboard and responsive
  behavior. No Figma creation, node or verification is required.
- **AC-2:** The prototype loads and functions from a static server without a
  build step, backend, secrets, real user data or runtime network dependencies.
  After loading its local files, auditioning and sequencing work offline.

### Setup and sound

- **AC-3:** On first load, the page displays the synthesizer, 16 ordered steps,
  selected step 1, all steps as rests with C4 pitches, sine waveform, 30%
  volume, 120 BPM and stopped transport. No sound plays before a gesture.
- **AC-4:** The visitor can select each step, enable or disable it, and choose
  any pitch from C4 through B4. The selected step, each step's enabled state,
  and the selected step's pitch are visible. Disabling a step retains its
  chosen pitch.
- **AC-5:** The visitor can select sine, square, triangle or sawtooth and set
  volume from 0% through 100%; the chosen values are visible. While stopped,
  Preview plays the selected step's pitch for half a second, including when
  that step is a rest. A subsequent preview replaces the previous one; Play
  stops an active preview.
- **AC-6:** With working audio, a nonzero volume and the same pitch, changing
  waveform changes the sound of the next preview or sequence note. Changing
  volume affects an active sound; at 0% no sound is audible.

### Sequencing

- **AC-7:** With at least one enabled step, Play starts at step 1, advances
  through all 16 steps in order, and repeats. Enabled steps play their
  assigned pitches for half a step; disabled steps are silent. The current
  step is visibly identified while playing.
- **AC-8:** At 120 BPM, the loop uses four steps per beat: step intervals are
  125 ms and a complete 16-step loop takes 2 seconds. With the page in the
  foreground, measured audio starts are within 10 ms per step and 50 ms per
  loop of those durations.
- **AC-9:** The visitor can apply any whole-number tempo from 40 to 240 BPM.
  The applied value is visible and controls subsequent step intervals; a
  change during playback takes effect at the next step boundary.
- **AC-10:** While playing, changing a step's enabled state or pitch affects
  that step the next time it is reached. A waveform change affects the next
  triggered note. Preview is unavailable while the sequence is playing.
- **AC-11:** Stop ends the sound, removes the current-step indication, and
  retains the pattern and settings. A subsequent Play starts again at step 1.
- **AC-12:** Reloading restores the initial state in AC-3 rather than
  restoring the previous session.

### Validation, empty and error cases

- **AC-13:** Applying an empty, non-numeric, fractional, below-40 or above-240
  tempo shows an error identifying the whole-number 40–240 range and leaves
  the last valid tempo in effect. Applying a valid tempo clears the error.
- **AC-14:** If all steps are rests, Play leaves transport stopped and shows
  a message directing the visitor to enable a step. No sequence sound plays.
- **AC-15:** If audio support is missing or audio initialization or playback
  is blocked or fails, the page reports that audio could not start and offers
  a useful check or retry. Transport is stopped with no active-step indicator;
  pattern editing remains available and another gesture can retry audio.

### Usability

- **AC-16:** All controls can be reached and operated by keyboard, have
  accessible names and visible focus, and communicate selected, enabled,
  playing and error states without relying on color alone.
- **AC-17:** At 320 px and 1280 px viewport widths, all controls and status
  messages remain readable and operable without page-level horizontal
  scrolling or clipping.

## Out of scope

Multiple tracks or polyphony, presets, advanced synthesis envelopes and
effects, MIDI or external instruments, recording/export, saved or shared
patterns, accounts, collaboration, and backend services are not required for
this prototype.
