# Image resizer — design checkpoint

- **Source:** [tvriesde/dark-factory #30](https://github.com/tvriesde/dark-factory/issues/30)
- **Design:** `draft` — text wireframes for maintainer review; not approved or ready for implementation.
- **Coverage:** [requirements.md](requirements.md) AC-01 through AC-08. Coverage below is design intent, not verification.
- **Current interface:** New case; there is no existing image resizer to update.
- **Figma required:** Yes. **Verified Figma is pending**; no Figma design or verified node link is claimed. Proposed destination: one editable Design file, **Image resizer – use case**, in a maintainer-approved project or drafts if no project is named, unless the maintainer identifies an existing Design file. No destination is known or approved yet.
- **Review gate:** Triage pauses at the checkpoint for explicit maintainer approval of scope and this draft, and confirms the Figma destination in Copilot chat. Only after that approval and destination confirmation may the design be finalized in Figma and its node verified. Implementation waits for the verified node. No Figma changes at this checkpoint.

## Annotated wireframes

Synthetic example: a 300 × 200 source resized to 150 × 100. Brackets indicate controls; the preview frame is not interactive. The same content and reading order apply at both widths.

### Desktop — two columns when both panels fit

```text
Image resizer                                                    [1]
Resize a picture to an exact width and height.
Your image stays in this browser. The original file is not changed.

Source and size                       Result                     [5]
Image file                            Resized image preview
[Choose file] sample.png              ┌─────────────────────┐
Choose a PNG or JPEG image.     [2]   │                     │
Original size: 300 × 200 px           └─────────────────────┘
                                      Output size: 150 × 100 px
Target size
Width (px)      Height (px)           [Download PNG]
[150      ]     [100       ]    [3]   PNG ready to download.
Enter whole numbers from 1 to 4096.
Changing the proportions may stretch
the image. It won’t be cropped or padded.
[Resize]                        [4]
```

### Narrow — one column, no horizontal scrolling

```text
Image resizer                         [1]
Resize a picture to an exact
width and height.
Your image stays in this browser.
The original file is not changed.

Source and size
Image file
[Choose file] sample.png              [2]
Choose a PNG or JPEG image.
Original size: 300 × 200 px

Target size
Width (px)
[150                              ]  [3]
Height (px)
[100                              ]
Enter whole numbers from 1 to 4096.
Changing the proportions may stretch
the image. It won’t be cropped or padded.
[Resize                           ]  [4]

Result                               [5]
Resized image preview
┌──────────────────────────────────┐
│                                  │
└──────────────────────────────────┘
Output size: 150 × 100 px
[Download PNG                     ]
PNG ready to download.
```

1. Use a single main region with one page heading and section headings. The privacy copy is a functional promise: file selection, dimensions, preview and download remain local, including offline after the page loads. No upload or account controls.
2. Use a labeled native single-file picker; “Choose file” represents browser-provided wording. List PNG and JPEG in visible help even when the picker filters formats. Keep help and file errors directly below the picker. Allow long filenames to fit or wrap without widening the page.
3. Group Width and Height under “Target size,” with persistent labels and a shared range hint. Use editable text fields with a numeric keyboard hint on touch devices; validate pasted and typed values the same way. On desktop keep field-specific errors immediately under the affected field; stack each field with its error on narrow screens.
4. Put **Resize** after the fields and their guidance. On narrow screens give the action and inputs the available width. Let help and errors wrap. Use a clearly visible focus indicator, readable text and control contrast, and comfortably sized touch targets; never use color alone for status or errors.
5. After success, show the image with alt text “Resized image preview,” a visible exact pixel size and **Download PNG**. Fit the preview within the panel without changing the PNG’s pixel dimensions or distorting the on-screen preview further. The output itself fills the requested dimensions: a 600 × 300 result from a 300 × 200 source is stretched, not cropped or padded. Move the whole Result section below the form when two columns no longer fit, including at increased zoom.

## States and copy

| State or action | Source and size | Result |
| --- | --- | --- |
| First load (AC-02) | “No image selected.” Target fields and **Resize** are disabled. Picker is available. | “Choose an image and resize it to see a preview here.” No preview or download control. |
| Cancel picker (AC-02) | Keep the current source, values and messages, including on first load. | Keep the current result unchanged; a previously valid download still works. |
| Valid PNG or JPEG selected (AC-03, AC-07) | Show “Original size: {width} × {height} px” using decoded dimensions and prefill both fields with those exact values. Enable the fields and **Resize**. If an original dimension exceeds 4096, keep the decoded value visible and flag that field for correction. | Clear any prior result as soon as a replacement is chosen, before decoding. While decoding, show “Reading image…” by the picker and keep resizing unavailable. Once ready, show “Set the width and height, then select Resize.” |
| Either field edited (AC-07) | Keep the source and both current entries. Clear any output failure message; refresh any active field error as it is corrected. | Immediately remove the previous preview and download, even for an invalid edit. Show “Select Resize to preview the current size.” Returning to the previous numbers does not restore the old result. |
| Invalid size submitted (AC-05) | Keep the source and entries. Use “Enter a whole number from 1 to 4096 for width.” or “Enter a whole number from 1 to 4096 for height.” as appropriate. Blank, nonnumeric, fractional, zero, negative and over-limit values are invalid; 1 and 4096 are valid in either field. | No preview or download. “Correct the fields with errors, then select Resize.” |
| Unsupported or unreadable file (AC-06, AC-07) | “Choose a PNG or JPEG image. This file is not supported.” or “This image couldn’t be opened. Choose another PNG or JPEG.” A filename extension alone does not establish support. Clear active source and targets, disable fields and **Resize**, and leave the picker available. | Reset to the first-load result prompt. No preview or download. A valid selection restores the normal flow. |
| Resize and success (AC-04, AC-07) | Keep the source and entered values. Show “Resizing image…” while generating the output; prevent duplicate submissions while that request is active. | Show preview and enable **Download PNG** only once both the current preview and PNG are ready. “PNG ready to download.” Download uses the browser’s normal save behavior; don’t claim the file was saved. If the source or fields change during processing, ignore that obsolete result. |
| Output failure (AC-08) | Keep the selected source and entered values. Leave **Resize** available to retry the same values. | “Couldn’t create the resized PNG. Select Resize to try again.” No preview or download, even if only one part of generation failed. |

### State overlays — same positions on desktop and narrow

```text
First load / canceled first pick      Invalid width after submit
Source and size                       Source and size
[Choose file] No image selected.      Original size: 300 × 200 px
Width (px)  [ ] disabled              Width (px) [0] ← focus
Height (px) [ ] disabled              Enter a whole number from 1 to
[Resize] disabled                     4096 for width. ← inline error
Result                                Height (px) [100]
Choose an image and resize it         [Resize]
to see a preview here.                Result
                                      Correct the fields with errors,
                                      then select Resize.

Bad replacement                       Output failure
Source and size                       Source and size
[Choose file] ← focus stays here       Original size: 300 × 200 px
This image couldn’t be opened.        Width (px) [150]  Height (px) [100]
Choose another PNG or JPEG.           [Resize] ← retry with same values
[Targets and Resize disabled]         Result
Result                                Couldn’t create the resized PNG.
[First-load prompt]                   Select Resize to try again.
```

In all four overlays, the Result section has no preview or download. On desktop it stays in the right column; on narrow screens it follows the source and size controls. Editing either field after success replaces the result with the current-size prompt; canceling a picker after success leaves the success wireframe intact.

## Focus and keyboard

- Tab order follows the page: file picker → Width → Height → **Resize** → **Download PNG**, skipping disabled or absent controls. Shift+Tab reverses it. No focus stops on headings, status text or preview; no keyboard trap. The native picker handles opening and cancellation; return focus to the picker without resetting the form. Opening the picker alone never clears a result.
- Enter in either size field submits the same action as **Resize**. The button supports Enter and Space; the download link supports Enter. Use native controls and accessible names that match the visible labels.
- After an invalid submission, focus the first invalid field (Width before Height), mark invalid fields programmatically and associate each with its inline error and range hint. When a value is corrected, remove its invalid state. Avoid announcing errors on every keystroke.
- Keep focus on the initiating control for file selection, resize success and output failure; do not jump to the preview. Keep the focused Resize button in place while processing. Announce decoded dimensions, progress, result clearing (once when a result is removed) and readiness in a polite status region. Announce actionable file and output errors once and keep them visible; associate file errors with the picker. Keep routine status announcements separate from field errors read on focus.
- If an asynchronous update removes a focused **Download PNG** control, return focus to the usable **Resize** control, or to the picker if there is no valid source. Do not move focus when it is already on an unaffected control.

## Maintainer checkpoint

| Criterion | What to review in this draft |
| --- | --- |
| AC-01 | Local-only promise and workflow, including offline use and leaving the original untouched. Verify network behavior later on the implementation. |
| AC-02 | First-load disabled actions and no-result prompt; cancel is a no-op both before selection and after success. |
| AC-03 | PNG and JPEG picker help; decoded dimensions drive source copy and both target defaults. |
| AC-04 | Preview, exact output size and PNG download; review 300 × 200 → 150 × 100 and 300 × 200 → 600 × 300, including stretch behavior. |
| AC-05 | Field-specific copy and focus; invalid inputs cannot publish a result; confirm the inclusive 1–4096 range for both fields. |
| AC-06 | Unsupported, renamed and corrupt file cases; clear source and result, then recover with a valid file. |
| AC-07 | Immediate invalidation on either edit or confirmed replacement; no stale results, even if an old resize completes later. |
| AC-08 | Generation failure shows the retry instruction and preserves the source and targets without a download. |

Ask the maintainer to review the two layouts, keyboard flow and recovery states, and confirm the proposed PNG/JPEG input, PNG output, dimension limits and stretch behavior as part of the scope and draft review. Record approval and the approved Figma destination in the brief before proceeding; if changes are requested, revise the checkpoint for review.
