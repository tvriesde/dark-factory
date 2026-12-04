# Verification — Image resizer (issue #30)

**Verdict: pass.** All 46 acceptance criteria were exercised in a real
browser. All 45 must-haves pass. That includes the percentage-mode Should
group (AC-13, 14, 15, 17), which shipped and so must pass as a whole.

AC-45 is a Should item. It passes in the state right after an image loads.
It misses in one edge state: a transparent image with JPEG output selected.
This is defect D1, severity low. Under scope.md an AC-45 miss is a follow-up,
not a blocker.

No must-have defects were found.

## Tested revision

| Item | Value |
| --- | --- |
| Source issue | #30 |
| Branch | `use-case/image-resizer-issue-30` |
| Base commit | `1b330f53a9b7f8b08ac25270e68448d44bc3a35d` plus the uncommitted working tree |
| Files under test | `index.html`, `styles.css`, `app.js` (untracked, not committed at test time) |
| `index.html` sha256 | `3bccb10e7dc4e16a2f6be211df56a58a87a3eb500bc8236c55773a2cd4bce179` |
| `styles.css` sha256 | `b8eb93b48050dedd7d3da6addd6abdaf3dde7622eabc7c099f9e2c9d58f6cfb2` |
| `app.js` sha256 | `b89fb690a52285690d9ddefc4816a4ab55f5440bce77dd5526b149e93abcea73` |

The hashes were taken at the start and checked again at the end; they did
not change. The `app.js` file served over HTTP had the same hash. Before
delivery, compare these hashes with the committed files. If any file
differs, retest.

Other paths that were modified or untracked during testing were not under
test: `brief.md`, `design.md` (a UX agent may have been editing it),
`sessions/issue-30.jsonl` and `architecture.md`.

## Environment

- **Machine:** Linux VM, 2 vCPU (AMD EPYC), 7 GB RAM. This is not a
  "current mid-range laptop", so the AC-26 timing is indicative only.
- **Server:** the repo root was served with Python 3.12 `http.server` on
  127.0.0.1:8765. Every check navigated directly to
  `http://127.0.0.1:8765/use-case/image-resizer/`.
- **Browsers**, driven by Playwright 1.56 automation:
  - Google Chrome 158, headless. This was the primary browser; every AC was
    tested in it.
  - Firefox 142.0.1, a Playwright build. Cross-browser smoke test.
  - WebKit 26.0, the Playwright WPE build on Linux. Cross-browser smoke test.
- **Accessibility scan:** axe-core, installed locally and injected only into
  the page under test (no CDN). It ran with the WCAG 2.0/2.1/2.2 A and AA
  rules plus best practices.
- **Fixtures:** synthetic images generated at test time with Pillow, in a
  temporary folder outside the repo. They covered:
  - 4000×3000 JPEG
  - transparent and opaque RGBA PNGs
  - VP8, VP8L and VP8X WebP
  - a JPEG with EXIF orientation 6 and GPS data
  - 50×30 PNG
  - 10000×6000 PNG
  - 6000×4000 JPEG
  - 3000×500 and 8000×1000 PNGs
  - a PNG of exactly 25 MB and one of 25 MB + 1 byte
  - truncated JPEG and PNG files
  - a GIF renamed to .png
  - txt, pdf, gif, svg, bmp, tiff, heic and avif files

  Downloaded files were decoded with Pillow to check magic bytes, format,
  dimensions, pixels and EXIF. All temporary files were deleted after the
  run.

### Evidence types

| Label | Meaning |
| --- | --- |
| **B** | Automated browser check: real page, real events, assertions on DOM, computed style, downloads or network. |
| **S** | Simulated in a real browser. The condition could not be produced naturally, so it was injected. Each case says how. |
| **M** | Manual inspection of screenshots or code. |
| **NR** | Not run. A reason is given. |

## Evidence by acceptance criterion

### Hosting and privacy

