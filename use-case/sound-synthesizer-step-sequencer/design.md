# Design: Sound synthesizer and step sequencer

- **Source:** [Issue #34](https://github.com/tvriesde/dark-factory/issues/34)
- **Design status:** `blocked`
- **Figma required:** Yes. A design created using MCP and a verified node are
  required before implementation (AC-1).
- **Existing interface:** New case; there is no existing `index.html` or
  interface to update. The sketches below are proposed wireframes, not a
  Figma design or verified implementation.
- **Figma destination and node:** None approved or created; no node link or
  verification evidence exists.

## Blocker and next action

This session exposes no Figma MCP tools, including `use_figma` or
`get_design_context`. The brief also records no maintainer chat approval of a
destination. Write access and the team plan could not be checked. These are
separate blockers: connecting a tool does not authorize a destination, and
approving a destination does not provide the tool.

Triage: ask the maintainer in chat to connect a Figma MCP session with
`use_figma` and independent node inspection, and approve either an existing
editable Design file or a specific team and, if desired, project for a new
Design file. Record that approval in `brief.md`; grant the connected account
appropriate access. If a team is not named and `whoami` returns several,
ask which team. For a new file, resolve the approved team's plan with
`whoami`, create **Sound synthesizer and step sequencer – use case** once
with `create_new_file` in the approved project or drafts if no project was
named, then reuse the link on updates. Do not use the issue URL as a write
destination. Create editable desktop and narrow frames in one clearly named
use-case area, preserving unrelated work, and independently inspect the
written nodes. Record real node links, inspection evidence and criteria
coverage here before implementation. This is a destination authorization
request, not a separate scope or design review pause.

## Proposed layout

Single page, generous spacing, clear headings and plain controls. Use only
synthetic note examples. At 1280 px, constrain the content to a centered
maximum width of about 1200 px with 24 px outer gutters. Put the transport
above a two-column workspace: a wider sequencer on the left and selected-step
and sound controls on the right. At 320 px use 16 px gutters, stack all
sections in reading order and display steps in four equal columns. There is
no page-level horizontal scroll; text and controls wrap rather than clip.
Step cells are at least 44 px high and wide; gaps, padding and font sizes
must fit the available content width. At intermediate widths, switch to the
stack before either column or controls become cramped.

### Desktop, 1280 px — initial state

```text
Sound synthesizer & step sequencer
Build a 16-step loop. Changes are temporary and reset on reload.          [A]

[ Play ]   Sequence stopped       Tempo [ 120 ] BPM [ Apply ]
                                     Applied: 120 BPM · Range: 40–240    [B]

SEQUENCE                                          SELECTED STEP
Choose a step, then enable it and choose a pitch.  Step 1 selected        [D]
✓ selected   ▶ playing                            [ ] Enable step 1
┌────┬────┬────┬────┐  ┌────┬────┬────┬────┐     Pitch [ C4       v ]
│✓ 01│  02│  03│  04│  │  05│  06│  07│  08│     [ Preview ]           [E]
│Rest│Rest│Rest│Rest│  │Rest│Rest│Rest│Rest│     Preview plays the pitch
│ C4 │ C4 │ C4 │ C4 │  │ C4 │ C4 │ C4 │ C4 │     even when the step is a rest.
├────┼────┼────┼────┤  ├────┼────┼────┼────┤
│  09│  10│  11│  12│  │  13│  14│  15│  16│     SOUND
│Rest│Rest│Rest│Rest│  │Rest│Rest│Rest│Rest│     Waveform [ Sine   v ]  [F]
│ C4 │ C4 │ C4 │ C4 │  │ C4 │ C4 │ C4 │ C4 │     Volume [──●──────] 30%
└────┴────┴────┴────┘  └────┴────┴────┴────┘
Four steps per beat.                                                     [C]
```

### Narrow, 320 px — initial state

```text
Sound synthesizer &
step sequencer
Build a 16-step loop.
Changes are temporary and
reset on reload.                                     [A]

[ Play ]
Sequence stopped
Tempo [ 120 ] BPM [ Apply ]
Applied: 120 BPM
Range: 40–240                                        [B]

SEQUENCE
Choose a step, then enable it
and choose a pitch.
✓ selected   ▶ playing
┌─────┬─────┬─────┬─────┐
│✓ 01 │  02 │  03 │  04 │
│Rest │Rest │Rest │Rest │
│ C4  │ C4  │ C4  │ C4  │
├─────┼─────┼─────┼─────┤
│  05 │  06 │  07 │  08 │
│Rest │Rest │Rest │Rest │
│ C4  │ C4  │ C4  │ C4  │
├─────┼─────┼─────┼─────┤
│  09 │  10 │  11 │  12 │
│Rest │Rest │Rest │Rest │
│ C4  │ C4  │ C4  │ C4  │
├─────┼─────┼─────┼─────┤
│  13 │  14 │  15 │  16 │
│Rest │Rest │Rest │Rest │
│ C4  │ C4  │ C4  │ C4  │
└─────┴─────┴─────┴─────┘
Four steps per beat.                                   [C]

SELECTED STEP
Step 1 selected
[ ] Enable step 1
Pitch [ C4           v ]
[ Preview ]
Preview plays the pitch even
when the step is a rest.                              [D,E]

SOUND
Waveform [ Sine      v ]
Volume [──●──────────] 30%                            [F]
```

**Annotations**

- **A:** Heading and temporary-state notice; no save or account affordance.
- **B:** Persistent transport and tempo controls; status and messages stay
  adjacent and wrap on narrow screens. Tempo input and Apply may wrap onto
  separate lines if needed.
- **C:** The 16 cells are ordered left to right, then top to bottom. A visible
  gap after every four cells groups beats on desktop; each narrow row is one
  beat. Each cell shows its number, `Note` or `Rest`, and retained pitch.
  Selection (✓ plus outline) and playback (▶ plus a distinct outline) may
  coexist; neither is represented by color alone. The key explains symbols.
- **D:** Selecting a cell changes only the editor, not the enabled state or
  audio. The checkbox changes that selected step between note and rest; its
  pitch remains stored when unchecked.
- **E:** Pitch is a labeled select with C4, C♯4, D4, D♯4, E4, F4, F♯4,
  G4, G♯4, A4, A♯4 and B4. Preview works while stopped even on a rest.
- **F:** Waveform select offers Sine, Square, Triangle and Sawtooth. Volume
  is a 0–100% slider in 1% increments with its current percentage visible.

## Interaction, copy and states

- **Initial:** Step 1 selected; all 16 steps are rests retaining C4. Sine,
  30% volume, 120 BPM applied, transport stopped; no automatic audio.
- **Editing:** Enable a step and select its pitch in the selected-step editor.
  The cell immediately reflects both values. Editing during playback is
  allowed; changes to a step apply next time it is reached, waveform at the
  next note, and volume immediately, including for a sounding note. Zero
  volume is silent. Edits never reset the sequence.
- **Preview:** Each user-initiated Preview sounds the selected pitch for
  half a second; another Preview replaces it. Any Play attempt stops an
  active preview. While playing, Preview is disabled and accompanied by
  “Stop playback to preview.” It becomes available again on Stop or error.
- **Playing:** With at least one enabled step, Play becomes **Stop** in the
  same control and status reads “Playing”. Start at step 1; advance through
  16 steps and repeat, four steps per beat. A note lasts half a step; a rest
  is silent. The current cell gets ▶ as well as a distinct outline, even if
  it is a rest; selected and current are independent. At 120 BPM the intended
  step interval is 125 ms and the loop is 2 seconds. Stop silences audio,
  removes ▶, changes the control to Play and status to “Sequence stopped”,
  and preserves settings and pattern. The next Play starts at step 1.
- **Empty pattern:** Play remains available. On activation it stays stopped
  and shows “Enable a step to play the sequence.” near transport; no
  sequence sound or playing indicator. Enabling a step clears that message;
  the visitor can then press Play.
- **Tempo:** The editable field and Apply are distinct from the always-visible
  “Applied: N BPM”. Enter in the field also applies. Accept only whole
  numbers 40–240 inclusive. On empty, non-numeric, fractional or out-of-range
  input, preserve the entered text and show “Enter a whole number from 40 to
  240 BPM.” beside the field; retain and display the last applied value.
  A valid application clears the error and updates the applied value; if
  playing, it takes effect at the next step boundary. Do not silently clamp.
- **Audio error:** If audio support, initialization or playback fails, stop
  transport, silence audio and clear ▶ without losing edits. Show “Audio
  could not start. Check browser audio permission and device output, then try
  Play or Preview again.” near transport. Editing remains available. Another
  Play or Preview gesture retries; on success clear the error and show the
  appropriate status. A successful Preview leaves transport stopped.
- **Reload:** The temporary pattern and settings return to initial defaults.
  There is no persistence or success message suggesting a save.

## Accessibility and focus

- Use semantic headings, a labeled transport, a labeled step radio group,
  native checkbox, selects, slider, text input and buttons. Visible labels
  supply accessible names; the step's accessible name/description includes
  its number, Note/Rest, pitch and whether it is currently playing. Native
  radio checked state conveys the selected step. Do not announce every
  automatic step change in a live region; the current step is inspectable,
  while transport start/stop and important messages are announced politely.
- Tab follows the visual order: Play/Stop, tempo, Apply, selected step in the
  radio group, enable, pitch, Preview, waveform and volume. Arrow keys move
  selection within the radio group in numeric order; Space activates buttons
  and checkbox, and native select and slider keyboard behavior applies.
  The Play/Stop control retains focus when its label changes. Selection never
  moves focus to the editor; errors and success do not steal focus.
- Associate the tempo range, applied value and error with the field; mark it
  invalid only after a failed apply and announce the error once. Announce the
  empty-pattern and audio-error messages once; avoid duplicating announcements
  through multiple live regions. Disable Preview semantically while playing.
- Provide a high-contrast visible keyboard focus ring distinct from selection
  and playback indicators. Meet at least 4.5:1 text and 3:1 control/indicator
  contrast; keep target sizes at least 44 × 44 CSS px. Symbols have textual
  equivalents, and motion is not needed to understand state. Respect reduced
  motion; do not animate or flash the playhead.

## Criteria coverage and evidence

The sketches and notes specify the intended UX, not proof of implementation
or Figma creation. All criteria remain subject to implementation and testing.

| Criteria | Proposed design coverage |
| --- | --- |
| AC-1 | **Blocked:** no MCP-created design, node or verification evidence. |
| AC-2 | No external UI content or saved data proposed; offline operation requires implementation verification. |
| AC-3–AC-4 | Initial defaults, 16 selectable cells, enable and retained-pitch editor. |
| AC-5–AC-6 | Waveform, percentage volume, Preview and sound-change behavior; audible behavior requires testing. |
| AC-7–AC-8 | Play/Stop, independent playhead and loop timing specified; timing tolerance requires measurement. |
| AC-9–AC-11 | Applied tempo, live edits, disabled Preview while playing and preserved settings on Stop. |
| AC-12 | Reload/reset and temporary-state notice. |
| AC-13–AC-15 | Tempo validation, empty-pattern guidance, audio error and gesture retry. |
| AC-16–AC-17 | Keyboard, names, focus, non-color states and 1280/320 px layouts; verify in browser and assistive technology. |
