# Requirements: Image resizer

- **Source issue:** [#30](https://github.com/tvriesde/dark-factory/issues/30)
- **Use-case path:** `use-case/image-resizer/`
- **Classification:** New use case. No existing behavior to keep, so the
  acceptance criteria start at AC-1.
- **Author:** Business Analyst, for issue #30
- **Status:** `ready`. Nothing blocks requirements. The maintainer resolved
  all open questions for issue #30 (section 5) and confirmed the WebP-to-PNG
  default exception now stated in BR-10 and AC-9. No AC numbers changed.
- **Downstream gates (from `brief.md`):** The maintainer approves scope and
  design. A verified Figma design is needed before implementation starts.

## 1. Requirement sources

Each acceptance criterion is tagged with its source:

| Tag | Source | Content |
| --- | --- | --- |
| **R1** | Request (#30) | A tool that helps the user resize pictures. |
| **R2** | Request (#30) | It runs "online in HTML": a web page, published on GitHub Pages. |
| **R3** | Brief constraint | Static, self-contained HTML/CSS/JS. No backend, network dependencies, build step, secrets or real user data. |
| **R4** | Brief constraint | Images are processed in the browser and never uploaded. |
| **A-n** | Safe assumption | See section 4. Scope review can change these values without reworking the flows. |

## 2. Actors, outcome and prerequisites

- **Primary actor: Visitor.** Anyone who opens the published page and wants a
  smaller or larger copy of one picture from their device. No account or
  sign-in.
- **Supporting actor: Browser.** It decodes, resizes and encodes the image on
  the device and saves the downloaded file.
- **Stakeholder: Maintainer.** Approves scope and design (review gate). Does
  not use the tool at runtime.
- **Outcome:** The visitor downloads a resized copy of the image with the
  dimensions, format and quality they chose. The original file is unchanged,
  and no image data leaves the device.
- **Prerequisites:** A current browser with JavaScript enabled (see A-12) and
  the page loaded from GitHub Pages or a local static server. The visitor has
  an image file on their device.

## 3. User flows

### Main flow: resize and download one image

1. The visitor opens the page. In the empty state they see what the tool does,
   a privacy note that the image stays on their device, the accepted formats
   and limits, and a way to choose an image.
2. The visitor chooses an image with the file picker or drags it onto the drop
   zone.
3. The tool checks the file type and size, decodes the image, and shows the
   original's details: file name, format, width × height in pixels, and file
   size.
4. The size settings start at the original dimensions, in pixel mode, with
   the aspect-ratio lock on. The output format starts as the input format,
   except that a WebP input starts as PNG in a browser that cannot encode
   WebP (BR-10).
5. The visitor enters a new width, height or percentage. If the lock is on,
   the other dimension updates to match.
6. Optionally, the visitor picks an output format (PNG, JPEG or WebP) and, for
   JPEG or WebP, a quality value.
7. The tool creates the resized image on the device. It shows a preview with
   the output dimensions and file size.
8. The visitor selects **Download**. The browser saves the resized file with a
   descriptive name.
9. The visitor can change the settings and download again, choose another
   image, or start over.

### Alternate flows

- **AF-1 Resize by percentage:** At step 5 the visitor switches to percentage
  mode and enters a percentage. Both dimensions scale together.
- **AF-2 Free resize:** At step 5 the visitor turns off the lock and sets width
  and height separately. The output may be stretched.
- **AF-3 Replace image:** At any point after step 3 the visitor picks another
  image. It replaces the current one and all settings reset to defaults.
- **AF-4 Start over:** The visitor clears the current image and returns to the
  empty state.
- **AF-5 Format conversion only:** The visitor keeps 100 % (the original size)
  and changes only the format or quality.

### Error and empty flows

- **EF-1 Rejected file:** The file is not a supported image, is too large, or
  has too many pixels. The tool shows an error that explains the reason and
  the limit. Any image already loaded stays as it was.
- **EF-2 Unreadable file:** The file has a supported type but cannot be
  decoded, for example because it is corrupt. The tool shows an error, and any
  image already loaded stays as it was.
- **EF-3 Invalid size or quality input:** The tool shows an error next to the
  field and disables Download until the value is valid.
- **EF-4 Output too large:** The requested size is over the output limits. The
  tool shows an error with the limit and disables Download.
- **EF-5 Encoding failure:** The browser cannot create the output, for example
  because it runs out of memory. The tool shows an error, no download is
  offered, and the page stays usable.
- **EF-6 Unsupported output format:** The browser cannot encode WebP. The
  option is unavailable and the tool explains why. A WebP input can still be
  loaded; its default output format is PNG, with a note saying why (BR-10).
- **EF-7 Several files at once:** Only the first file is used, and the tool
  says that it handles one image at a time.

## 4. Business rules and safe assumptions

Rules marked **[R]** come from the request or brief. Those marked **[A-n]**
are assumptions that are safe for a first version. For issue #30 the
maintainer confirmed the assumptions behind Q1 to Q6 (section 5).

- **BR-1 [R4] Local only.** Decoding, resizing, encoding and download happen
  in the browser. After the page loads, no image data and no other requests go
  to any server.
- **BR-2 [R3] No persistence.** Images, previews and settings are not stored
  in cookies, localStorage, sessionStorage, IndexedDB or caches. Reloading the
  page returns it to the empty state.
- **BR-3 [A-1] One image at a time.** Single-file input. If several files are
  given, only the first is used (EF-7).
- **BR-4 [A-2] Accepted input formats:** PNG, JPEG and WebP. The browser must
  report the file type as `image/png`, `image/jpeg` or `image/webp`, and the
  file must decode. All other files are rejected (EF-1). This includes GIF,
  SVG, BMP, TIFF, HEIC and AVIF.
- **BR-5 [A-3] Input limits:** The file can be at most **25 MB**
  (26,214,400 bytes). The decoded image can have at most **50,000,000 pixels**
  (width × height).
- **BR-6 [A-4] Output limits:** Each output side must be an integer from
  **1 to 8,192 px**. The output can have at most **16,777,216 pixels**
  (width × height), which stays within common mobile browser canvas limits.
- **BR-7 [A-5] Size modes:**
  - **Pixels** is the default. Width and height are whole numbers.
  - **Percentage:** a whole number from **1 to 400**. Target width =
    round(original width × P ÷ 100), and target height is calculated the same
    way. Each side is at least 1 px. Percentage mode always keeps the aspect
    ratio.
  - Upscaling is allowed within BR-6.
- **BR-8 [A-6] Aspect-ratio lock:** On by default. When it is on, editing one
  dimension sets the other to round(edited value × other original dimension ÷
  edited original dimension), with a minimum of 1. If the lock is turned back
  on, the height is recalculated from the current width. When it is off, the
  two dimensions are independent.
- **BR-9 [A-7] Mode switching:**
  - **Pixels to percentage:** P = round(target width ÷ original width × 100),
    limited to 1–400. Both dimensions are then recalculated from P.
  - **Percentage to pixels:** The current target dimensions stay in the width
    and height fields, and the lock is on.
- **BR-10 [A-8] Output format:** PNG, JPEG or WebP. The default is the input
  format. WebP is offered only if the browser can encode it (EF-6), detected
  at run time rather than guessed from the browser name.
  - **WebP fallback exception (confirmed by the maintainer for issue #30):**
    Only when the input is WebP **and** the browser cannot encode WebP, the
    default output format is PNG instead. PNG is lossless and keeps any
    transparency. With this default, the tool shows the visible note "WebP
    output isn't supported in this browser, so PNG is selected."
  - In a browser that can encode WebP, a WebP input defaults to WebP and the
    note is not shown. PNG and JPEG inputs always default to their own format.
- **BR-11 [A-9] Quality:**
  - **JPEG and WebP:** a whole number from 1 to 100. The default is 85.
  - **PNG:** Lossless, so the quality control is unavailable and the tool says
    why.
- **BR-12 [A-10] Transparency:** When output is JPEG, transparent pixels
  become white. If the image has transparency and JPEG is selected, the tool
  tells the visitor about this.
- **BR-13 [A-11] Metadata and orientation:** The output looks the same way up
  as the original preview, following EXIF orientation as the browser shows it.
  Original metadata is not copied into the output. This includes EXIF, GPS and
  camera data.
- **BR-14 [A-11] File name:** `<base>-<W>x<H>.<ext>`.
  - `<base>` is the original file name without its extension. Characters that
    are not allowed in file names are replaced with `-`.
  - `<ext>` is `png`, `jpg` or `webp`.
  - Example: `holiday.jpeg` resized to 800 × 600 PNG becomes
    `holiday-800x600.png`.
- **BR-15 [A-11] Output is live:** After each valid change to the settings,
  the output is created again. Typing in a field waits for a short pause before
  this happens. Download saves exactly the output shown in the preview. It is
  disabled while the output is being created or while any input is invalid.
- **BR-16 [R3] Safe display:** File names and other user-supplied text are
  shown as plain text and never run as markup.
- **BR-17 [R3] Test data:** Verification uses synthetic images made for
  testing. No real personal photos are stored in the repository.

### Additional assumptions

- **A-12 Browser support:** The latest two stable versions of Chrome, Edge,
  Firefox and Safari, on desktop, plus Safari on iOS and Chrome on Android.
  Without JavaScript, the page shows a short message that the tool needs
  JavaScript.
- **A-13 Language:** The interface is in English only. Numbers use a period
  as the decimal separator, and file sizes are shown in KB or MB with one
  decimal place.
- **A-14 Resampling:** The browser's built-in smoothing is used at its
  highest quality setting. No custom resampling algorithm is needed.
- **A-15 Placement:** The tool is a single page at
  `use-case/image-resizer/index.html` with local CSS and JS files. It appears
  in the Pages catalog in the same way as other cases.

## 5. Open questions (all resolved for issue #30)

The maintainer accepted the Product Manager's recommended answers
(`scope.md` §5.1) for issue #30, as recorded in `brief.md`. Each answer keeps
the assumption already written in section 4, so no criterion changes.

1. **Q1 Limits:** Are 25 MB input, 50 MP decoded input, 8,192 px per output
   side and 16.7 MP output area acceptable (BR-5, BR-6)?
   **Resolved by the maintainer for #30:** Yes. Keep all four limits.
2. **Q2 Upscaling:** Should enlarging above 100 % be allowed? The assumption
   is yes, up to 400 % within the limits (BR-7).
   **Resolved by the maintainer for #30:** Yes. Allow it within BR-6, up to
   400 % in percentage mode.
3. **Q3 More input formats:** Should static GIF, AVIF or HEIC be accepted?
   Browser support for these varies, and they are excluded for now.
   **Resolved by the maintainer for #30:** No. Only PNG, JPEG and WebP
   (BR-4). Other formats are deferred to a new issue.
4. **Q4 Other ways to add images:** Should the tool accept images pasted from
   the clipboard (excluded for now), or offer preset sizes such as common
   social-media dimensions (excluded for now)?
   **Resolved by the maintainer for #30:** No paste and no presets. Deferred
   to a new issue.
5. **Q5 JPEG background:** Is white an acceptable fill for transparency, or
   should the visitor choose a colour (BR-12)?
   **Resolved by the maintainer for #30:** White, with the AC-29 notice. No
   colour choice.
6. **Q6 Metadata:** Is removing all metadata acceptable? It is better for
   privacy. Or is an option to keep it needed (BR-13)?
   **Resolved by the maintainer for #30:** Remove all metadata, with no option
   to keep it. A dropped colour profile may shift wide-gamut colours slightly;
   this is accepted.

## 6. Out of scope

- Resizing several images at once, ZIP downloads, or folder input.
- Cropping, rotating, flipping, filters, adjustments, watermarks or other
  editing.
- Target-file-size compression, such as "make it under 200 KB".
- Keeping animation, for example in animated GIF or WebP files. Animated
  inputs are not accepted, or only their first frame is used.
- Importing from a URL or cloud storage, uploading to a server, or sharing
  links.
- Saving settings or history between visits, undo/redo, and accounts.
- Pasting from the clipboard, preset sizes, and choosing the resampling
  algorithm (see Q4 and A-14).
- Input formats other than PNG, JPEG and WebP, a colour choice for the JPEG
  fill, and an option to keep metadata (see Q3, Q5 and Q6).
- Installing as an app, offline caching, or other service worker behavior.
- Translations other than English.

## 7. Acceptance criteria

All criteria apply to `use-case/image-resizer/` served by a static server
(see `use-case/README.md`). They use synthetic test images. "Announced" means
the message is in a live region that screen readers read out.

### Page, privacy and empty state

- **AC-1 [R2, R3]** When the page is served statically, it loads and works
  with no requests to any other origin. It needs no build step. It keeps
  working with the network disconnected after the first load.
- **AC-2 [R4, BR-1]** Load, resize and download an image while watching the
  browser's network activity. No request is made that contains image data, and
  no other request is made after the page loads.
- **AC-3 [BR-2]** After the flow in AC-2, cookies, localStorage,
  sessionStorage and IndexedDB have no image data or settings for the page.
  Reloading the page shows the empty state.
- **AC-4 [R1]** With no image loaded, the page shows:
  - a heading and a short description of the tool
  - a visible note that images stay on the device and are not uploaded
  - the accepted formats (PNG, JPEG, WebP) and the limits from BR-5
  - a labelled control for choosing an image

  The size, format and quality settings, the preview and Download are hidden
  or disabled. No error is shown.

### Loading an image

- **AC-5 [R1, BR-4]** Choose a valid PNG, JPEG or WebP file of 25 MB or less
  with the file picker. The page shows:
  - the original image
  - its file name, format and width × height in px
  - its file size

  It announces "Loaded `<name>`, `<W>` × `<H>` pixels".
- **AC-6 [R1]** Dropping a valid file on the drop zone gives the same result
  as AC-5. While a file is dragged over the drop zone, the zone is visibly
  highlighted by more than colour alone. Dropping a file elsewhere on the page
  does not leave the page or open the file in the browser.
- **AC-7 [BR-3, EF-7]** The file picker allows one file only. If several
  files are dropped, only the first is loaded. The tool shows and announces
  that it handles one image at a time.
- **AC-8 [AF-3]** Loading a second valid image replaces the first. The
  settings reset to the AC-9 defaults for the new image. The earlier preview
  and output are no longer shown.

### Default settings

- **AC-9 [BR-7, BR-8, BR-10, BR-11]** After an image loads, the defaults are:
  - pixel mode
  - width and height equal to the original
  - aspect-ratio lock on
  - output format equal to the input format, with one exception (updated for
    issue #30, maintainer-confirmed): in a browser that cannot encode WebP, a
    WebP input defaults to PNG, and the visible note "WebP output isn't
    supported in this browser, so PNG is selected." is shown
  - quality 85 when the default format is JPEG or WebP; with a PNG default
    the quality control is unavailable (AC-28)

  To check the exception:
  - In a browser that can encode WebP, a WebP input defaults to WebP and the
    note is not shown.
  - In a browser that cannot encode WebP, a WebP input defaults to PNG and the
    note is shown. A PNG input defaults to PNG and a JPEG input defaults to
    JPEG, and the note is not shown for either.

### Resizing by pixels

- **AC-10 [BR-8]** With the lock on and a 4000 × 3000 image, entering width
  1200 sets height to 900. Entering height 450 then sets width to 600.
- **AC-11 [BR-8]** With the lock on, a calculated dimension that would be
  under 1 is set to 1. Example: width 1 on a 4000 × 3000 image gives height 1.
- **AC-12 [BR-8, AF-2]** With the lock off, entering width 500 and height 500
  on a 4000 × 3000 image gives exactly 500 × 500 output. Turning the lock back
  on sets height to round(500 × 3000 ÷ 4000) = 375.

### Resizing by percentage

- **AC-13 [BR-7, AF-1]** In percentage mode, entering 25 for a 4000 × 3000
  image shows a target of 1000 × 750, and the output has those dimensions.
- **AC-14 [BR-7]** In percentage mode, 1 % of a 50 × 30 image gives an output
  of 1 × 1. Rounding never produces a dimension under 1.
- **AC-15 [BR-9]**
  - With a 1200 × 900 pixel target on a 4000 × 3000 image, switching to
    percentage shows 30 %.
  - Switching back to pixels shows 1200 × 900 with the lock on.

### Size validation

- **AC-16 [BR-6, EF-3]** In width or height, these values all show an error
  next to the field that states the allowed range (1–8,192 px):
  - empty
  - 0
  - a negative number
  - a decimal such as 12.5
  - non-numeric text
  - 8,193 or more

  The field is marked invalid for assistive technology, and Download is
  disabled.
- **AC-17 [BR-7, EF-3]** In percentage mode, these values all show an error
  that states the allowed range (1–400 %), and Download is disabled:
  - empty
  - 0
  - 401 or more
  - a decimal
  - non-numeric text
- **AC-18 [BR-6, EF-4]** A valid-looking target with more than 16,777,216
  pixels shows an error that states the maximum output size, and Download is
  disabled. An example is 5000 × 4000 with the lock off. Percentage values
  that produce a target like this get the same error.
- **AC-19 [EF-3]** Correcting an invalid value removes its error message and
  invalid marking, makes the output again, and enables Download.

### Input file validation

- **AC-20 [BR-4, EF-1]** Choosing or dropping a non-image file, such as
  `.txt` or `.pdf`, shows and announces this error: "This file isn't a
  supported image. Choose a PNG, JPEG or WebP file." No image is loaded, and an
  image that was already loaded stays as it was.
- **AC-21 [BR-4, EF-1]** Choosing a GIF, SVG, BMP, TIFF, HEIC or AVIF file
  gives the same unsupported-format error as AC-20.
- **AC-22 [BR-5, EF-1]** A supported image larger than 25 MB is rejected
  before it is decoded. The error states the 25 MB limit.
- **AC-23 [BR-5, EF-1]** A supported image of 25 MB or less with more than
  50,000,000 pixels is rejected, for example 10,000 × 6,000. The error states
  the pixel limit.
- **AC-24 [EF-2]** A file with a supported type that cannot be decoded, such
  as a truncated JPEG, shows and announces an error that the image could not be
  read. The page stays usable.

### Preview and output

- **AC-25 [R1, BR-15]** After a valid change, the preview shows the resized
  output, scaled to fit the preview area without changing its aspect ratio.
  The page shows the output's width × height in px and its file size next to
  the original's dimensions. It announces "Resized to `<W>` × `<H>` pixels".
- **AC-26 [BR-15]** While the output is being made, Download is disabled and
  a visible "Processing" state is shown. A 4000 × 3000 JPEG resized to
  1200 × 900 shows a finished preview within 2 seconds on a current mid-range
  laptop.

### Output format and quality

- **AC-27 [BR-10]** The output format control offers PNG, JPEG and WebP. The
  downloaded file's actual format matches the selection.
- **AC-28 [BR-11]**
  - For JPEG and WebP, a labelled quality control (1–100, default 85) is
    available.
  - Lowering the quality from 85 to 40 on a photographic test image makes the
    output file smaller.
  - For PNG, the quality control is unavailable, with a visible note that PNG
    is lossless.
  - A quality outside 1–100 or not a whole number shows an error and disables
    Download.
- **AC-29 [BR-12]** For a PNG with transparent areas and JPEG as the output
  format:
  - a visible notice says that transparency will be replaced with white
  - in the downloaded JPEG, the formerly transparent pixels are white
- **AC-30 [BR-10, EF-6]** In a browser that cannot encode WebP, the WebP
  option is unavailable and says "Not supported in this browser". In a browser
  that can encode WebP, a WebP download has the `image/webp` format.

### Download

- **AC-31 [R1, BR-14]** Selecting Download saves one file that:
  - decodes to exactly the output dimensions shown
  - is in the selected format
  - is named `<base>-<W>x<H>.<ext>`, for example `holiday-800x600.png`

  The tool announces "Download started".
- **AC-32 [BR-14, BR-16]** For a file named `<b>my photo</b>.png`, the page
  shows the name as literal text and the markup does not render. The download
  name contains only characters that are valid in file names.
- **AC-33 [BR-13]** The downloaded file has no EXIF or GPS metadata from the
  source. For a JPEG with an EXIF orientation tag, the output is the same way
  up as the original preview.
- **AC-34 [AF-5, BR-15]** After a download, the visitor can change settings
  and download again without reloading the image. The new file reflects the
  new settings.
- **AC-35 [EF-5]** If the output cannot be created, the tool shows and
  announces "Couldn't create the resized image. Try smaller dimensions." No
  download is offered, and the settings stay editable.

### Start over

- **AC-36 [AF-4]** A labelled "Start over" control clears the image,
  preview, output and errors. It returns the page to the AC-4 empty state,
  moves focus to the choose-image control, and announces "Cleared".

### Accessibility (WCAG 2.2 AA)

- **AC-37** The whole main flow and all alternate flows can be completed with
  a keyboard only, in a logical tab order with no keyboard trap. This
  includes choosing an image, editing settings, switching mode, toggling the
  lock, choosing format and quality, downloading and starting over. Drag and
  drop is never the only way to add an image.
- **AC-38** Every interactive control shows a visible focus indicator with a
  contrast of at least 3:1 against nearby colours.
- **AC-39** Every input has a visible label that is linked to it in the code.
  The accessible name includes the unit where one applies ("Width (px)",
  "Percentage (%)"). The lock is named "Keep aspect ratio" and exposes its
  on/off state.
- **AC-40** These status messages are announced through a polite live region
  without moving focus:
  - loaded
  - resized
  - download started
  - cleared
  - one image at a time

  Errors are announced right away. Field errors are linked to their field and
  mark it as invalid.
- **AC-41** The original and resized previews have text alternatives that
  give their role and dimensions, for example "Resized preview, 1200 × 900
  pixels".
- **AC-42** Text contrast is at least 4.5:1 (3:1 for large text). Controls
  and their states have contrast of at least 3:1. Errors, the drop-zone
  highlight and the lock state are not shown by colour alone.
- **AC-43** At 200 % browser zoom, and with text spacing increased as WCAG
  allows, no content or function is lost. With reduced motion requested,
  non-essential animation does not run.

### Responsive layout

- **AC-44** At a viewport 320 CSS px wide:
  - the page does not scroll horizontally
  - all controls are usable
  - the preview fits the width
  - touch targets are at least 24 × 24 CSS px
- **AC-45** At a 1280 × 800 viewport, the settings and the resized preview
  are both visible without scrolling once an image is loaded.
- **AC-46** Rotating a phone or tablet between portrait and landscape, or
  resizing the window, keeps the current image, settings and output. The
  preview refits without distortion.

## 8. Existing behavior to preserve

This is a new case, so no use-case behavior needs to stay unchanged. Other
cases in `use-case/` and the Pages catalog must not be changed, apart from the
catalog picking up the new case automatically.