| AC | Result | Evidence |
| --- | --- | --- |
| AC-1 | pass | **B:** Page load makes exactly 3 requests, all same-origin: the page, `styles.css` and `app.js`. There is no favicon or other-origin request, and no build step. **B:** With the browser context offline after the first load, loading, resizing to 640, converting to WebP and downloading `sample-landscape-640x480.webp` all worked, with 0 http(s) requests. Firefox and WebKit also made only the same 3 requests. |
| AC-2 | pass | **B:** After the page loaded, a full load, resize and download made no http(s) requests. The only URLs used were 91 `blob:` and `data:` URLs, which are local. Firefox and WebKit matched. |
| AC-3 | pass | **B:** After that flow, localStorage, sessionStorage, cookies, IndexedDB databases, Cache Storage and service workers were all empty. A reload showed the empty state. |

### Loading an image

| AC | Result | Evidence |
| --- | --- | --- |
| AC-4 | pass | **B:** The empty state shows the h1, lead text, privacy note, limits line and "Choose image" button. Settings, preview, Download and Start over are hidden. No error and no announcement. |
| AC-5 | pass | **B:** Loading `sample-landscape.jpg` through the picker shows "Original · JPEG · 4000 × 3000 px · 5.5 MB", a thumbnail and the status "Loaded sample-landscape.jpg, 4000 × 3000 pixels". |
| AC-6 | pass | **S:** Drop used synthetic DragEvents with a page-built DataTransfer, because real OS drag can't be automated. **Drag-over:** after the transition settles, the zone shows a solid 3px primary border on a tint background, a swapped icon and the text "Drop to load image". Drag-leave clears all of these. **Drop:** loads the file and announces it. The file bar also accepts drops once an image is loaded. **Stray drops** on the footer, h1, settings and preview frame are prevented: the page does not navigate and the image is unchanged. Drop also passed in Firefox and WebKit. |
| AC-7 | pass | **B:** The input has no `multiple` attribute, and Playwright refuses a multi-file selection. **S:** Dropping 2 files loads the first, shows the info notice and announces "…Only the first file was loaded. This tool handles one image at a time." If the first file is rejected, only its error shows. |
| AC-8 | pass | **B:** A second load (50×30 PNG after a 4000×3000 JPEG with the lock off and width 777) resets the settings to the defaults, replaces the preview blob and shows new compare lines. |

### Default settings and sizing

| AC | Result | Evidence |
| --- | --- | --- |
| AC-9 | pass | **B:** **JPEG input:** px mode, 4000/3000, lock on, JPEG, quality 85. **PNG input:** PNG with quality disabled and the lossless helper shown. **WebP inputs** (VP8, VP8L, VP8X): WebP. The alpha check is right for each WebP type. |
| AC-10 | pass | **B:** With the lock on, width 1200 gives height 900, and height 450 gives width 600. Also passed in Firefox and WebKit. |
| AC-11 | pass | **B:** Width 1 on 4000×3000 gives 1 × 1. The minimum is 1, never 0. |
| AC-12 | pass | **B:** With the lock off, 500 × 500 downloads as exactly 500×500. Turning the lock back on sets the height to 375. |
| AC-13 | pass | **B:** 25 % gives a target of 1000 × 750 and a 1000×750 download. Also passed in Firefox and WebKit. |
| AC-14 | pass | **B:** 1 % of 50×30 gives a 1×1 download. 3 % gives 2×1, showing the rounding. |
| AC-15 | pass | **B:** 1200×900 switches to 30 %. Switching back to pixels gives 1200×900 with the lock forced on, even if it was off before. |
| AC-16 | pass | **B:** Width and height were each given `''`, 0, -5, 12.5, abc, 8193 and 99999. Every value shows the exact error, sets aria-invalid, links the error with aria-describedby and fires an alert. Download is disabled, the other field is unchanged and the overlay reads "Not updated – fix the highlighted field". Also passed in Firefox and WebKit. |
| AC-17 | pass | **B:** The percentage field was given `''`, 0, 401, 2.5, abc, -5 and 1e2. Every value shows the error, sets aria-invalid and aria-describedby, disables Download and fires an alert. |
| AC-18 | pass | **B:** 400 % of 4000×3000 shows the area error with "192,000,000". With the lock off, 5000×4000 shows the exact message with "20,000,000", linked to both fields and alerted. 300 % of 3000×500 shows the per-side message "9,000 × 1,500" (architecture flag F1). |
| AC-19 | pass | **B:** Correcting a value clears the error and aria-invalid, re-renders the preview and re-enables Download. A typing pause commits the value without Enter (BR-15). |

