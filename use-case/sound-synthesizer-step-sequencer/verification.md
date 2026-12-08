# Verification — issue #34, final targeted retest

**Tester verdict: pass for the required feasible checks.** The current D4
contrast result meets the 4.5:1 design target, and D3's favicon request/404
is gone. Focused browser checks found no regression in nearby responsive,
keyboard, empty-pattern or audio-recovery behavior. This verdict does **not**
claim physical-device listening or actual screen-reader testing passed:
the maintainer authorized accepting these unavailable checks as limitations,
and both remain explicitly unrun. Browser-generated audio evidence is not
proof that a person heard the physical output.

**Source issue:** [#34](https://github.com/tvriesde/dark-factory/issues/34).
No current failure was observed. Historical D4 and D3 findings were P3
quality/console defects; both are resolved in this retest. No failure severity
is applicable to the current snapshot.

## Tested snapshot and method

Tested 2026-12-08 on branch `issue-34-sound-synthesizer-step-sequencer`,
at HEAD `fdd6edb3682cd5b23074da8c2bc194c1ade5124b`, with the working-tree
contents identified by the hashes below. These are the exact implementation
contents tested, not a claim that the dirty tree equals HEAD. Immediately
before this Tester updated `verification.md`, the other changed paths were
the four listed as pre-existing changes below. The Tester changed only this
verification artifact; no implementation file or session log was edited.

| Case path at test time | SHA-256 | Git state before this report update |
| --- | --- | --- |
| `brief.md` | `e4190bcc6dda762a40134ea5a58a3a7b93a5456e79ae249c412fbd50b9c17600` | modified |
| `index.html` | `528cd628bf4a675c3f2ff2e60441e2caea037ded718219ca3e2a701c84d7418c` | modified |
| `styles.css` | `dce2de722605370fc86b245d079c41490db74e58d3a63ba672bca31804853269` | modified |
| `sequencer.js` | `7b4e7ec0c30ba73b04076141aad8c7bc78382cdf57e51da72900da3b6f7e2537` | unchanged |
| `requirements.md` | `6560ac9175cb985b9346b7d7ea6e43ba23a0dac6aa3a8c4975c820d3a5937b75` | unchanged |
| `design.md` | `5eba1dd3a446dd74c391b175e85a62232028d7b9fc37bd5b0bfb32cc423d7904` | unchanged |
| `scope.md` | `7daab2369603c1b93e125e39d5796706c1eca545ec64f2049e7d85f7c21cf0b7` | unchanged |
| `architecture.md` | `dd45826d559a65f21479557ba85361d1806cba82dd91f04b8457c7fad87ea73b` | unchanged |
| `sessions/issue-34.jsonl` | `91d29d835c6f50fbea7eb9f864fc6ba9e15431f43fb2a3c07d311edbf9cc9f01` | modified; not edited by Tester |

The implementation edits relative to the prior verification snapshot are
isolated to the inline favicon in `index.html` and the disabled Preview text
color in `styles.css`; `sequencer.js` is byte-for-byte unchanged from the
prior snapshot. This is why prior browser evidence for the unchanged
sequencer behavior is identified below as carried forward, not represented
as newly repeated.

Read `use-case/README.md` and this case's requirements, design, scope,
verification and implementation files. Browser checks used the local static
route `http://127.0.0.1:8000/use-case/sound-synthesizer-step-sequencer/` in
headless Chrome 158 on Linux at 1280×800 and 320×800 CSS pixels. Manual
inspection is distinguished from browser evidence below. The local HTML,
CSS and JavaScript loaded successfully; after initial load and a fresh
navigation the browser requested no `/favicon.ico`, all observed network
requests were local case assets, and the console had zero warnings/errors.

## Current evidence by acceptance criterion

`pass` refers to the criterion's testable browser/software behavior; the
explicitly approved physical-acoustic and screen-reader checks remain unrun,
not inferred from browser signals or accessibility snapshots. Older
measurements cited here were run on the identical `sequencer.js` hash above;
they are preserved evidence, not claimed as freshly repeated.

| ID | Result | Evidence |
| --- | --- | --- |
| AC-1 | pass | Manual inspection: issue #34 design is ready, Figma waiver is recorded, and annotated 1280/320 wireframes cover setup, editing, preview, tempo/error, transport, recovery, keyboard and responsive behavior. |
| AC-2 | pass | Browser: direct static route and local CSS/JS loaded; source inspection found no runtime remote assets or backend. Prior browser offline emulation on the same JavaScript hash produced rendered Preview/sequence audio after load. Physical offline listening is approved/unrun. |
| AC-3 | pass | Fresh browser navigation at 320 px: 16 steps, step 1 selected, all Rest/C4, sine, 30%, tempo/applied 120 BPM and stopped. |
| AC-4 | pass | Prior browser matrix on the identical JavaScript hash selected all 16 cells, exercised all 12 pitches, enabled/disabled steps and checked retained pitch. Current fresh page again shows the 16-step default; markup behavior was not changed by the favicon edit. |
| AC-5 | pass | Prior browser audio-graph capture on identical JavaScript hash verified Preview signal and its half-second gate, including a rest; repeated Preview and Play cancellation were instrumented. Physical hearing remains approved/unrun. |
| AC-6 | pass | Prior browser audio-graph measurements on identical JavaScript hash distinguished all four waveform signals and 0/30/100% gain, including zero output at 0%. Physical perception remains approved/unrun. |
| AC-7 | pass | Current browser Play showed a playhead and disabled Preview; Stop cleared the playhead. Prior audio-graph tests on identical JavaScript hash covered ordered 16-step looping and note gates. Assigned pitches/rests were not physically heard. |
| AC-8 | pass | Prior AudioWorklet measurement on identical JavaScript hash recorded 34 adjacent 120 BPM intervals of 124.989–125.011 ms and 19 full-loop intervals of 2000 ms. This measures browser audio-graph timing, not speaker/OS latency or arbitrary foreground stalls. |
| AC-9 | pass | Current browser Enter on invalid 39 retained Applied: 120 and exposed the range error; Enter on 120 cleared it. Prior browser checks applied 40/120/240 and measured corresponding audio-graph intervals on identical JavaScript hash. |
| AC-10 | pass | Prior browser instrumentation on identical JavaScript hash verified queued pitch/waveform/enabled edits take effect at the next boundary and Preview is disabled during playback. Physical listening to edits remains approved/unrun. |
| AC-11 | pass | Current keyboard Space started and stopped playback; focus stayed on Play/Stop, Preview enabled state changed, and Stop removed the playhead. Earlier browser analysis confirmed retained pattern and silence in the audio graph. |
| AC-12 | pass | Current fresh navigation reset the app to the AC-3 defaults. |
| AC-13 | pass | Current browser applied invalid 39 with Enter: range error shown, `aria-invalid=true`, Applied remained 120 and focus remained in the field. Enter on 120 cleared the error. Prior checks covered empty, nonnumeric, fractional, lower/upper bound and valid limits on identical JavaScript hash. |
| AC-14 | pass | Current browser disabled the only enabled step and activated Play: “Enable a step to play the sequence.” appeared, status stayed stopped, and no playhead appeared. |
| AC-15 | pass | Current test-only AudioContext interruption during Preview displayed recovery guidance, stopped transport, cleared playhead and left editing available. A subsequent Play gesture recovered and played. Prior browser fault simulations covered missing/rejected/timed-out audio initialization on identical JavaScript hash. Actual physical mute/disconnection and screen-reader announcement are unrun; Web Audio cannot reliably detect physical output failure. |
| AC-16 | pass | Browser accessible snapshot exposed named controls and a status region. At 320 px, Space operated Play/Stop and focus stayed on the button with a visible 3 px blue focus outline. Prior keyboard traversal covered the control set. Actual screen-reader speech/navigation remains approved and unrun. |
| AC-17 | pass | Current browser at 1280 and 320 px had document/body widths equal to the viewport; 320 px displayed four step columns (56.25 px cells). Current empty and tempo-error messages fit at 320 px. Prior full control/error-state checks at both required widths used the same JavaScript hash; CSS change is limited to disabled Preview text color. |

## D4 — disabled Preview contrast (previous P3): resolved

Reproduction: open the direct route, enable a step, start playback and
inspect the disabled Preview button's computed foreground/background. The
button was disabled and the adjacent “Stop playback to preview” help remained
visible.

- **Expected:** computed text contrast at least 4.5:1, the design target.
- **Prior actual:** `#687064` on `#eceee9`, approximately 4.39:1.
- **Current actual:** `#60675c` on `#eceee9`; browser computed RGB was
  `rgb(96, 103, 92)` on `rgb(236, 238, 233)`. WCAG relative-luminance
  calculation gives **5.0036:1**. This passes the 4.5:1 project target.

The disabled state, message and computed style were checked in the current
browser snapshot; the foreground/background ratio was calculated from the
actual computed colors, not estimated by visual inspection. Disabled-control
contrast is reported against the project's explicit design target.

## D3 — missing favicon (previous P3): resolved

Reproduction: freshly navigate to the direct route and inspect all browser
network requests and console warnings/errors.

- **Expected:** no missing favicon request, 404 or console error.
- **Prior actual:** request to `/favicon.ico` returned 404 and logged a
  resource error.
- **Current actual:** `index.html` declares an inline SVG data-URI favicon.
  The current request list contains the route, local stylesheet and local
  script only (200/304); it contains no `/favicon.ico` request, and the
  browser reported zero console warnings/errors after a fresh navigation.

## Focused regression checks and retained history

Current browser checks also confirmed the D1 audio-interruption recovery
behavior: with Preview active, a test-only wrapper suspended the current
AudioContext immediately after oscillator creation. Expected: clear playback,
stop transport, remove the playhead and offer recovery guidance. Actual:
“Playback was interrupted” plus the audio recovery message appeared, status
was stopped, no playhead remained, and a subsequent user Play gesture
recovered. This was an injected browser simulation, not physical-device
testing.

D2 (canceling a pending startup that never resolves) was **not rerun** in
this session. The prior focused browser test documented Stop cancellation,
waiting beyond the 3-second watchdog and a first-gesture retry. The exact
JavaScript file hash is unchanged, so that prior result remains applicable
to the implementation logic; it is retained as prior evidence, not newly
observed. The current attempt to induce a never-resolving resume was not a
valid reproduction because the browser's real user-gesture context started
running immediately; no new D2 claim is made.

Prior browser evidence on the same JavaScript hash is retained for exhaustive
step/pitch, waveform/gain, sequencer timing, live edits, reload, keyboard
coverage and audio failure modes. Prior timing values and their limitations
are recorded under AC-8/AC-9. A browser-generated signal does not establish
human audibility. Screen-reader use, physical-device listening, physical
mute/disconnect, and physical latency remain **approved but unrun**; no result
is attributed to them. No current implementation failure was observed.
