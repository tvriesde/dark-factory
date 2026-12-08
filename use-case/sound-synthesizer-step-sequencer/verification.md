# Verification — issue #34, completion of outstanding checks

**Current verdict: fail — hold delivery.** The disabled Preview text falls
below the design's stated 4.5:1 text contrast target (D4 below). Separately,
physical listening and actual screen-reader use remain **blocked**; the
audible core flow is not verified. This is a test-only completion of previously
unrun checks, not a fix or another fix cycle. Source:
https://github.com/tvriesde/dark-factory/issues/34.

## Current snapshot and environment

Tested 2026-12-08 against branch
`issue-34-sound-synthesizer-step-sequencer`, commit
`4de8a1a37f61462ac5ee923c942ced8ed04d92ad`, using the direct case route
on a local Python static server. The three implementation files match both
the checkpoint and the earlier retest hashes below. There were no
uncommitted implementation changes. Before this tester edited this artifact,
the only working-tree change was the pre-existing
`sessions/issue-34.jsonl`, SHA-256
`2777af61cd9610255f93ab68c4b838408551ae366c2c7f43ea657d3c954e9e26`.
This tester did not edit that log. The resulting `verification.md` is the
only additional changed path; it is this report and is excluded from its own
hash list.

| Tested implementation path | SHA-256 |
| --- | --- |
| `index.html` | `78782c7f77935fdf490ff70140296c67e764694f71b788c8491ff4cb5f720ecd` |
| `styles.css` | `ee080ce2fd146b0e5e1e3c431f8332e95b545331d53198a03108efa8985a86c4` |
| `sequencer.js` | `7b4e7ec0c30ba73b04076141aad8c7bc78382cdf57e51da72900da3b6f7e2537` |

Manual inspection: the current brief, requirements, scope, design,
architecture, implementation and prior results were read. Browser checks
used Linux headless Chrome 158.0.8127.88, Playwright, 320×800 and 1280×800
CSS-pixel viewports, plus reduced-motion and reflow emulation. The browser
was launched muted; browser audio events are not physical listening. The
case, CSS and JS returned 200; the only console errors observed were the
previously reported favicon 404. This is a new case: there is no older
visitor route to regress, and its own direct route was repeatedly reloaded.

**Independent device investigation:** `/dev/snd`, `/dev/dsp` and
`/dev/audio` were absent. No PulseAudio/PipeWire service or configured
remote endpoint was found, nor were the usual audio-device inspection
utilities available. There was no graphical display socket, graphical
session or accessibility bus; Orca, speech-dispatcher, speech synthesis,
BRLTTY and Fenrir executables were absent. The available headless Chrome
has extensions disabled and audio muted. No usable alternative speaker,
speech or braille endpoint was exposed. Installing a reader or creating a
virtual audio sink would not establish physical hearing or actual reader
use here. Accessibility-tree and announcement-region inspection and the
earlier rendered Web Audio capture are useful alternatives only for their
respective limited checks, not substitutes for the missing checks.

## Current evidence by criterion

Prior results in the historical section below are preserved. They apply to
the same three implementation hashes, but their earlier working-tree/base
commit and environmental conditions are not the current checkpoint.