### Rejections

| AC | Result | Evidence |
| --- | --- | --- |
| AC-20 | pass | **B:** `notes.txt` and `doc.pdf` show the exact unsupported message and an alert, both with no image loaded and with one loaded. When an image is loaded, its settings, preview and Download stay unchanged. |
| AC-21 | pass | **B:** gif, svg, bmp, tiff, heic and avif are all rejected with the same message, and the loaded image is kept. |
| AC-22 | pass | **B:** A 26,214,401-byte file shows the 25 MB message. A PNG of exactly 26,214,400 bytes is accepted and shown as "25.0 MB". |
| AC-23 | pass | **B:** A 10000×6000 PNG shows the pixel-limit message, rejected in about 9 ms. A 6000×4000 JPEG (flag F2) loads with the size error and Download disabled. Resizing it down recovers. |
| AC-24 | pass | **B:** A JPEG truncated to 1 KB, a JPEG and a PNG cut mid-file, and a GIF renamed to .png all show "This image couldn't be read…" with an alert. The truncated JPEG passed in Firefox and WebKit too. |

### Preview and output

| AC | Result | Evidence |
| --- | --- | --- |
| AC-25 | pass | **B:** The status says "Resized to 1200 × 900 pixels". The preview stays inside the frame at ratio 1.333 with the caption "Shown at 47 % of actual size". The compare lines show W × H px · format · size. A 50×30 output shows "Shown at actual size". |
| AC-26 | pass | **B:** 4000×3000 JPEG to 1200×900, time from Enter to finished preview: 159, 45 and 45 ms. **S:** With 6× CPU throttle and a 4096×3072 upscale, the "Processing…" overlay showed, Download was disabled, aria-busy was true and the size showed "—". Timing was measured on the VM, not a mid-range laptop. |
| AC-27 | pass | **B:** PNG, JPEG and WebP downloads at 1200×900 have the correct magic bytes, format and dimensions in Chrome, Firefox and WebKit. |
| AC-28 | pass | **B:** Quality 85 gives 203,385 B and quality 40 gives 59,270 B. The slider and number box stay in sync. Home and End give 1 and 100. Values 0, 101, 5.5, abc and `''` show the error and disable Download. With PNG, both quality controls are disabled and the lossless helper shows. Switching back to JPEG re-checks the quality. |
| AC-29 | pass | **B:** The alpha notice text is exact and linked to the JPEG option. Transparent pixels come out as 255,255,255 in the JPEG, in Chrome, Firefox and WebKit. An opaque RGBA PNG shows no notice. |
| AC-30 | pass | **Supported case (B):** In Chrome, Firefox and WebKit the WebP option is enabled, and the downloads are real RIFF/WEBP files. WebKit's toBlob returned `image/webp`. **Unsupported case (S):** none of the browsers available lacks a WebP encoder; even Playwright's Linux WebKit can encode it. So an init script made `toDataURL`/`toBlob('image/webp')` return PNG (flag F5). The WebP option is then disabled with a dashed face and "Not supported in this browser", linked by aria-describedby. Arrow keys skip it. A WebP input defaults to PNG and shows the exact note, which is announced in the status. The download is a real PNG named `.png`. The note stays on size changes, clears on a format change and returns on a new WebP load. Real Safari on macOS was not tested. |
| AC-31 | pass | **B:** `holiday.jpeg` at 800×600 as PNG downloads exactly one file, `holiday-800x600.png`, which decodes to 800×600 PNG. The status says "Download started" and focus stays on Download. |
| AC-32 | pass | **S:** A file with the literal name `<b>my photo</b>.png` was injected through DataTransfer, because "/" can't be used in an on-disk name. The name renders as text with no `<b>` element, and the download is `b-my photo-b-50x30.png`. The on-disk file `<b>my photo<b>.png` gives the same result. |
| AC-33 | pass | **B:** `oriented-6.jpg` (EXIF orientation 6, with GPS) loads as 200×400. The marker is in the correct corner in the thumbnail and in the JPEG and PNG outputs. The outputs have no Exif or GPS bytes and no eXIf chunk, and Pillow reads 0 EXIF tags. The orientation also passed in Firefox and WebKit. |
| AC-34 | pass | **B:** Several downloads from one load each reflect the new settings: size, format and quality. |
| AC-35 | pass | **S:** `toBlob` was mocked to return null, and in a second case to throw. The exact message shows and is alerted, Ready is hidden, Download is disabled and the settings stay editable. After the mock was restored, the next change worked. |
| AC-36 | pass | **B:** With the mouse and with the keyboard, the page returns to the empty state, focus moves to "Choose image" and "Cleared" is announced. Reloading the same file then works. Also passed in Firefox and WebKit. |

