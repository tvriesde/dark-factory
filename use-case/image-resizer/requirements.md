# Image resizer requirements

- **Source:** [Issue #30](https://github.com/tvriesde/dark-factory/issues/30)
- **Status:** `ready` for draft design and scope review, not for implementation.
- **Existing behavior:** This is a new case. There is no existing image-resizer implementation or acceptance criteria to preserve. Other use cases are unchanged.

## Request, assumptions, and unknowns

- **Requested:** Provide an online HTML tool for resizing pictures. As recorded in the brief, the page must be static and self-contained, with no backend, uploads, or runtime network dependencies.
- **Safe assumptions for the first version:** A visitor works with one local PNG or JPEG at a time. They enter exact width and height in pixels, preview the result, and download a PNG. Each dimension accepts a whole number from 1 through 4096 inclusive. Upscaling and downscaling are allowed. The image fills the requested dimensions without cropping or padding; changing the aspect ratio can stretch it.
- **Material functional unknowns:** None block draft design or scope review. The issue does not specify formats, limits, or aspect-ratio behavior; the choices above are assumptions, not maintainer decisions.
- **Delivery gates (separate from functional readiness):** Pause for explicit maintainer approval of the checkpointed scope and draft design. Confirm the Figma destination in Copilot chat before any Figma write. A verified Figma node is required before implementation.

## Actor, prerequisites, and outcome

- **Actor:** A visitor who wants a local copy of a picture at a specific pixel size.
- **Prerequisites:** The static page is loaded in a browser with JavaScript enabled, and the visitor has a supported local image. No account or network connection is needed after the page and its assets have loaded.
- **Outcome:** The visitor downloads a PNG at the requested dimensions. The original file is not modified, and neither the image nor the entered dimensions leave the browser.

## Flows and rules

1. The visitor selects a local PNG or JPEG. The page shows its decoded width and height and pre-fills the target fields with those values.
2. The visitor enters the desired width and height and selects **Resize**. For valid inputs, the page shows the resized preview and makes the PNG available to download.
3. The visitor downloads the PNG, changes the dimensions and resizes again, or selects another image.
4. With no valid image, there is nothing to resize. Unsupported and unreadable files show an error and leave no active source. Invalid dimensions show which field needs correction; the valid source remains selected. If output generation fails, the visitor can retry without reselecting the image.
5. Canceling the file picker leaves the current state intact. Selecting a replacement file or editing a target dimension clears the previous result so it cannot be downloaded as if it were current.

## Acceptance criteria

1. **AC-01 — Local-only:** After the page and its local assets load, disconnect the network. Selecting a local image, resizing, previewing, and downloading still work. Browser network inspection shows no requests triggered by those actions. The original file remains unchanged.
2. **AC-02 — Empty and cancel:** On first load, there is no source or result and neither resize nor download is available. Canceling the picker without choosing a file leaves the page unchanged, both on first load and after a successful resize.
3. **AC-03 — Supported input:** Open a valid PNG and then a valid JPEG. For each, the displayed source dimensions and pre-filled target fields match the dimensions decoded by the browser.
4. **AC-04 — Resize and download:** Resize a 300 × 200 image to 150 × 100 and, in a separate run, to 600 × 300. After each resize, a preview and download are available. Each downloaded file opens as a PNG with exactly the requested pixel dimensions. In the second run, the image is stretched to fill the output without cropping or padding.
5. **AC-05 — Dimension validation:** With a valid source, try blank, nonnumeric, fractional, zero, negative, and greater-than-4096 values in each target field. The page identifies the invalid field and states the allowed range; it produces no downloadable result. With the other field valid, both 1 and 4096 are accepted in either field. Correcting invalid values allows resizing without reselecting the source.
6. **AC-06 — File errors:** Select an unsupported file (including one renamed with a `.png` extension) or a corrupt PNG/JPEG. The page shows a readable file error, with no active source, preview, or download. Selecting a valid supported file afterward restores the resize workflow.
7. **AC-07 — Current result only:** After a successful resize, edit either target field or select a replacement file. The previous preview and download are removed, even if the new entry is invalid or the replacement cannot be read. A new download becomes available only after a successful resize of the current source and dimensions.
8. **AC-08 — Output failure:** If the browser cannot generate the preview or downloadable PNG, the page shows an error and offers no download. The current source and target dimensions remain available for retry.

## Out of scope

Batch processing, remote image URLs, uploads, accounts, and saved history; formats beyond PNG and JPEG input and PNG output; aspect-ratio locking, cropping, rotation, and image enhancement; metadata preservation and compression controls.