| ID | Current result | Evidence and remaining limitation |
| --- | --- | --- |
| AC-1 | pass | Manual inspection: ready issue-linked design, waived Figma gate, 1280/320 annotated wireframes and specified interaction, recovery and keyboard notes. Prior evidence establishes design handoff order. |
| AC-2 | blocked | Static local assets and direct route loaded; previous browser offline emulation produced rendered Preview/sequence samples. Offline physical audition is unrun. |
| AC-3 | pass | Browser fresh reload: stopped defaults and 16 C4 rests; prior inspection found no audio context before gesture. |
| AC-4 | pass | At each required width, browser-scripted selection, enable, pitch and disable/retention covered all 16 cells and all 12 pitches. Earlier exhaustive per-step/pitch evidence remains below. |
| AC-5 | blocked | Both widths: Preview, all waveform values, volume 0/30/100 and Play/Stop operated. Prior instrumentation established Preview gate/replacement. Physical perception and duration remain unrun. |
| AC-6 | blocked | Prior browser samples measured waveform and gain differences, including zero; no physical device was available to hear them. |
| AC-7 | blocked | Both widths: transport played, playhead appeared independently of selected step, Preview was disabled, live pitch edited and Stop retained state. Prior browser instrumentation covered the example loop. Assigned pitches, rests and gate are not physically heard. |
| AC-8 | pass | Prior rendered AudioWorklet onset measurements on these exact implementation hashes meet the foreground tolerances; see historical table. This is not physical output latency. |
| AC-9 | pass | Both widths: invalid values and valid 40/120/240 values applied as expected; actual keyboard Enter applied a valid tempo. Previous rendered timing and live-boundary evidence is preserved below. |
| AC-10 | blocked | Both widths: browser live pitch edit and Preview disablement worked; prior instrumentation checked queued pitch, waveform and disable edits. Physical listening to edits remains unrun. |
| AC-11 | pass | Both widths: actual pointer/keyboard Play and Stop, stopped indicator, preserved selected pattern and focus; prior analyser and pending-start results remain below. Physical silence after Stop remains part of the unverified audible flow. |
| AC-12 | pass | Fresh browser navigation restored defaults; prior comprehensive reload check is below. |
| AC-13 | pass | Both widths: empty, `abc`, `120.5`, `39`, `241` retained applied 120 and reported the range; 40/120/240 cleared errors. Actual Enter and Apply were used. Enter on invalid 39 retained focus on tempo and set `aria-invalid`. |
| AC-14 | pass | Both widths: actual empty Play showed guidance and remained stopped; enabling cleared it. Prior instrumentation verified active Preview cancellation. |
| AC-15 | pass | Both widths: browser temporarily removed the audio constructors; Play and Preview showed device/permission guidance, stopped without playhead, retained editable B4 and retried after restoration. Audio error and invalid-tempo announcements were present in the status DOM; this does not prove a screen reader spoke them. Prior failure-mode tests remain below. Physical mute/disconnection is unrun and not reliably detectable. |
| AC-16 | fail / partly blocked | Real keyboard traversal at both widths covered Play, tempo, Apply, radio arrows, checkbox, pitch, Preview, waveform and slider. Every visited focus had a 3 px blue focus-visible outline; Play/Stop retained focus; step, pitch, waveform and volume changed as expected. Computed contrast found D4 below the design's text target. Actual screen-reader announcements and native popup rendering on an assistive-technology setup remain unrun. |
| AC-17 | pass | At both widths every control was exercised with real pointer or keyboard actions, supplemented by the scripted matrix described below. Initial full-page screenshots, playing, empty, tempo-error and simulated audio-error geometry showed no page horizontal overflow or inspected control/message clipping. 320 audio error occupied x=37–283 and 1280 x=67–1213. Zoom-equivalent reflow and reduced-motion checks are detailed below; actual browser zoom is still unrun and is not claimed by this result. |

### Responsive, input, and error evidence

At each required width a fresh-page browser script made 101 checks: all 16
step cards were individually scrolled into view and center hit-tested,
selected, enabled, assigned pitches covering all 12 values, then disabled
with pitch retained; all four waveform options, 0/30/100 volume, five invalid
and three valid tempos, empty Play, Preview, Play, live pitch and Stop were
checked. No check failed; document/body scroll widths equaled their
viewports, and inspected controls had no horizontal or vertical internal
overflow. These were DOM clicks/events plus hit tests, not 101 separate
physical pointer gestures. Actual Playwright pointer/fill/select actions
also exercised every control type at each width. A first 320 script run was
started on a deliberately modified page and produced misleading failures
because it assumed fresh rests; it was discarded and repeated after reload.

Actual keyboard Tab order at each width was Play, tempo, Apply, selected
radio, enable, pitch, Preview, waveform and volume; ArrowRight selected step
2, Space enabled it, arrows changed pitch/waveform/volume, and Space
activated Preview and Play/Stop. A temporary missing-AudioContext simulation
was separately exercised through actual Preview clicks at both widths;
restoring the constructor enabled a gesture retry and cleared the error.

For zoom-equivalent **reflow**, separate browser contexts used 640×400 CSS
pixels at device scale factor 2 and 320×200 at factor 4, representative of
the available CSS space at 200% and 400% on a 1280 px surface. Both had
matching document widths, no inspected control/error overflow, working
editing/Preview/Play/Stop and no running CSS animations with
`prefers-reduced-motion: reduce`. This is viewport/device-scale emulation,
not actual browser zoom. The headless browser did not change zoom when sent
the zoom shortcut; actual browser zoom and platform-native popup inspection
remain unrun.

### D4 — disabled Preview contrast below design target (P3)