### Accessibility

| AC | Result | Evidence |
| --- | --- | --- |
| AC-37 | pass | **B, keyboard only:** The first Tab reaches "Choose image", and Enter opens a single-file picker. **Tab order:** choose → Resize by (radio group) → Width → lock → Height → format (radio group) → quality slider → quality box → Download → Start over → browser UI → back to choose. Shift+Tab gives the exact reverse, with no trap. The same order held in Firefox and WebKit. **Other keys:** Space toggles the lock. Arrow keys switch mode and format, and focus follows the radio. With PNG, Tab skips the disabled quality controls. Slider arrows change the quality (85 → 83). Enter on Download saved `sample-landscape-4000x3000.webp`. The Dismiss button comes right after Choose, and Enter on it dismisses the message and returns focus to Choose. The picker and the file bar are always available, so drop is never the only way to add an image. |
| AC-38 | pass | **B:** Every tab stop shows a 3px solid #1A1F2B outline with a 2px offset (`:focus-visible`). For radios the outline is on the visible face. Contrast is 16.47:1 on white, 15.35:1 on the page background and 14.49:1 on the tint. |
| AC-39 | pass | **B:** Accessible names include Width (px), Height (px), Percentage (%), Quality (1–100) as both slider and textbox, "Keep aspect ratio" (checkbox with checked true/false), and the Size, Resize by and Output format groups. Every label is linked with for/id. Download is described by "Saves as …". |
| AC-40 | pass | **B, DOM only:** Announcements were recorded with a MutationObserver on the `#status` (polite) and `#alert` regions, together with the focused element. **Polite:** "Loaded …", "Resized to …", "Download started", "Cleared" and the one-image notice, all without focus moving. **Alert:** field and file errors. Field errors set aria-invalid and aria-describedby. Screen reader speech: **NR**, see unrun checks. |
| AC-41 | pass | **B:** The alt texts are "Original image, 4000 × 3000 pixels" and "Resized preview, 1200 × 900 pixels", and they update with each output. |
| AC-42 | pass | **B:** Computed token ratios: text 6.09–16.47:1; error 6.54:1; success 6.52:1; muted on disabled 6.33:1; non-text borders, selected segment, drag border and disabled dashed border 5.36–7.84:1. **M (not colour alone):** errors have a ⚠ icon and text; the drag highlight changes border style, icon and text; the lock has a checkbox tick plus a linked or broken chain icon. The colour of the native range track was not measured; the thumb and fill use the primary colour at 6.09:1. |
| AC-43 | pass | **B:** Zoom was emulated with a 1280×800 window at device scale 2 and 4 (640 and 320 CSS px). At both levels there is no horizontal scroll and no content past the viewport edge, every control is present, and the focused control scrolls into view. The WCAG 1.4.12 text-spacing overrides at 1280 and 320 px cause no clipping or overflow. With reduced motion requested, the spinner's animation is `none` and transitions are 0s; with normal motion the spinner spins and transitions are 0.12s. |

### Responsive layout

