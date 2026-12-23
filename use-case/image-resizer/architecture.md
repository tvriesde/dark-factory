# Architecture: Image resizer

- **Source issue:** [#30](https://github.com/tvriesde/dark-factory/issues/30)
- **Use-case path:** `use-case/image-resizer/`
- **Author:** Architect, for issue #30 (2026-12-03)
- **Status (issue #30):** **`ready`**. There are no blockers. Section 12 lists
  some non-blocking flags for the Developer and Tester.
- **Inputs reviewed:**
  - `brief.md`: Gate 1 approved. Gate 2 (Figma) was waived by the maintainer
    (item 5).
  - `requirements.md`: AC-1 to AC-46, BR-1 to BR-17, and A-12 to A-15. Status
    `ready`. AC-9 and BR-10 include the WebP-to-PNG exception.
  - `scope.md`: 41 must-haves. The Should items are AC-13, AC-14, AC-15 and
    AC-17 (percentage mode) and AC-45.
  - `design.md`: `design: approved (Figma gate waived by maintainer for #30)`.
    It is the design of record.
  - Conventions: `use-case/README.md`, `use-case/santa-gift-ideas/`,
    `scripts/build_pages.py`.
- **Classification:** New case. No existing behaviour of this case needs to
  stay the same.

## 1. Summary of the plan

The case is one static page with three hand-written files:
`index.html`, `styles.css` and `app.js`. It has no build step, framework,
module bundler, external fonts, CDN, analytics, service worker or storage.

The flow works like this:

1. The page reads the image header bytes locally. This checks the type, the
   format and the pixel count before a full decode.
2. It decodes the image with an off-DOM `HTMLImageElement`. That element
   applies EXIF orientation the same way the original thumbnail does.
3. It resizes on a 2D canvas with `imageSmoothingQuality = "high"`. For large
   reductions it first halves the image in steps.
4. It encodes with `canvas.toBlob`.
5. It shows the result through a `blob:` object URL. Download uses that same
   blob, so the visitor saves exactly what the preview shows (BR-15).

A meta Content-Security-Policy with `connect-src 'none'` adds a second guard
for AC-1 and AC-2. It blocks requests even if a later edit tries to make one.

### Should items: recommendation

| Item | Recommendation | Reason |
| --- | --- | --- |
| Percentage mode (AC-13, AC-14, AC-15, AC-17) | **Include in this build.** | It needs about 60 more lines in `app.js`: one field, one target `<output>`, two math helpers and the mode-switch rules in §5.4. The rules are fully specified, and the same validation and render pipeline is reused. **All or nothing** (`scope.md` §3.2): if any of these four criteria fails, the Developer removes the whole "Resize by" fieldset and percentage code rather than shipping it partly working. |
| AC-45 (1280 × 800, no scroll) | **Include.** | It is CSS only. Use the desktop grid and the preview height `clamp(240px, 100vh - 360px, 560px)` from `design.md` §4.2. A miss is logged as a follow-up, not a hold. |

If percentage mode ships, these become must-haves: AC-13, AC-14, AC-15,
AC-17, and the percentage clauses of AC-9, AC-37 and AC-39.

## 2. Files

| File | Action | Contents |
| --- | --- | --- |
| `use-case/image-resizer/index.html` | **Create** (Developer) | Semantic markup for every state (§3), CSP and favicon meta, `<noscript>` message, and the two live regions. No inline script, no inline `style=""` attributes, no inline event handlers. |
| `use-case/image-resizer/styles.css` | **Create** (Developer) | Design tokens (`design.md` §3), a mobile-first layout with breakpoints at 601px and 1024px, the segmented controls, the drop-zone states, the preview frame with a CSS checkerboard, focus rings, and `prefers-reduced-motion` and `forced-colors` rules. Only `url(data:…)` is allowed, or no `url()` at all. No `@import`. |
| `use-case/image-resizer/app.js` | **Create** (Developer) | One classic script loaded with `defer`, wrapped in an IIFE with `'use strict'`, like `santa-gift-ideas/app.js`. Sections in §4 and §5. |
| `use-case/image-resizer/architecture.md` | This file (Architect) | — |
| `use-case/image-resizer/verification.md` | Later (Tester) | — |

**Must not change:**

- Other cases in `use-case/`
- `scripts/`, `tests/`, `agent-workflow.html` and the root `README.md`
- The other artifacts in this directory (each has its owner)

**Do not add:**

- Image fixtures, a test page or any other `.html`, `.js` or image file to
  this directory. The Pages build publishes every such file
  (`PUBLIC_EXTENSIONS` in `scripts/build_pages.py`).
- A directory named `insights` (reserved by the build).

The Pages catalog picks up the case automatically because
`use-case/image-resizer/index.html` exists and the slug is valid.

**Size expectations:** `app.js` should be about 700 to 900 lines of plain
ES2020, with no transpiling. Target browsers are the latest two versions of
Chrome, Edge, Firefox and Safari, plus iOS Safari and Android Chrome (A-12).

## 3. Page structure (`index.html`)

The DOM order is the same at every breakpoint. CSS never reorders elements
(`design.md` §1.4, §6). IDs are listed so the Developer and Tester share
names.

```text
<!doctype html> <html lang="en" class="no-js">
<head>
  meta charset utf-8; meta viewport width=device-width, initial-scale=1
  meta http-equiv="Content-Security-Policy" (see §8.1)  ← before any script/style
  <title>Image resizer</title>
  <link rel="icon" href="data:,">         ← stops the automatic /favicon.ico request (AC-2)
  <link rel="stylesheet" href="styles.css">
  <script src="app.js" defer></script>
<body>
  <header class="site-header">
    h1 "Image resizer"
    p#lead (lead text; hidden once an image is loaded)
    p.privacy (inline SVG lock icon aria-hidden + "Your image stays on this device. Nothing is uploaded.")
  <main>
    <noscript> S16 message </noscript>
    section#source.source.js-only  (aria-labelledby on the visible heading or aria-label "Image")
      div#drop-zone  (empty state: icon, "Drag an image here, or" / "Drop to load image")
      div#file-bar hidden  (img#original-thumb, p#original-name, p#original-meta)
      button#choose type=button "Choose image" | "Choose another image"
      input#file type=file accept="image/png,image/jpeg,image/webp" tabindex=-1 class=visually-hidden
      p#limits "PNG, JPEG or WebP · up to 25 MB · up to 50 MP"
      p#reading hidden (spinner + "Reading image…")
      div#file-message hidden (icon, span#file-message-text, button#dismiss aria-label="Dismiss message" ×)
    section#settings hidden aria-labelledby=settings-h  (h2#settings-h "Resize")
      fieldset#size  legend "Size"
        fieldset#mode  legend "Resize by"  radios name=mode value=px|pct  (segmented)
        div#px-fields
          label[for=width] "Width (px)"  input#width type=text inputmode=numeric autocomplete=off
          p#width-error.field-error hidden
          input#lock type=checkbox checked + label "Keep aspect ratio" + chain icon (aria-hidden)
          label[for=height] "Height (px)" input#height …  p#height-error hidden
        div#pct-fields hidden
          label[for=percent] "Percentage (%)" input#percent …  p#percent-error hidden
          output#pct-target for=percent "Target: W × H px"
          p "Percentage always keeps the aspect ratio."
        p#size-error.field-error hidden    (S8; linked to width+height or percent)
      fieldset#output  legend "Output"
        fieldset#format legend "Output format"  radios name=format value=png|jpeg|webp
          p#webp-unsupported hidden "Not supported in this browser"  (aria-describedby of the WebP radio)
          div#fallback-note hidden (S13)   div#alpha-note hidden (S12, describedby of JPEG radio)
        label#quality-label[for=quality] "Quality (1–100)"
        input#quality-range type=range min=1 max=100 step=1 aria-labelledby=quality-label
        input#quality type=text inputmode=numeric
        p#quality-help "Lower quality makes a smaller file." / PNG helper
        p#quality-error hidden
    section#preview hidden aria-labelledby=preview-h  (h2#preview-h "Preview")
      div#preview-frame (checkerboard; aria-busy while processing)
        img#preview-img alt="Resized preview, W × H pixels"
        div#preview-overlay hidden ("Processing…" | "Not updated – fix the highlighted field")
      p#scale-caption
      dl/p#compare  Original line / Resized line + span#ready badge
      p#encode-error hidden (S14)
      button#download type=button (⬇ aria-hidden + "Download") aria-describedby=save-name
      p#save-name "Saves as …"
      button#start-over type=button "Start over"
  <footer> "Resizing happens in your browser. One image at a time." </footer>
  div#status.visually-hidden role=status aria-live=polite   (empty at load)
  div#alert.visually-hidden role=alert aria-live=assertive  (empty at load)
```

- Render the drop zone, Choose button and file bar inside one element,
  `#source`, so the Choose button keeps its DOM position and focus after a
  load (`design.md` §5, §6). In the loaded state, `#source` takes the
  file-bar look and is still a drop target.
- `.no-js .js-only { display: none }` hides the tool when JavaScript is off.
  The first line of `app.js` removes the `no-js` class. The CSP forbids an
  inline script, so this cannot be done inline.
- Do not use a `<form>`. Enter in a field must commit the value and must not
  submit anything.
- Inline SVG icons are decorative and need `aria-hidden="true"` and
  `focusable="false"`. In HTML, leave out the `xmlns` attribute so that no
  `http://` string appears in the markup. This keeps the static scan in
  §10.1 clean.
- No `innerHTML`, `outerHTML`, `insertAdjacentHTML` or `document.write`
  anywhere. All user-supplied text, such as file names, goes in through
  `textContent` (AC-32, BR-16).

## 4. State model (`app.js`)

There is one module-level `state` object. DOM updates go through small
`show…` and `update…` functions plus one `syncDownload()` that decides
whether Download is enabled.

```text
const LIMITS = { maxBytes: 26214400, maxInPixels: 50000000,
                 maxSide: 8192, maxOutPixels: 16777216,
                 pctMin: 1, pctMax: 400, qMin: 1, qMax: 100, qDefault: 85 };

state = {
  webpEncode: boolean,          // detected once at start-up (§5.6)
  loadToken: 0,                 // ++ on each load attempt and on Start over; stale results are discarded
  source: null | {
    name, bytes, format: 'png'|'jpeg'|'webp',   // format comes from magic bytes (§5.2)
    width, height,              // decoded, orientation-applied (naturalWidth/Height)
    url,                        // object URL of the File (thumbnail + decode)
    img,                        // the decoded off-DOM HTMLImageElement used as the draw source
    hasAlpha: boolean           // §5.7
  },
  mode: 'px' | 'pct',
  lock: true,
  raw: { width: '', height: '', percent: '100', quality: '85' }, // field text as typed
  errors: { width: null, height: null, percent: null, quality: null, size: null },
  target: { w, h } | null,      // last *valid* committed target
  format: 'png'|'jpeg'|'webp',
  fallbackNote: false,          // S13 note visible
  output: null | { blob, url, w, h, format, bytes },
  outputStale: false,           // preview no longer matches the settings (invalid input or failed encode)
  processing: false,
  encodeError: false,
  renderToken: 0,               // ++ per render; late blobs from older renders are dropped
  timers: { debounce, overlay, reading }
}
```

**Derived rule:** Download is enabled only when all of these are true:

- `state.output` exists
- `!processing`
- `!outputStale`
- `!encodeError`
- there are no errors in `errors`, ignoring the quality error while the
  format is PNG

`syncDownload()` runs after every state change. If Download has focus when
it is about to be disabled, focus moves to `#start-over` first (`design.md`
§6, last row).

**Nothing in this object is ever saved.** Reloading the page starts from the
initial values (BR-2, AC-3).

## 5. Behaviour

### 5.1 Start-up

1. Remove the `no-js` class.
2. Detect WebP encoding (§5.6).
3. If WebP cannot be encoded, set the WebP radio to `disabled` and show
   `#webp-unsupported`.
4. Wire up the events.
5. Attach the window-level `dragover` and `drop` guards (§5.10).

The empty state (S1) is the markup default. It shows no errors and no
announcements.

### 5.2 Loading an image (AC-5 to AC-8, AC-20 to AC-24)

The same pipeline runs for the picker (`change` on `#file`) and for a drop.

1. **Pick the file.** Take `files[0]`. Set `several = files.length > 1`.
   Then do `++loadToken` and remember the token.
2. **Check the type (AC-20, AC-21).** The allowed `File.type` values are
   `image/png`, `image/jpeg` and `image/webp`.
   - If `File.type` is empty, which some systems report for `.webp`, fall
     back to the extension (`.png`, `.jpg`, `.jpeg`, `.webp`).
   - Otherwise show the exact error "This file isn't a supported image.
     Choose a PNG, JPEG or WebP file."
3. **Check the file size (AC-22).** If `file.size > 26,214,400`, show "This
   file is too large. Choose an image of 25 MB or less." This happens before
   any bytes are read or decoded.
4. **Read and sniff the header.** Read `file.slice(0, 524288).arrayBuffer()`.
   Identify the format from magic bytes only:
   - PNG: `89 50 4E 47 0D 0A 1A 0A`
   - JPEG: `FF D8 FF`
   - WebP: `RIFF` at 0 and `WEBP` at 8

   If none matches, show the "couldn't be read" error (AC-24). For example, a
   GIF renamed to `.png` reaches this point and is not silently decoded. The
   sniffed format, not the extension, drives the format label and the default
   output.
5. **Check the pixel count before decoding (AC-23).** Parse the dimensions
   from the header:
   - **PNG:** IHDR width is the u32 big-endian value at offset 16, and the
     height is at offset 20. The colour type is at offset 25.
   - **JPEG:** Walk the segments from offset 2:
     - Skip `FF` fill bytes.
     - Markers `D0`–`D7` and `01` have no length.
     - A SOFn marker is `C0`–`CF` except `C4`, `C8` and `CC`. The height is
       the u16 big-endian value at segment +5, and the width is at +7.
     - Stop at `DA` or at the end of the slice.
   - **WebP:**
     - Chunk `VP8 `: width = u16 little-endian at 26 `& 0x3FFF`, height at 28
       `& 0x3FFF`.
     - Chunk `VP8L`: the 14-bit width-minus-1 and height-minus-1 come from
       bytes 21 to 24. The alpha bit is `(b24 >> 4) & 1`.
     - Chunk `VP8X`: the flags are at 20 (alpha flag `0x10`). Width-minus-1
       is the u24 little-endian value at 24, and height-minus-1 is at 27.

   If `w × h > 50,000,000`, show "This image has too many pixels. Choose one of
   50 megapixels or less (for example 8,000 × 6,000)." The image is not
   decoded. If the header cannot be parsed, continue. Step 7 checks again.
6. **Decode.** Do `url = URL.createObjectURL(file)`, then
   `img = new Image(); img.decoding = 'async'; img.src = url; await img.decode()`.
   - On rejection, revoke `url` and show "This image couldn't be read. The
     file may be damaged. Try another file." (AC-24).
   - Show `#reading` only if this takes more than 300ms (S3).
7. **Check after decoding.** If `naturalWidth` or `naturalHeight` is 0, the
   image is unreadable. If their product is over 50,000,000, it has too many
   pixels. In both cases, revoke the URL.
8. **Drop stale loads.** If the token no longer equals `loadToken`, revoke
   `url` and stop. This happens when a newer choice or Start over came in.
9. **Commit (AC-8).**
   - Cancel any pending debounce and render with `++renderToken`.
   - Revoke the old `source.url` and `output.url`.
   - Set `source` and compute `hasAlpha` (§5.7).
   - Reset all settings to the AC-9 defaults:
     - `mode = 'px'` and `lock = true`
     - the fields show the original width and height
     - `percent = '100'` and `quality = '85'`
     - `format` = the sniffed format, or `'png'` if the format is WebP and
       `!webpEncode`. In that case also set `fallbackNote = true`.
   - Clear all errors and notices.
   - Set `#original-thumb.src = url` and its alt to "Original image, W × H
     pixels".
   - Relabel `#choose` to "Choose another image".
   - Unhide `#settings` and `#preview`, and hide the lead text.
   - Reset `#file.value = ''`, so choosing the same file again fires
     `change`.
10. **Announce on the status region.** The message is "Loaded `<name>`, `<W>`
    × `<H>` pixels". Add ". WebP output isn't supported in this browser, so
    PNG is selected." when the fallback applies. Add the size error text when
    the defaults are over the output limits (§5.3, flag F2). If `several` is
    true, show the S10 notice in `#file-message`. Its text goes into the same
    status message, after the load text.
11. **First render.** Render at once, without a debounce. Do not announce
    "Resized to…" for this render, because the load message already gives
    the dimensions. Later renders do announce it (AC-25).

**Rejections never change an image that is already loaded (EF-1, EF-2,
design principle 3):**

- The error is shown in `#file-message`, with the error style and Dismiss
  button.
- The text is announced through `#alert`.
- Focus does not move.

For the several-files case: if the first file is rejected, show only its
error and leave out the S10 notice.

### 5.3 Validation (AC-16 to AC-19, AC-28)

**Parsing:** `parseWhole(raw)`:

1. Trim the value.
2. Require `^\d+$`. This rejects empty values, `-5`, `12.5`, `1e3`, `+5`,
   `abc` and spaces inside the number.
3. Convert with `Number()`.
4. Check the range.

Leading zeros are allowed, so `012` becomes 12.

| Field | Range | Error copy (`design.md` §8) |
| --- | --- | --- |
| Width, Height | 1–8,192 | Enter a whole number from 1 to 8,192. |
| Percentage | 1–400 | Enter a whole number from 1 to 400. |
| Quality | 1–100 (checked only while the format is JPEG or WebP) | Enter a whole number from 1 to 100. |

**When a field is invalid:**

1. Show `#<field>-error` with the ⚠ icon and the text.
2. Set `aria-invalid="true"`.
3. Add the error ID to the field's `aria-describedby`.
4. Set `outputStale = true`, which shows the "Not updated – fix the
   highlighted field" overlay over the last valid preview.
5. Disable Download.
6. Announce through `#alert` once per new error, so the alert is not repeated
   while the same error stays.

When the value is corrected, all of these are reversed, and then the output
is rendered again (AC-19).

**Output size (S8, AC-18):**

- When both sides are valid and `w × h > 16,777,216`, show `#size-error`:
  "That's too big. The output can have at most 16,777,216 pixels (for example
  4,096 × 4,096). This size is `<W>` × `<H>` = `<N>` pixels." Numbers in this
  message use `en-US` thousands separators.
- In pixel mode, link it with `aria-describedby` to Width and Height. In
  percentage mode, link it to Percentage.
- **Percentage mode only:** if a calculated side is over 8,192 but the area is
  within the limit, use the same S8 slot with "That's too big. Each side can be
  at most 8,192 pixels. This size is `<W>` × `<H>` pixels." This is new copy
  (flag F1). If the area is also over the limit, the area message wins.

**Timing (BR-15):**

- Text fields commit after a 300ms pause in typing (`input` plus a debounce),
  and at once on Enter (`keydown`) or `change`/blur.
- The slider commits after 300ms.
- Format and mode radios, and the lock checkbox, commit at once.

On commit, run in this order: validate → lock sync (§5.4) → output-size check
→ render, if everything is valid.

**Quality while PNG is selected:**

- The slider and field are `disabled`. The helper text becomes "PNG is
  lossless, so quality doesn't apply."
- Any quality error is hidden and its `aria-invalid` is removed. The raw
  value is kept.
- If the format changes back to JPEG or WebP, the quality value is checked
  again.

**Slider and field sync:** Slider `input` writes the field value. A valid
value typed in the field moves the slider.

### 5.4 Size math: aspect lock and percentage

All rounding uses `Math.round` on a **single division of integers**, so that
exact halves round up as `round()` does in BR-7, BR-8 and BR-9. Do not
precompute a floating-point ratio such as `w * (oh / ow)`, because that can
drift by 1 at a half.

| Function | Formula | AC check |
| --- | --- | --- |
| `lockedHeight(w)` | `max(1, round(w * oh / ow))` | AC-10: 1200 → 900. AC-11: 1 → 1. AC-12: 500 → 375. |
| `lockedWidth(h)` | `max(1, round(h * ow / oh))` | AC-10: 450 → 600 |
| `pctTarget(p)` | `{ w: max(1, round(ow * p / 100)), h: max(1, round(oh * p / 100)) }` | AC-13: 25 % of 4000 × 3000 → 1000 × 750. AC-14: 1 % of 50 × 30 → 1 × 1. |
| `pctFromWidth(w)` | `clamp(round(w * 100 / ow), 1, 400)` | AC-15: 1200 on 4000 → 30 |

**Lock rules (BR-8):**

- The lock runs only when the field just edited is valid. It writes the other
  field, using `textContent`-safe `value` assignment, and checks that field
  again. A calculated value over 8,192 shows that field's own range error,
  and the visitor fixes it by lowering the edited value.
- While the edited field is invalid, the other field is not changed.
- Turning the lock on sets Height from the current valid Width (AC-12). If
  Width is invalid, nothing changes until Width becomes valid.
- With the lock off, the fields are independent (AF-2).

**Mode switching (BR-9):**

- **Pixels to percentage:** `P = pctFromWidth(last valid target w)`, or 100
  if there is no valid target. Write P to the field, then set the target to
  `pctTarget(P)`. Clear the pixel-field errors, because those fields are now
  hidden. Hide `#px-fields` and `#lock`'s row, and show `#pct-fields`.
- **Percentage to pixels:** write the current valid target into Width and
  Height **without recalculating**, and set the lock on. For AC-15, 1200 ×
  900 stays 1200 × 900. If the percentage is invalid at that moment, use the
  last valid target. Clear the percentage error.
- Focus stays on the radio.

**Default size over the output limit (flag F2):** BR-6 and AC-9 together mean
that an input over 16,777,216 pixels, or wider or taller than 8,192 px, loads
with defaults that are already invalid. For example, a 24 MP photo at 6000 ×
4000 is too large. Follow the approved rules literally:

- Show the S8 error or field error at once, with Download disabled.
- The preview frame has no image yet and shows the overlay text "Not updated
  – fix the highlighted field".
- The error text is added to the single load status message, so the polite
  load message and an assertive alert do not compete.
- The visitor resizes down, and the normal flow continues.

### 5.5 Render pipeline (AC-25, AC-26, AC-31, AC-33)

```text
async function render({ announce }) {
  const token = ++state.renderToken;
  state.processing = true; syncDownload();               // Download disabled at once (AC-26)
  set Resized size text to "—"; set #preview-frame aria-busy=true;
  start overlay timer: after 150 ms show "Processing…" overlay (S5)
  await nextFrame();                                     // rAF + setTimeout 0, so the disabled state paints
  try {
    canvas = drawResized(source.img, sw, sh, tw, th, /*fillWhite*/ format === 'jpeg');
    blob = await toBlobP(canvas, MIME[format], lossy ? q / 100 : undefined);
  } catch { blob = null } finally { release canvases (width = height = 0) }
  if (token !== state.renderToken) return;               // a newer render or a reset replaced this one
  if (!blob || blob.size === 0 || blob.type !== MIME[format]) → encode failure (S14, §5.11)
  else: revoke old output.url; output = { blob, url: createObjectURL(blob), w: tw, h: th, ... };
        preview img src = url; alt "Resized preview, W × H pixels"; show sizes, Ready badge,
        "Saves as <name>"; outputStale = false; encodeError = false;
        if (announce) status("Resized to W × H pixels")
  processing = false; clear overlay timer; aria-busy=false; syncDownload();
}
```

**`drawResized` (A-14, best built-in quality):**

- Every context uses `imageSmoothingEnabled = true` and
  `imageSmoothingQuality = 'high'`.
- **Multi-step downscale:** Start with `cur = source` and its size `cw × ch`.
  While `cw >= 2·tw` or `ch >= 2·th`, halve each axis that is at least twice
  its target (`ceil(c / 2)`). Draw `cur` into a new temporary canvas of that
  size. Release the previous temporary canvas, but not the source.
  - This gives Firefox and Safari a quality close to Chrome's mipmapped
    `high` path, at the cost of a few extra draws. For example, 4000 × 3000
    to 1200 × 900 is one halving plus a final draw.
- **Area guard:** if any intermediate step would be over 16,777,216 pixels,
  skip the remaining steps and draw straight to the final size. iOS Safari
  limits a canvas to that area. This can happen in a free resize, such as
  8000 × 6000 to 8000 × 100.
- **Upscale:** a single draw.
- **Final canvas:** exactly `tw × th`.
  - For JPEG, first use `fillStyle = '#FFFFFF'` and `fillRect` over the whole
    canvas. Then draw, so that partly or fully transparent pixels blend with
    white (AC-29, BR-12).
  - PNG and WebP keep alpha.
- `getContext('2d')` returning `null` or throwing counts as an encode failure.

**Why the output has no metadata and the right orientation (AC-33):**

- `canvas.toBlob` writes fresh pixel data only. It never copies EXIF, GPS or
  XMP.
- The decode source is an `HTMLImageElement`, which applies EXIF orientation
  in current browsers (`image-orientation: from-image` by default). Its
  `drawImage` uses the oriented image. So the output matches the original
  thumbnail, which is an `<img>` of the same URL.
- `naturalWidth` and `naturalHeight` are already oriented.
- Animated inputs: `drawImage` uses the first or default frame (requirements
  §6 allows this).

**Performance (AC-26):** For a 4000 × 3000 JPEG to 1200 × 900, the image is
already decoded at load. A render is two draws plus a 1.1 MP JPEG encode,
which normally takes well under 300ms on a mid-range laptop. A render does
not decode the file again.

### 5.6 Output format, quality and WebP detection (AC-9, AC-27, AC-28, AC-30)

**WebP detection (BR-10):**

- Detection runs once at start-up, from actual behaviour:
  `c = document.createElement('canvas'); c.width = c.height = 1;`
  `webpEncode = c.toDataURL('image/webp').startsWith('data:image/webp')`.
- Browsers without a WebP encoder return a PNG data URL, so the test is
  exact.
- Never read `navigator.userAgent`.
- At encode time, the `blob.type` check in §5.5 is a second guard.

**Encoding:**

- MIME types: `png → image/png`, `jpeg → image/jpeg`, `webp → image/webp`.
- File extensions: `png`, `jpg`, `webp`.
- Lossy quality argument: `q / 100`, with `q` an integer from 1 to 100.
- PNG ignores quality.

**Changing the format:**

- Render again at once.
- Toggle the quality controls (S11).
- Show or hide the alpha notice (§5.7).
- If `fallbackNote` is set, clear it and remove `#fallback-note` with
  `hidden`. Also remove it from the Output-format fieldset's
  `aria-describedby`. It does not come back for this image (`design.md` S13,
  decision 7).
- Changing the size or quality does not clear the note.

**When WebP is unsupported:**

- The WebP radio has `disabled` and `aria-describedby="webp-unsupported"`.
- The visible text reads "Not supported in this browser" (AC-30).

### 5.7 Transparency detection (AC-29, S12)

`hasAlpha` is computed once at commit:

- **JPEG:** `false`.
- **PNG:** possible alpha if the IHDR colour type is 4 or 6, or a `tRNS` chunk
  comes before `IDAT` in the header slice.
- **WebP:** possible alpha if the VP8X alpha flag or the VP8L alpha bit is
  set. `VP8 ` (lossy, simple format) has no alpha.
- **If alpha is possible, scan the pixels:**
  1. Draw the source into a canvas of at most 4,000,000 pixels, scaled
     uniformly, with smoothing on.
  2. Call `getImageData`.
  3. `hasAlpha` = any alpha value below 255.
  4. Release the canvas.
- This is exact up to 4 MP. Above that, smoothing averages alpha, so any
  meaningful transparent area is still found. Only isolated single
  transparent pixels in very large images can be missed. This is an accepted
  tradeoff (§11).

`#alpha-note` is shown when `hasAlpha && format === 'jpeg'`. It is linked to
the JPEG radio with `aria-describedby`. It is not announced separately.

### 5.8 Download and file name (AC-31, AC-32, AC-34)

**On click:**

1. Create an `<a>` with `href = output.url` and `download = fileName`.
2. Hide it, append it to `body`, call `.click()` and remove it.
3. Do **not** revoke the URL here. Some browsers start the save
   asynchronously, so the URL is revoked only when the output is replaced or
   cleared.
4. Announce "Download started" on the status region.
5. Focus stays on Download, and Download stays enabled for repeat downloads
   (AC-34).

**`fileName = base + '-' + W + 'x' + H + '.' + ext` (BR-14):**

1. `base` = the original name up to its last `.`, if that `.` is at an index
   greater than 0. Otherwise the whole name.
2. Replace each run of the characters `<>:"/\|?*` and control characters
   `U+0000–U+001F` and `U+007F` with a single `-`.
3. Trim leading and trailing whitespace, `.` and `-`.
4. Cut to 100 code points, so the name stays well under file-system limits.
5. If the result is empty, use `image`.

Examples:

- `holiday.jpeg` resized to 800 × 600 PNG → `holiday-800x600.png`
- `<b>my photo</b>.png` → `b-my photo-b-800x600.png`
- `café.jpg` → `café-800x600.jpg`

**Display:** The name is shown with `textContent` in `#original-name` and in
"Saves as …". CSS uses `overflow-wrap: anywhere`, so long names wrap instead
of being cut off.

### 5.9 Start over and Dismiss (AC-36)

**Start over:**

1. `++loadToken` and `++renderToken`, which cancels any decode or encode in
   progress.
2. Clear all timers.
3. Revoke `source.url` and `output.url`.
4. Clear `img.src` on the thumbnail and the preview.
5. Reset `state` to its initial values. Keep `webpEncode`.
6. Hide `#settings`, `#preview`, all errors and all notices. Show the empty
   drop zone and the lead text.
7. Relabel the button "Choose image".
8. Reset `#file.value`.
9. `#choose.focus()`.
10. Announce "Cleared".

There is no confirmation dialog.

**Dismiss:** Hide `#file-message`, then focus `#choose`.

### 5.10 Drag and drop (AC-6, AC-7)

- **`#source`** (the drop zone, or the file bar once an image is loaded):
  - On `dragenter` and `dragover`, if `dataTransfer.types` includes `Files`:
    call `preventDefault()`, set `dropEffect = 'copy'` and add `.is-dragover`.
  - The `.is-dragover` state uses a solid 3px Primary border, the tint, the
    download-arrow icon and the text "Drop to load image". This is more than
    colour alone.
  - Use an enter/leave counter so that child elements do not cause flicker.
    `dragleave` (when the counter reaches 0) and `drop` remove the state.
  - `drop`: `preventDefault()`, then pass `dataTransfer.files` to §5.2.
- **`window`:** `dragover` and `drop` always call `preventDefault()` when
  files are involved. A drop outside `#source` is ignored, so the browser
  never navigates to or opens the file.
- A drop with no files, such as dragged text, is ignored.
- Drag and drop is an extra. `#choose` is always the keyboard path (AC-37).

### 5.11 Error handling summary

| Situation | Where it shows | Live region | Effect on current image and output |
| --- | --- | --- | --- |
| Wrong type (AC-20, AC-21) | `#file-message` | alert | Unchanged |
| Over 25 MB (AC-22) | `#file-message` | alert | Unchanged; the file is not read |
| Over 50 MP (AC-23) | `#file-message` | alert | Unchanged; not decoded if the header gives the size |
| Unreadable, or magic bytes do not match (AC-24) | `#file-message` | alert | Unchanged |
| Invalid field (AC-16, AC-17, AC-28) | Field error | alert (once) | Preview kept but marked "Not updated"; Download off |
| Output too large (AC-18) | `#size-error` | alert (once) | Same as above |
| Encode failure (AC-35): `toBlob` gives `null`, an empty blob or the wrong type, or the canvas throws | `#encode-error`: "Couldn't create the resized image. Try smaller dimensions." | alert | No Ready badge, Download off, settings still editable. The next valid change tries again. The last valid preview stays visible with the "Not updated" overlay. |
| Unexpected exception in a handler | Treated as an encode failure, or as unreadable during load | alert | The page stays usable |

**Live region helper:** `announce(region, text)`:

1. Set `textContent = ''`.
2. After 50ms, set the new text.

This lets repeated messages, such as "Download started" twice, be read again.
Visible error and notice elements have **no** `role`, so nothing is read
twice. Only `#status` and `#alert` announce (AC-40).

### 5.12 Object URL lifecycle

| URL | Created | Revoked |
| --- | --- | --- |
| Candidate source URL | §5.2 step 6 | On rejection, on a stale token, or when replaced by the next commit or by Start over |
| `source.url` | On commit (it becomes the candidate URL) | Next commit, Start over, `pagehide` |
| `output.url` | Each successful render | Next successful render, a new image, Start over, `pagehide` |

The blob for a stale render is never turned into a URL. Canvases are
released after each render and each alpha scan, which matters for iOS memory
limits.

### 5.13 Preview fit and scale caption (AC-25, AC-46)

**Fitting the preview:**

- `#preview-img` has `max-width: 100%`, `width: auto`, `height: auto` and a
  `max-height` set by the frame (desktop:
  `clamp(240px, 100vh - 360px, 560px)`; tablet and mobile: `60vh`).
- It is centred in a flex frame with a checkerboard background.
- It is never enlarged (`scope.md` §5.5).

**Scale caption:**

- On the image `load` event, and through a `ResizeObserver` on
  `#preview-frame`, compute `ratio = img.getBoundingClientRect().width /
  output.w`.
- If `ratio >= 0.995`, show "Shown at actual size".
- Otherwise show "Shown at `<min(99, max(1, round(ratio × 100)))>` % of actual
  size".

**Window and orientation changes:** A resize or rotation only reflows the
page and updates the caption. It never resets state or renders again
(AC-46).

## 6. Copy

Use `design.md` §8 word for word. Tests compare these strings exactly:

- AC-20: "This file isn't a supported image. Choose a PNG, JPEG or WebP
  file."
- AC-35: "Couldn't create the resized image. Try smaller dimensions."
- AC-9 and S13: "WebP output isn't supported in this browser, so PNG is
  selected."
- AC-30: "Not supported in this browser"
- Status messages: "Loaded `<name>`, `<W>` × `<H>` pixels", "Resized to `<W>`
  × `<H>` pixels", "Download started", "Cleared"
- AC-41 alt text: "Original image, `<W>` × `<H>` pixels", "Resized preview,
  `<W>` × `<H>` pixels"

**Number formats:**

- Dimensions in the Original and Resized lines, alt text, status messages,
  captions and file names use plain digits, as in the copy deck ("4000 × 3000
  px").
- Limit and error copy uses `en-US` thousands separators, as written in §8.
- File sizes use 1024-based units with one decimal: below 1,048,576 bytes,
  "x.x KB"; otherwise "x.x MB" (A-13).
- The `×` sign is U+00D7.

The only new copy is the per-side size message for percentage mode in §5.3
(flag F1).

## 7. CSS, responsive and accessibility constraints

**Layout:** Mobile first. Media queries are `(min-width: 601px)` for tablet
and `(min-width: 1024px)` for desktop (`design.md` §4).

| Breakpoint | Layout |
| --- | --- |
| Mobile | One column, 16px side padding, full-width buttons |
| Tablet | Max-width 760px. The Size and Output fieldsets sit side by side. |
| Desktop | Max-width 1200px. The file bar spans the full width above `grid-template-columns: 380px 1fr` (settings, then preview). A compact header (h1 and privacy note on one row) once an image is loaded, for AC-45. |
| Empty state | Centred column, max-width 720px |

**Reflow, zoom and text spacing (AC-43, AC-44, AC-46):**

- Use no fixed heights on text containers, only `min-height`.
- No `overflow: hidden` that could clip text.
- No horizontal scroll at 320px. Inputs use `width: 100%` and
  `min-width: 0`.
- File names use `overflow-wrap: anywhere`.
- No sticky or fixed bars (WCAG 2.4.11).

**Touch targets:** Buttons, segments and the checkbox row are at least 44 ×
44 CSS px. The hard floor is 24 × 24.

**Segmented radios:**

- Use a native `<input type="radio">` that is visually hidden but still
  focusable, followed by a `<span>`.
- Selected: `input:checked + span` gets the Primary fill, white text and a
  visible ✓ (a span with `aria-hidden="true"`, shown via CSS).
- Focus: `input:focus-visible + span` gets the focus ring.
- Disabled: `input:disabled + span` gets the Disabled token and a dashed
  border.
- Do not rely on `:has()`.

**Focus ring (AC-38):** `:focus-visible { outline: 3px solid #1A1F2B;
outline-offset: 2px }` on every interactive element. Use the `Highlight`
outline under `@media (forced-colors: active)`.

**Not colour alone (AC-42):**

- Errors: ⚠ icon, text and a 2px Error border.
- Drag-over: border style, icon and text.
- Lock: checkbox ✓ and the chain or broken-chain icon.
- Disabled buttons: dashed border.
- Ready: ✓ icon and the text "Ready".

**Motion (AC-43):**

- Transitions are 120ms for drag-over and the overlay fade. The spinner
  rotates.
- `@media (prefers-reduced-motion: reduce)` sets `transition: none` and
  `animation: none`, and the spinner is a static icon.

**Visually hidden:** Use the standard clip pattern for `#status`, `#alert`
and `#file`. Never use `display: none` on live regions.

**Labels (AC-39):**

- Every input has a `<label for>`. The quality slider uses
  `aria-labelledby="quality-label"`.
- Accessible names: "Width (px)", "Height (px)", "Percentage (%)", "Keep
  aspect ratio" (a native checkbox, so the state is exposed), "Quality
  (1–100)".
- Groups use `fieldset` and `legend`.

**Headings and landmarks:** One `h1`, the `h2`s "Resize" and "Preview", and
the `header`, `main` and `footer` landmarks.

**Tab order (`design.md` §6):** Choose → (Dismiss) → Resize by → Width → Keep
aspect ratio → Height | Percentage → Output format → Quality slider → Quality
field → Download → Start over. Do not set a positive `tabindex` anywhere.

## 8. Privacy, security and platform constraints

### 8.1 Content-Security-Policy (meta, first element in `<head>` after charset)

```text
default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:;
connect-src 'none'; base-uri 'none'; form-action 'none'
```

- This blocks `fetch`, XHR, beacons, WebSockets, web fonts, frames, workers
  and remote images, even if a later edit adds one.
- It allows the local CSS and JS, `blob:` previews and thumbnails, the
  `data:,` favicon and `data:` URLs in CSS.
- **Consequences for the Developer:**
  - No inline `<script>`.
  - No `style="…"` attributes in the HTML. Setting `element.style.x` from JS
    is allowed.
  - No `on…=` attributes.
- Any CSP violation reported in the console is a defect.

### 8.2 Forbidden APIs and patterns in `app.js`

- **Network:** `fetch`, `XMLHttpRequest`, `navigator.sendBeacon`,
  `WebSocket`, `EventSource`, `import()`
- **Storage:** `localStorage`, `sessionStorage`, `indexedDB`,
  `document.cookie`, `caches`, `navigator.serviceWorker`
- **Unsafe text handling:** `innerHTML` and its relatives, `eval` and
  `new Function`
- **Other:** any `http:` or `https:` URL, and `navigator.userAgent` sniffing

### 8.3 Platform

- Classic `defer` script with no ES modules, so the page also works from any
  static server.
- No build step and no dependencies.
- Offline caching is excluded, so there is no service worker. AC-1 "offline
  after first load" means the loaded page keeps working without the network.
  It does not mean the page can be reloaded offline.

## 9. Sample and test data (BR-17)

All test images are **synthetic** and made by the Tester at test time. **Do
not commit fixtures:** the Pages build would publish them. Make them in a
**separate** browser tab, such as `about:blank`, so this work does not pollute
the network log of the tab under test. Use the DevTools console:

- Draw on a `<canvas>`.
- Call `toBlob(type, quality)`.
- Save the result through a temporary `<a download>`.

| Fixture | Recipe | Used for |
| --- | --- | --- |
| `sample-landscape.jpg`, 4000 × 3000 | Canvas linear gradient plus random-noise rectangles and some text, saved as `image/jpeg` at 0.92 | AC-5, AC-10 to AC-13, AC-15, AC-25, AC-26, AC-28 (it compresses differently at different qualities) |
| `small-50x30.png` | 50 × 30 canvas, PNG | AC-14, and the "Shown at actual size" caption |
| `sample-logo.png`, 800 × 600, transparent | `clearRect` over half of the canvas and a solid shape on the rest, PNG | AC-29, AC-27 |
| `opaque-rgba.png` | A fully opaque canvas, PNG (colour type 6, no transparent pixels) | Checks that there is **no** false transparency notice |
| `sample-sticker.webp`, 800 × 800 | Canvas saved as `image/webp` in Chrome or Firefox | AC-9, AC-30 |
| `huge-10000x6000.png` | A 10000 × 6000 canvas with a flat fill, PNG. Make it in desktop Chrome or Firefox; it is small on disk. | AC-23 |
| `big.png` (26,214,401 bytes) | `new Blob([new Uint8Array(26214401)], {type: 'image/png'})` saved as `big.png` | AC-22. Its content is not an image, so getting the **25 MB** error rather than "couldn't be read" proves the size check runs before decoding. |
| `truncated.jpg` | The first 1,024 bytes of `sample-landscape.jpg` | AC-24 |
| `notes.txt`, `doc.pdf` | Any small synthetic text or PDF | AC-20 |
| `x.gif`, `x.svg`, `x.bmp`, `x.tiff`, `x.heic`, `x.avif` | The type comes from the extension, so tiny dummy or minimal files are enough. For example, an SVG text file, or the 43-byte 1 × 1 GIF. | AC-21 |
| `gif-as.png` | A real GIF renamed to `.png` | Magic-byte check: should give the "couldn't be read" error (§5.2 step 4) |
| `oriented-6.jpg` | A 400 × 200 canvas with an upward arrow and the text "TOP", saved as JPEG. Splice in an EXIF APP1 segment right after the first 2 bytes (`FF D8`): `FF E1 00 22 45 78 69 66 00 00 4D 4D 00 2A 00 00 00 08 00 01 01 12 00 03 00 00 00 01 00 06 00 00 00 00 00 00` (Orientation = 6). | AC-33: it should load as 200 × 400 and appear the same way up as the thumbnail. The output should contain no `Exif` bytes. |
| Markup name | The literal `<b>my photo</b>.png` cannot be created on disk, because `/` is a path separator (flag F3). In the tool tab's console: `dt = new DataTransfer(); dt.items.add(new File([pngBlob], '<b>my photo</b>.png', {type: 'image/png'})); file.files = dt.files; file.dispatchEvent(new Event('change'))`. On macOS or Linux, also try a file on disk named `<b>my photo<b>.png`. | AC-32 |
| Two files | Any two valid fixtures, dragged together | AC-7 |

## 10. Verification plan

**Setup:**

- Serve from the repository root as in `use-case/README.md`, then open
  `http://127.0.0.1:8000/use-case/image-resizer/`.
- Use a **fresh private or guest window** with only this case open. Other
  cases on the same origin (`turbo-legends`, `balloon-pop-panic`) write
  `localStorage`, and the same happens on Pages.
- Record the browsers and versions, the OS, and the machine for AC-26.

### 10.1 Static checks (code review)

1. Search `index.html`, `styles.css` and `app.js` for the patterns in §8.2,
   plus `http`, `//` URL strings, `@import`, `url(` (only `data:` is allowed),
   `<script` (only the one external script) and `style=`. Expected: no
   matches, apart from the allowed items.
2. The directory contains only `index.html`, `styles.css`, `app.js`, the
   Markdown artifacts and `sessions/`. There are no image or fixture files.
3. The existing Pages test still passes, and a local Pages build into a temp
   directory outside `use-case/` contains `use-case/image-resizer/index.html`,
   `styles.css` and `app.js`, with no `.md` files.

### 10.2 Network, storage and privacy (AC-1, AC-2, AC-3)

**Network panel:**

1. In DevTools → Network, turn on "Preserve log" and "Disable cache", then
   reload.
2. Expected requests: exactly `index.html`, `styles.css` and `app.js`, all
   from `127.0.0.1:8000`. There is **no** `favicon.ico` and no other origin.
   The console shows no CSP violations.
3. Clear the log. Do the whole main flow: load, resize, change the format
   and quality, Download, Start over.
4. Expected: no new `http(s)` entries. `blob:` and `data:` entries may appear
   in Chrome's list. These are local, in-memory resources, not network
   requests, so hide or ignore them with "Hide data URLs" or a `-scheme:blob`
   filter.

**Offline:**

1. After the first load, set Network to **Offline**.
2. Repeat the full flow. Expected: everything works (AC-1).
3. Optionally, repeat this in Firefox with "Work offline".

**Storage (AC-3):** After the flow, open Application (or Storage in
Firefox). Cookies, Local storage, Session storage, IndexedDB, Cache storage
and Service workers must show nothing for the origin. Reload: the S1 empty
state shows with no image, settings or errors.

### 10.3 Criteria map

The ✱ mark means "only if percentage mode ships".

| AC | How to check | Expected |
| --- | --- | --- |
| AC-4 | Fresh load | h1, lead, privacy note, limits line, and the labelled "Choose image" button. `#settings`, `#preview`, Download and Start over are hidden. No error. |
| AC-5 | Choose `sample-landscape.jpg` | Thumbnail, name, "JPEG", 4000 × 3000 px, size in MB. Status message "Loaded sample-landscape.jpg, 4000 × 3000 pixels" (check the accessibility tree or the `#status` text, or use a screen reader). |
| AC-6 | Drag the file over `#source`, then drop it. Drop another file on the footer or header. | The highlight changes the border, icon and text. Same result as AC-5. A drop outside the zone does nothing, and the page stays. |
| AC-7 | The OS picker allows only one selection. Drag two files at once. | The first file loads. The notice "Only the first file was loaded…" shows and is in the status message. |
| AC-8 | Change the settings, then load `small-50x30.png` | Defaults reset. The old preview and output are gone. |
| AC-9 | Load the JPEG, PNG and WebP fixtures in Chrome or Firefox. Then repeat in a browser without WebP encoding (see the AC-30 row). | Pixel mode, original W×H, lock on, format = input format, quality 85, or disabled for PNG. WebP → WebP with no note. In a browser without WebP: WebP input → PNG with the exact note, and it is in the load message. PNG and JPEG inputs show no note. Changing the format removes the note, and it does not return for that image. |
| AC-10, AC-11, AC-12 | 4000 × 3000: width 1200 → height 900. Height 450 → width 600. Width 1 → height 1. Lock off: 500 × 500 → output 500 × 500. Lock on → height 375. | As listed. Check the output dimensions in the Resized line and in the downloaded file. |
| AC-13 ✱ | Percentage 25 | Target 1000 × 750, and the output is 1000 × 750 |
| AC-14 ✱ | `small-50x30.png`, 1 % | 1 × 1 |
| AC-15 ✱ | Pixels 1200 × 900 → Percentage → Pixels | Shows 30 %, then 1200 × 900 with the lock on |
| AC-16 | Width and height: empty, 0, -5, 12.5, abc, 8193 | Error "Enter a whole number from 1 to 8,192." next to the field. `aria-invalid="true"`, the error is linked with `aria-describedby`, and Download is disabled. The other field is not changed. |
| AC-17 ✱ | Percentage: empty, 0, 401, 2.5, abc | Error "…1 to 400." and Download disabled |
| AC-18 | Lock off, 5000 × 4000. ✱ 400 % of 4000 × 3000. | The S8 message with 20,000,000 (or 192,000,000), and Download disabled |
| AC-19 | Fix each invalid value | The error and invalid marking go away, the output renders again and Download is enabled |
| AC-20, AC-21 | `notes.txt`, `doc.pdf`, and the GIF, SVG, BMP, TIFF, HEIC and AVIF dummies, both with and without an image loaded | The exact AC-20 message, announced as an alert. A loaded image stays unchanged. |
| AC-22 | `big.png` | The 25 MB message, not the unreadable one |
| AC-23 | `huge-10000x6000.png` | The pixel-limit message. The tab does not hang. |
| AC-24 | `truncated.jpg`, `gif-as.png` | The "couldn't be read" message, announced. The page stays usable. |
| AC-25 | Width 1200 | The preview fits without distortion. The Original and Resized lines show sizes. The scale caption shows a percentage. Status: "Resized to 1200 × 900 pixels". For `small-50x30.png`: "Shown at actual size", not enlarged. |
| AC-26 | Performance panel, no CPU throttling: record, type 1200, press Enter, stop when "Ready" shows | 2 seconds or less from the Enter key event to the preview image's paint. To see the Processing overlay and the disabled Download, use 6× CPU throttling or a large upscale such as 4096 × 4096. |
| AC-27 | Download as PNG, JPEG and WebP | Load each download back into the tool: the sniffed format label matches, and the dimensions match. Or check the file's magic bytes. |
| AC-28 | `sample-landscape.jpg` as JPEG at q 85, then q 40. PNG selected. Quality 0, 101, 5.5, abc. | The size at 40 is smaller than at 85. With PNG, quality is disabled and shows the lossless note. Invalid values show an error and disable Download. |
| AC-29 | `sample-logo.png` → JPEG. Also `opaque-rgba.png` → JPEG. | The transparency notice shows for the logo but **not** for the opaque PNG. In the downloaded JPEG, a formerly transparent pixel read back through a canvas is at least (250, 250, 250). |
| AC-30 | Safari, desktop or iOS, if it lacks WebP encoding there. Otherwise simulate in Chrome: pause on the first line of `app.js`, wrap `HTMLCanvasElement.prototype.toDataURL` and `toBlob` so that `'image/webp'` returns PNG output, as such browsers do, and resume. Record it as simulated. In a WebP-capable browser, download WebP. | The WebP radio is disabled with "Not supported in this browser". The downloaded `.webp` starts with `RIFF…WEBP`. |
| AC-31 | Download 800 × 600 PNG from `holiday.jpeg` (rename a fixture to that) | Exactly one file, named `holiday-800x600.png`, that is 800 × 600 and a PNG. Status: "Download started". |
| AC-32 | The markup-name injection (§9) | The name shows the literal `<b>my photo</b>.png` with no bold text. The download is named `b-my photo-b-<W>x<H>.png`. |
| AC-33 | `oriented-6.jpg` | Shows 200 × 400, and the output is the same way up as the thumbnail. The output bytes contain no `45 78 69 66` (`Exif`), and a PNG output has no `eXIf` chunk. |
| AC-34 | Download, change the quality or size, then download again | A second file with the new settings. No reload is needed. |
| AC-35 | Force an encode failure: in the console, replace `HTMLCanvasElement.prototype.toBlob` with a function that calls back with `null`. Then change the width. | The exact AC-35 message, announced as an alert. No Ready badge, Download disabled, settings still editable. After restoring `toBlob`, the next change works. Optionally, also try a 8192 × 2048 upscale on iOS. |
| AC-36 | Start over by keyboard | Empty state, focus on "Choose image", status "Cleared". Reloading the same file works. |
| AC-37 | Complete every flow with the keyboard only (Tab, Shift+Tab, Space, Enter, arrows, Home and End) | The order matches §7. There is no trap, and drag and drop is never needed. |
| AC-38, AC-42 | Look at the focus ring on each control. Check the DevTools contrast tool against the §3 tokens. Turn on forced colours (Windows High Contrast, or emulate it in Chrome). | Focus ring ≥ 3:1. Text ≥ 4.5:1. States are shown by more than colour. |
| AC-39, AC-41 | DevTools Accessibility tree | Names as in §7, and the lock is exposed as a checked or unchecked checkbox. The alt text matches the copy. |
| AC-40 | A screen reader (NVDA with Firefox or Chrome, or VoiceOver with Safari), or watch `#status` and `#alert` in the DOM | Each message is announced once, and focus does not move. |
| AC-43 | 200 % zoom at 1280px wide. Add WCAG text spacing with a DevTools style rule: `* { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important } p { margin-bottom: 2em !important }`. Emulate `prefers-reduced-motion: reduce`. | Nothing is clipped or lost, and the spinner is static with no fades |
| AC-44 | Device mode at 320 × 640. In the console: `document.documentElement.scrollWidth <= innerWidth`. | `true`. Every control is usable, the preview fits, and targets are at least 24 px (most are 44 px). |
| AC-45 (Should) | Desktop window at 1280 × 800 with an image loaded | The settings and the resized preview are visible with no scrolling. A miss is logged as a follow-up. |
| AC-46 | In device mode, rotate and resize the window during S6 | The image, settings and output stay. The caption updates and nothing is distorted. |

**Must-have coverage:** AC-1 to AC-12, AC-16, AC-18 to AC-44 and AC-46 are
all mapped. AC-13, AC-14, AC-15 and AC-17 are mapped for when percentage mode
ships. Record any check that is not run, with the reason, in
`verification.md`.

## 11. Tradeoffs

1. **`<img>` decode instead of `createImageBitmap`.** The `<img>` path gives
   one code path in every target browser. It also applies EXIF orientation
   exactly as the thumbnail shows it (AC-33). The cost is that decoding
   happens on the main thread and is not off-thread, which is acceptable for
   at most 50 MP.
2. **The header parse comes before decoding.** It adds about 60 lines, but it
   rejects over-limit images without a 200 MB decode. That matters for mobile
   tabs and AC-23. The post-decode check covers anything the header parse
   misses.
3. **Magic-byte sniffing** makes the format label and default output reflect
   the real content. It also turns renamed unsupported files into a clear
   error.
4. **Multi-step halving instead of a custom filter.** A custom filter is out
   of scope (A-14). Halving costs little and lifts quality in browsers whose
   `high` smoothing is plain bilinear.
5. **Transparency scan capped at 4 MP.** This keeps the load fast and the
   memory low. It can miss isolated single transparent pixels in very large
   images, which only affects whether the S12 notice shows. The JPEG output
   is still correctly filled with white.
6. **Meta CSP.** It is a strong, cheap guard. The cost is that the HTML
   cannot have inline styles or scripts.
7. **No test hooks in production code.** WebP-unsupported and
   encode-failure checks are simulated by the Tester in DevTools (§10.3),
   not through flags in `app.js`.

## 12. Flags (non-blocking) and blockers

| # | Flag | Handling |
| --- | --- | --- |
| F1 | Percentage mode can produce a side over 8,192 px while the area is within the limit. `design.md` §8 has no copy for this. | Use the per-side S8 variant in §5.3. The Tester checks it as part of AC-18. UX can adjust the wording later without any code change beyond the string. |
| F2 | Images over 16,777,216 pixels, or wider or taller than 8,192 px (but within the 50 MP input limit), load with AC-9 defaults that are already invalid under BR-6. | Follow the rules: show the error at once, disable Download, show the "Not updated" text in the empty preview frame, and add the error text to the load status message (§5.4). There is no automatic size change, because that would break AC-9. If the maintainer wants auto-fit, that needs a new requirement. |
| F3 | The AC-32 file name `<b>my photo</b>.png` cannot exist on any common file system, because `/` separates folders. | The Tester injects a synthetic `File` through the console (§9) and also tests a variant that can exist on disk. Record this in `verification.md`. |
| F4 | A JPEG cut off partway through its image data may be partly decoded by some browsers, which then show a grey area. In that case the tool accepts what the browser decodes. | AC-24 is verified with a JPEG that is cut off after its header (§9). If a mid-scan truncation is also tried, record what happens. |
| F5 | WebP encode support is missing only in some browsers. One may not be available to the Tester. | Use the faithful DevTools simulation (§10.3 AC-30) and record it as simulated (`scope.md` §7). |

**Blockers:** None. Every must-have and Should criterion can be built as a
safe static prototype without a backend, telemetry, build tooling or external
dependencies.

## 13. Handoff

- **To:** Triage, then the Developer (create `index.html`, `styles.css` and
  `app.js` as in §2 to §8), then the Tester (§9 and §10).
- **Status:** `ready` for issue #30.