1. Load the direct case route at 320 or 1280 CSS px, enable a step and Play.
2. Inspect the now-disabled Preview button's computed foreground and
   background colors and calculate WCAG relative-luminance contrast.
3. **Expected:** the design/architecture's unqualified text target is at
   least 4.5:1. **Actual:** `#687064` on `#eceee9` is approximately
   **4.39:1**. The accompanying “Stop playback to preview” help remains
   visible. The same colors occur at both widths.

This is a small but measurable deviation from the stated design target,
not a claim that inactive controls violate WCAG's contrast criterion:
WCAG exempts inactive UI components. Triage should decide whether the
explicit project target includes disabled text before treating it as
waived; no such waiver is recorded here.

Other browser computed-color samples: ordinary control border 3.86:1
against the panel, selected outline 6.52:1, playing inset 4.04:1 against
selected background, focus ring at least 5.32:1 against sampled backgrounds,
error text 7.27:1, audio-message text 8.48:1 and enabled-note text 6.75:1.
A direct-text scan of the playing/invalid state found no other
non-decorative enabled text below 4.5:1; its lowest non-decorative sampled
text was 4.64:1. This is a computed CSS-color check, not an exhaustive
platform-native select/slider rendering audit or a screen-reader test.

## Outstanding before delivery

On an unmuted physical device, independently hear rest Preview, all
waveforms and volume changes including zero, notes and rests, live edits,
Stop/replay, and repeat Preview/playback offline after loading. Exercise
actual screen-reader announcements for selection, states, errors and
transport; check the platform's native controls and actual browser zoom.
Resolve or explicitly adjudicate D4 and the existing favicon D3. Retest any
changed implementation against new hashes. Do not equate browser samples
or accessibility-tree inspection with physical listening or screen-reader
use.

---

# Historical verification — issue #34, independent retest

**Verdict: blocked — hold delivery.** Source:
https://github.com/tvriesde/dark-factory/issues/34. The two previously
reported audio-recovery defects D1 and D2 no longer reproduced. A minor
favicon 404 remains. Core audio was measured inside the browser, but
physical hearing was unavailable; several must-haves therefore remain
unverified. Screen-reader and complete responsive interaction checks also
remain. A browser-generated signal is not proof of sound from speakers.

## Snapshot and conditions

Retested 2026-12-08 on Linux, headless Chrome 158.0.0.0, using Python's
static server and the direct `/use-case/sound-synthesizer-step-sequencer/`
route. The route and local CSS and JS returned 200. No physical audio
device was exposed (`/dev/snd` absent); no screen reader was available.
Browser tests used DOM interaction, actual keyboard events, and temporary
in-memory Web Audio instrumentation, without editing the implementation.
An additional isolated headless Chrome used DevTools offline and
reduced-motion emulation. Viewports included 320×800, 700×800 and 1280×800.

Base commit: `ebaf5caae32ba6184f86e29b6183b8aae47b569b`. All paths below
were modified or untracked in the working tree; hashes are SHA-256 of the
contents tested, relative to this case. `verification.md` is this tester's
artifact, not part of the implementation snapshot. The session log was read,
not edited.

| Path | Git state | SHA-256 |
| --- | --- | --- |
| `brief.md` | modified | `10f0c5705b707b09dc5bb53db9aa2ba0f890ce82a435284a0550d636c5e538fc` |
| `requirements.md` | modified | `6560ac9175cb985b9346b7d7ea6e43ba23a0dac6aa3a8c4975c820d3a5937b75` |
| `design.md` | modified | `5eba1dd3a446dd74c391b175e85a62232028d7b9fc37bd5b0bfb32cc423d7904` |
| `scope.md` | modified | `c89434504b986efdf752c32eb4f313e4b2408f4ebdaeac7acd4c798a93a434c9` |
| `architecture.md` | untracked | `dd45826d559a65f21479557ba85361d1806cba82dd91f04b8457c7fad87ea73b` |
| `index.html` | untracked | `78782c7f77935fdf490ff70140296c67e764694f71b788c8491ff4cb5f720ecd` |
| `styles.css` | untracked | `ee080ce2fd146b0e5e1e3c431f8332e95b545331d53198a03108efa8985a86c4` |
| `sequencer.js` | untracked | `7b4e7ec0c30ba73b04076141aad8c7bc78382cdf57e51da72900da3b6f7e2537` |
| `sessions/issue-34.jsonl` | modified | `4a3203bfb802d07ae67c9df5cf37916cf709891851ebc03c9852174c0425a397` |