| AC | Result | Evidence |
| --- | --- | --- |
| AC-44 | pass | **B:** Tested at 320×640 with touch and mobile emulation in these states: empty, empty with an error, a long file name with no spaces, field and file errors together, percentage mode, and the no-WebP note. None scrolls horizontally. The preview fits (236 px inside a 254 px frame, ratio kept). There are 21 targets, all at least 24×24. Tapping the format, mode and lock controls works. **M:** Screenshots of the error states show text wrapping without clipping. |
| AC-45 | pass with D1 (Should) | **B:** After loading `sample-landscape.jpg` (JPEG, quality shown), the settings card ends at 770 px and the preview frame at 636 px. Both are fully visible at 1280×800 with no scrolling and no horizontal scroll. **Edge state (D1):** a transparent PNG with JPEG selected pushes the settings card to 859 px, so Quality is cut off. See defects. |
| AC-46 | pass | **B:** The viewport was resized through 390×844, 844×390, 768×1024, 1024×768 and 1280×800. The image, settings and output stay the same. The preview refits with no distortion (ratio 1.714 kept) and the "Shown at N %" caption updates. Real device rotation was not tested. |

### Console and automated scan

- **Console:**
  - **Chrome:** clean in every session where the harness did not read
    pixels from a canvas. The only warning in the first core session was
    Chrome's "multiple readback… willReadFrequently" message, caused by the
    test itself calling getImageData twice. A rerun of the alpha-scan,
    WebP and orientation flows without that harness code was clean. `app.js`
    already uses `willReadFrequently`.
  - **Firefox and WebKit:** clean.
  - There were no page errors and no CSP violations.
- **axe-core:** 0 violations in 6 states:
  - empty
  - loaded in percentage mode
  - loaded in pixel mode and ready
  - field error plus file error
  - alpha notice plus size error
  - simulated no-WebP note

  axe marked 2–4 colour-contrast nodes per state as "needs review", plus one
  label-content-name-mismatch in the error state. It cannot compute
  contrast for text over the checkerboard or overlay. Those colours were
  checked by the token ratios under AC-42.

## Defects

### D1: Quality controls fall below the fold at 1280×800 when the JPEG alpha notice shows

- **Severity:** low. AC-45 is a Should item, and under scope.md a miss is a
  follow-up, not a blocker.
- **Steps to reproduce:**
  1. Open the page in a 1280×800 viewport.
  2. Load a PNG with transparent areas (an 800×600 test image was used).
  3. Select JPEG.
- **Expected:** the settings and the resized preview are both fully visible
  without scrolling (AC-45).
- **Actual:**
  - The alpha notice (about 80 px) pushes the settings card down to 859 px.
  - The quality slider (776–816 px), the quality box (775–817 px) and
    "Lower quality makes a smaller file." (821–842 px) are partly or fully
    below the 800 px fold.
  - The page scrolls vertically by about 112 px.
  - The preview, compare lines, Download, Start over and every other
    setting stay visible.
- **Normal state:** in the state right after load, AC-45 passes for every
  fixture tried.

### Non-defect observations

- **Tab skips Download while processing.** During processing Download is
  disabled, as AC-26 requires, so a Tab pressed at that moment skips it.
  Once the output is ready it is back in the tab order. This is as designed.
- **Harness errors, not app defects.** The first accessibility run reported
  4 failures that turned out to be harness errors:
  - a radio was labelled by its id instead of its tag name
  - the test pressed keys before processing had finished, so it tabbed past
    a Download button that was disabled at that moment
  - Playwright's `check()` in WebKit is blocked by the visible radio face
    that covers the hidden input

  Each check was corrected and rerun, and all pass (see AC-37 and AC-27).

## Unrun or partly covered checks

| Check | Status | Reason |
| --- | --- | --- |
| Real screen reader speech (NVDA, VoiceOver, TalkBack) | NR | No screen reader available. Live regions were checked through the DOM only (AC-40). |
| Real OS drag-and-drop | Simulated | Synthetic DragEvents were used (AC-6, AC-7, AC-32). |
| A real browser without a WebP encoder (for example older Safari) | Simulated | Every available engine can encode WebP (AC-30, AC-9 fallback). |
| Real device rotation and real browser zoom (Ctrl +) | Emulated | Viewport resize and device scale factor were used (AC-43, AC-46). |
| AC-26 on a "mid-range laptop" | Partly covered | Timing was measured on a 2-vCPU VM and is well under 2 s. |
| Forced colours or high contrast mode | Informational only | Emulated. The selected segment is distinguishable and the focus outline is present. Not an AC. |
| Mobile Safari and Chrome Android on real devices | NR | No devices available. Covered by emulated touch at 320 px in Chromium only. |
