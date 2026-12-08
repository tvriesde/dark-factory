# Verification — issue #34, independent retest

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
