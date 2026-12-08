# Architecture: Sound synthesizer and step sequencer

- **Source:** [Issue #34](https://github.com/tvriesde/dark-factory/issues/34)
- **Status:** `ready` for implementation; delivery remains on hold pending
  implementation and independent verification. This plan is not test evidence.
- **Inputs:** `brief.md`, `requirements.md`, the ready annotated wireframes in
  `design.md`, and the approved `scope.md`. The maintainer waived Figma;
  revised AC-1 is satisfied by the design handoff, not by a Figma node.
- **Existing implementation:** This is a new case. The directory has no
  `index.html`, implementation assets, or visitor behavior to preserve.
  Preserve the approved criteria, design interactions, existing artifact paths,
  and repository's static hosting and generated Pages discovery conventions.

## Files and boundaries

Create these files in this case directory only:

| File | Responsibility |
| --- | --- |
| `index.html` | Semantic page, labeled controls, 16-step group, editor, status and messages; relative links to the two local files. |
| `styles.css` | Responsive layout, focus, selection, playhead and contrast, including reduced-motion handling. |
| `sequencer.js` | In-memory state, rendering and events, validation, Web Audio voices, transport and scheduler. Load with `defer`. |

Use native browser APIs and system fonts; no external assets, libraries,
network requests, backend, telemetry, build tools, accounts or persistence.
No sample audio is needed: synthesize locally. Do not edit the generated
catalog or introduce a registration dependency; the repository discovers
case `index.html` files and publishes local HTML, CSS and JavaScript. Ensure
relative paths work both at the local server's case URL and on Pages.
With JavaScript disabled, show a readable, static explanation that the
instrument needs JavaScript rather than presenting a working audio promise.

## State and sample data

- Initialize 16 ordered records `{enabled: false, pitch: 0}`, selected index
  `0`, waveform `sine`, volume `30`, applied tempo `120`, stopped transport,
  no current step, no preview and no error. No audio context is created or
  started on load. The editable tempo text and last valid applied tempo are
  separate; invalid text remains visible. Reload reconstructs defaults.
- Map pitch indices 0–11 to C4, C♯4, D4, D♯4, E4, F4, F♯4, G4, G♯4,
  A4, A♯4, B4; MIDI numbers 60–71 give frequency
  `440 * 2 ** ((midi - 69) / 12)`. These are built-in synthetic data, not
  user data. Four waveform values match Web Audio oscillator types.
- Track the selected step separately from the playhead, transport
  stopped/starting/playing, pending audio request generation, preview voice,
  audio context and master gain, scheduler timer, boundary queue, and
  active/future voice handles. Keep these transient; do not use storage.
  A starting operation may be pending without presenting an active playhead.
- Example verification pattern, entered by the visitor rather than loaded by
  default: steps 1, 5, 9 and 13 enabled at C4, E4, G4 and B4 respectively;
  all other steps are rests. Also use all 16 enabled at one pitch for timing
  measurement. Disabling a step never discards its pitch.

## Interaction and validation

Follow the wireframes and their copy. The 16 native radio controls select the
editor without toggling a note; the checkbox and pitch select modify only
the selected record. Reflect step number, Note/Rest, pitch, selected marker
and independent playing marker. Arrow keys move the radio selection in
numeric order, without moving focus to the editor. Edits do not reset playback.

The waveform select affects newly triggered voices. The 0–100 slider updates
the shared master gain immediately, including active preview or sequence
voices; 0 is silent. Preview is available while stopped even for a rest.
Each Preview replaces any preceding preview and sounds the selected pitch for
0.5 seconds; an attempted Play stops preview even when the pattern is empty.
Disable Preview semantically during playback and explain why.

Apply and Enter validate the complete tempo text as a whole number in
40–240, without coercing empty input or silently rounding/clamping. Keep and
display the previous applied value on failure, preserve input, associate the
range and error with the field, set `aria-invalid`, and announce the error
once. A valid apply clears the error and updates the visible applied value;
while playing it becomes the tempo at the next boundary as described below.
Play with all rests stays stopped and shows the enable-a-step guidance; clear
it when a step is enabled. If all notes are disabled during an existing loop,
continue its silent loop until Stop; do not reset the transport.

Play/Stop is one focus-preserving control. Stop cancels future scheduling,
silences active voices, clears the playhead and retains all settings and
notes; the next Play begins at step 1. Audio errors follow the same cleanup
but retain editing and offer a retry. Generation tokens invalidate stale
asynchronous Preview/Play completions after replacement, Stop, failure or
another gesture; ensure rapid gestures cannot start two transports or revive
an old preview. A successful retry clears the audio error.

## Audio and clock

Create or reuse an `AudioContext` only from a Play or Preview gesture. Invoke
`resume()` in that gesture before awaiting unrelated work; confirm that the
context reaches `running` before scheduling. An oscillator voice connects
through its own envelope gain to a shared master gain and then the destination.
Set pitch and waveform at voice creation. Schedule a short attack/release
inside the specified gate to avoid clicks, without extending it: preview has
a 0.5-second gate, and an enabled sequence note has a gate of half its step
duration. Disconnect and release nodes after they end. Limit master gain to
the selected 0–100% range; never claim an audible result at zero volume.
There is only one sequence voice at a time; Preview is mutually exclusive
with it.

Use the audio clock, not DOM animation or timer ticks, as the source of truth:

1. On successful Play, schedule step 1 slightly ahead of
   `audioContext.currentTime` (for example 50 ms), then advance boundaries by
   `60 / (4 * BPM)` seconds. At 120 BPM the interval is 0.125 s and the loop
   is 2 s. Each boundary record contains its absolute audio time, step index,
   effective tempo and duration; wrap index 15 to 0.
2. A short main-thread polling timer, initially around 20 ms, fills an audio
   scheduling horizon of around 100 ms. Schedule each enabled oscillator's
   start, envelope and stop at absolute audio times; record rests too.
   Advance from the previous boundary, never from the timer's actual firing
   time, so ordinary timer jitter does not accumulate. Keep the next
   boundary known even when it lies beyond the current horizon.
3. Keep the current boundary and future boundary records and voice handles.
   On any step, waveform or valid tempo edit, read the audio clock, treat
   boundaries at or before it as already reached, and anchor at the first
   future boundary. Cancel and disconnect **all not-yet-started** voices at
   and beyond that anchor, discard/rebuild their future records and refill
   the horizon from the anchor. Preserve the anchor's absolute time and
   index; use current step data and waveform when rebuilding. Do not cut
   the already sounding voice merely because an edit occurred. This
   invalidation is necessary even when several notes were already scheduled.
4. For a live tempo apply, the first future boundary stays at its previously
   calculated time. Its step duration and all intervals after it use the
   newly applied tempo; its enabled note's gate is half that new duration.
   An earlier sounding note keeps its original gate. Multiple applies before
   that boundary use the latest valid tempo, not multiple queued changes.
   Ordinary edits use the same rebuild mechanism without shifting times.
5. Render the playhead from the most recent reached boundary on animation
   frames using the audio clock, including rests; the visual update is not
   used to schedule sound. Remove obsolete records and ended voices.
   Do not announce every frame or step. A Stop or failure clears the timer,
   pending records, animation and future starts, stops active voices and
   resets the displayed playhead. Repeated Stop/cleanup must be harmless.

The lookahead is a tradeoff: it reduces foreground timer jitter but requires
cancel/rebuild on live edits. Never schedule a missed boundary in the past
and emit a burst of late notes. If a main-thread stall exhausts the horizon,
stop cleanly, report that playback was interrupted and allow a fresh Play
from step 1 rather than pretending the timing remained correct. Handle
unexpected context suspension or closure similarly. The page need not promise
background playback; browsers may throttle or suspend it.

## Failure handling and limits

Feature-detect Web Audio; catch context construction, resume, node creation
and scheduling failures. A rejected or persistently pending resume, or a
context that fails to enter `running`, must leave the transport stopped with
no playhead, cancel voices and show the design's audio error and device/
permission check. Use a bounded startup watchdog and invalidate its attempt
on timeout; a subsequent Play or Preview gesture can retry, recreating a
closed or unusable context if needed. Avoid reporting an error just because
the user deliberately stopped or replaced a pending attempt. Editing remains
available throughout. Do not use microphone permissions to detect output.

**Static-platform limitations:** Web Audio cannot reliably tell whether the
physical device is muted, disconnected or inaudible, or diagnose every
failure after audio is handed to the operating system. AC-15's detectable
missing API, blocked initialization, scheduling and context failures can be
handled; an all-output-failures detection guarantee cannot be delivered
safely in this prototype. Give the specified device-output guidance without
claiming to have detected an inaudible device. Similarly, no browser can
guarantee the AC-8 tolerance under arbitrary foreground stalls, or apply an
edit before an audio render quantum that has already been rendered. Measure
the specified foreground tolerance and live edits in supported test
conditions; do not claim hard real-time guarantees or introduce a service,
dependency or persistence to disguise these limits. If review interprets
either criterion as requiring those guarantees in all conditions, escalate
the incompatibility to Triage rather than silently relaxing scope.

## Accessibility and responsive layout

Implement the design's semantic headings, transport, labeled radio group,
checkbox, selects, text tempo input, buttons and range slider. Native checked
state conveys selection; each step's accessible name/description includes
number, Note/Rest, pitch and whether it is playing. Use text/symbol plus
distinct outlines for selection and playhead, not color alone. Associate the
tempo range, applied value and error via descriptions; use one polite status
announcement mechanism for meaningful transport, validation, empty-pattern
and audio-error changes, without duplicate announcements or live playhead
updates. Do not steal focus on status changes. Keep the focus ring distinct,
text contrast at least 4.5:1 and control/indicator contrast at least 3:1.

Follow design reading and keyboard order. All interactive targets are at
least 44 × 44 CSS px. At 1280 px use a centered roughly 1200 px container,
24 px gutters and sequencer/editor columns; at 320 px use 16 px gutters,
stack sections and use a four-column step grid. Allow controls, labels and
messages to wrap; switch to the stack before columns become cramped.
No page-level horizontal scrolling or clipping. Avoid playhead animation
and respect reduced motion.

## Verification handoff — issue #34

Independently test the actual implementation in a current desktop browser
with working audio and in a narrow viewport; record browser, tested revision,
conditions, measurements and per-criterion evidence in `verification.md`.
Exercise the complete core flow, not only individual controls. These are
planned checks, not results:

| Criterion | Verification |
| --- | --- |
| AC-1 | Confirm issue-linked `design.md` is ready, has annotated 1280/320 layouts and all required interaction/recovery/keyboard notes; record the Figma waiver. |
| AC-2 | Serve the case statically without a build; inspect requests and source for local-only resources and no backend/storage. After local files load, disconnect the network and audition and play the pattern. Check relative URLs on the case path. |
| AC-3 | Fresh load: inspect all 16 rests and C4 pitches, selected step 1, sine, 30%, 120 BPM, stopped and no sound or started audio context before gesture. |
| AC-4 | Select every step, toggle note/rest, try all 12 pitches, confirm visible state and editor synchronization. Disable and re-enable a non-C pitch and confirm it is retained. |
| AC-5 | Try all waveforms and volume endpoints and intermediate values. Preview a rest for 0.5 s; repeat before it ends and confirm replacement. Start Play during preview and confirm preview ends. |
| AC-6 | At nonzero volume and the same pitch, listen to each waveform on the next preview and sequence note. Change volume during an active preview and note, including 0%, and confirm immediate change and silence. |
| AC-7 | Enter the example pattern, Play, observe step 1 through 16 including silent rests, listen to notes at assigned pitches for half a step, observe wrap and independent selected/playhead markers. |
| AC-8 | Enable all steps at one pitch, play at 120 BPM in the foreground and measure multiple complete loops of actual audio onsets. Use a local loopback capture or temporary test-only in-memory Web Audio capture, not a production recording feature; measure onset intervals and step-1-to-step-1 loops, document method and observed maximum deviation. Require each step within 10 ms of 125 ms and each loop within 50 ms of 2 s. Schedule timestamps alone are not proof of audible onset timing. |
| AC-9 | Apply 40, 240 and intermediate whole tempos; check displayed value and measured subsequent intervals. Apply while playing at a known step: the already established next boundary remains fixed, its duration uses the new tempo, and subsequent intervals match it. Repeat with fast successive applies and edits inside the lookahead window. |
| AC-10 | During playback edit the next and later enabled states and pitches, including a note already scheduled ahead; verify the next reached instance uses the edits. Change waveform before a scheduled next note and listen for the new sound. Confirm Preview is disabled while playing. |
| AC-11 | Stop during a sounding note and with future notes queued; confirm silence, no playhead or delayed notes, retained pattern/settings and focus, then Play and confirm step 1. Also test rapid Stop and restart during pending audio startup. |
| AC-12 | Change pattern/settings, reload and verify all AC-3 defaults without restoration. |
| AC-13 | Apply empty, non-numeric, fractional, 39 and 241 values; verify range message, retained text and last valid applied tempo. Apply 40 and 240 and verify error clears; test Apply and Enter. |
| AC-14 | With all rests, attempt Play, including during a preview; confirm preview stops, no sequence starts or playhead appears, and guidance clears when a step is enabled. |
| AC-15 | In a local test harness or browser developer tools simulate missing Web Audio, construction/resume rejection or timeout, and a scheduling/context failure. Confirm stopped transport, no future sound/playhead, useful message, retained editable pattern and successful gesture retry after restoring audio. Separately test muted/disconnected output as a manual device check, not as a detectable failure. |
| AC-16 | Keyboard-only traverse in design order, use radio arrows, checkbox, selects, slider and Play/Stop; check focus retention and visibility. Inspect accessible names, checked/disabled/invalid states and polite announcements with accessibility tree and a screen reader; verify markers without color and no per-step live announcements. |
| AC-17 | At 320 and 1280 CSS px inspect initial, playing, validation and audio-error states; operate every control and confirm no clipping or page-level horizontal overflow. Also check wrapping at an intermediate width and reduced motion. |

If timing, recovery, offline operation, accessibility or any other must-have
fails or cannot be tested, record the evidence and hold delivery; do not
treat this architecture or the wireframes as a passing verification.