Compared with the prior verification snapshot, HTML and CSS hashes are
unchanged; JS changed from
`273757035c1862cce9c1c04ed03e451955d4a0abccc2d60e8f214b0a28d26c31`
to the hash above. Manual inspection of the current JS found pending startup
cancellation/discard and Preview-aware context interruption handling. The
prior implementation content was not available for a full independent diff.
This is a new case, so there is no earlier visitor route to regression-test;
the case route itself was reloaded and retested.

## Evidence by acceptance criterion

`Blocked` means one or more required portions were not verified; it does not
mean the measured portions failed. Browser samples are **not** physical
listening. Prior-test results are not silently attributed to this snapshot.

| ID | Result | Current-snapshot evidence |
| --- | --- | --- |
| AC-1 | pass | Manual inspection: issue-linked design is ready, with annotated 1280/320 wireframes and setup, editing, Preview, transport, validation, recovery, keyboard and responsive notes. The brief records the Figma waiver; session entries place design readiness before the developer handoff. |
| AC-2 | blocked | Browser: static route and relative CSS/JS returned 200; no build was used. Source inspection found local resources, no backend or storage. In an isolated browser, DevTools network emulation set `navigator.onLine` false **after loading**; rest Preview and an enabled sequence each produced rendered analyser peaks about 0.30 and transport played. Offline physical audition remains unrun. |
| AC-3 | pass | Browser fresh load and reload: 16 ordered Rest/C4 radios, step 1 selected, sine, 30%, 120 BPM and stopped. Manual JS inspection found no audio context created before a Preview or Play gesture. |
| AC-4 | pass | Browser DOM interaction selected all 16 steps, enabled each, tried all 12 pitch options per step, and disabled each. Cell names reflected the editor; all retained B4 while disabled. |
| AC-5 | blocked | Browser selected all four waveforms, tested 0/30/100 volume, and Preview on a rest produced rendered samples. Instrumented oscillators showed a 0.5 s gate; a second Preview stopped the first and an empty Play stopped the second. Physical listening and perceived duration are unrun. |
| AC-6 | blocked | Browser AudioWorklet samples at 30% gave approximate RMS 0.211, 0.248, 0.181 and 0.148 for sine, square, triangle and sawtooth. An analyser measured active Preview peak 0.30, then 0 at volume 0 and 1.00 at 100%; during a 40 BPM note it measured 1.00 then 0 after muting. Physical differences and silence are unrun. |
| AC-7 | blocked | Browser programmed steps 1/5/9/13 as C4/E4/G4/B4. Visual playhead was observed in order 1–16 and back to 1, while selected step 13 remained independent. Instrumentation confirmed a 62.5 ms sequence gate and queued note pitch; no physical listening of assigned pitches, rests or gate duration was possible. |
| AC-8 | pass | Foreground AudioWorklet passed rendered samples through to the destination and detected 35 all-note onsets at 44,100 Hz, 120 BPM, threshold 0.001 after at least 20 ms silence. Using audio `currentFrame`, 34 adjacent intervals were 124.989–125.011 ms, maximum deviation about 0.0114 ms; 19 overlapping 16-step intervals were 2000 ms at sample resolution. This is audio-graph timing, not speaker/OS latency or a guarantee under arbitrary stalls. |
| AC-9 | pass | Browser applied 40, 135 and 240 BPM and showed each applied value; validation/source inspection covers the integer range, not exhaustive tests of every value. Rendered all-note onset intervals were 374.989–375.011 ms at 40 and 62.494–62.517 ms at 240 BPM. An initial capture that counted only nonempty audio blocks gave incorrect 40 BPM timing and was discarded; the reported capture uses `currentFrame`. At 120 BPM an already queued step had boundary 0.386882 s; after a live apply of 240 it kept that boundary and its gate changed from 62.5 to 31.25 ms. The current note retained its prior gate. |
| AC-10 | blocked | Browser instrumentation changed an already queued next step from C4 to B4, then sine to square, then 240 BPM: prior future voices were canceled and rebuilt at the same boundary with 493.88 Hz and square. Disabling that step canceled the rebuilt future voice; Preview was disabled while playing. Physical listening to the next edited note is unrun. |
| AC-11 | pass | Browser Stop removed the playhead, preserved programmed notes and tempo, and replay first showed step 1. An analyser measured zero after Stop; actual keyboard Space retained focus on Play/Stop through both label changes. Pending-start Stop and retry were also retested below. |
| AC-12 | pass | Browser navigation/reload after changing notes, wave, volume and tempo restored all 16 C4 rests, step 1, sine, 30%, 120 BPM and stopped. |
| AC-13 | pass | Browser applied empty, `abc`, `120.5`, `39` and `241`: each retained 120, displayed the whole-number 40–240 message and `aria-invalid=true`. Applying 40, 135 and 240 cleared the message and displayed the applied value. Enter-to-apply was exercised in the previous review but not independently repeated in this retest. |
| AC-14 | pass | Browser empty Play stayed stopped with enable-a-step guidance. Instrumented empty Play canceled an active Preview early and did not start sequence playback; enabling a step cleared the message. |
| AC-15 | pass | D1/D2 reproductions below passed. Browser simulations of missing Web Audio, rejected resume, never-settling resume (3-second watchdog), oscillator creation failure and unexpected suspension while playing reported guidance, stopped and cleared the playhead; editing and gesture retry worked. Preview replacement and empty Play canceled pending requests; resolving old promises did not revive audio. Suspension after a Preview had already ended produced no false interruption and the next Preview resumed. Physical mute/disconnection was not tested and is not reliably detectable by Web Audio. |
| AC-16 | blocked | Browser accessibility snapshot showed named controls and a status region. Actual Tab/arrow/Space interactions selected step 2, toggled it, changed pitch/waveform/volume, Previewed and toggled Play/Stop with retained focus; focus-visible outline on Play and selected radio was 3 px blue. DOM exposed selected/note/pitch/playing labels, disabled Preview and invalid tempo. A computed-color scan of visible initial direct text found only decorative symbols under 4.5:1; measured tempo error 7.27:1, audio message 8.48:1 and enabled-step text 6.39:1. This is not a complete contrast audit of all states or native controls; screen-reader announcements and full assistive-technology review are unrun. |
| AC-17 | blocked | Browser geometry: page widths equaled 320, 700 and 1280 px; no inspected controls exceeded viewport bounds; 320 step cells measured 56.25×90 px in four columns, 700 used stacked workspace, and 1280 used 834/350 px columns. At 320, playing, empty and validation/audio error messages fit; errors also fit at 1280. A 320 full-page screenshot showed a stacked layout. DevTools reduced-motion emulation matched the media query; CSS manually includes reduced-motion rules. Every control was not individually operated at both required widths, and complete clipping/zoom and motion review remains unrun. |

## Retest of previous defects

### D1 — Preview interruption (previous P2): fixed in this snapshot

1. Reload the case. Install a test-only `AudioContext` wrapper that saves
   the real context instance; activate Preview.
2. Suspend that context while the 0.5-second Preview is active.
3. **Expected:** stop/clear, report interruption with recovery guidance,
   keep editing available and allow a fresh gesture to retry. **Actual:**
   context closed, stopped status and no playhead; interruption and
   permission/device guidance appeared. Enabled step 1 and retried Preview:
   a new context ran and the message cleared.

For comparison, suspending after Preview ended left no false error, and the
next Preview resumed normally.

### D2 — canceled pending startup (previous P2): fixed in this snapshot

1. Reload. Substitute a test-only suspended context whose `resume()` never
   settles; enable step 1 and activate Play.
2. While status is “Starting audio”, activate Stop, wait more than three
   seconds, restore the real constructor, then activate Play once.
3. **Expected:** no spurious error from the canceled attempt; the first
   working retry plays from step 1. **Actual:** Stop closed the fake
   context and showed stopped with no error; after 3.1 seconds, the first
   retry showed Playing with a playhead and no error. A separate pair of
   pending Previews was replaced/canceled, and late completion of both old
   promises did not restart playback.

### D3 — missing favicon (P3, persists)

1. Open the direct case route and inspect the browser console/network.
2. **Expected:** no missing-resource console error. **Actual:** browser
   requests `/favicon.ico`, receives 404, and logs a resource error. The
   case HTML, CSS and JS return 200 and function. No JS exception was
   observed. This is a minor console/asset defect, not evidence that the
   sound flow failed.

## Remaining work before delivery

On an unmuted physical audio device, listen to rest Preview, all waveforms,
volume changes including zero, notes and rests, live edits, Stop/replay, and
repeat the flow offline after load. Check mute/disconnection as a device
limitation, not a detectable error guarantee. Complete a screen-reader and
contrast review, and operate every control and error state at 320 and 1280
px. Record actual results against this exact snapshot or retest after any
change. Do not treat rendered audio samples as physical hearing.
