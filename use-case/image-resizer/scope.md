# Scope: Image resizer

- **Source issue:** [#30](https://github.com/tvriesde/dark-factory/issues/30)
- **Use-case path:** `use-case/image-resizer/`
- **Author:** Product Manager, for issue #30
- **Inputs reviewed:** `brief.md` (intake, gates), `requirements.md` (AC-1 to
  AC-46, Q1 to Q6, status `ready`), `design.md` (status `design: draft`, no
  Figma node).
- **Scope decision (issue #30):** **`blocked`**, pending maintainer approval.
  The PM recommends **proceed** with the scope below once it is approved. See
  §8.
- **Gates still open (from `brief.md`):**
  1. The maintainer approves scope and design. **Not yet given.** Nothing in
     this file counts as approval.
  2. A verified Figma node is recorded in `design.md`. **None exists yet.**
     Implementation must not start until both gates are met.

## 1. User outcome

A visitor opens one static page, picks one PNG, JPEG or WebP picture from
their device, sets a new size (and optionally a format and quality), sees the
result, and downloads a resized copy with a clear file name. The original is
unchanged and no image data leaves the device.

## 2. Smallest valuable scope

One image at a time, loaded with the file picker or by dropping it. Resize in
pixels with an aspect-ratio lock that can be turned off. Choose PNG, JPEG or
WebP output and a quality for lossy formats. A live preview with original and
resized details. Download with a predictable name. Clear errors for bad files,
bad input and failed encoding. Start over. Works by keyboard, meets WCAG 2.2
AA, and works from 320 px wide up. Everything runs in the browser with no
network requests, storage, or build step.

Percentage mode is valuable but not needed for the outcome, because pixel mode
with the lock already covers proportional resizing. It is a **Should** (§3.2).

## 3. Criteria

### 3.1 Must-have (delivery is held if any is unmet)

| Area | Criteria |
| --- | --- |
| Static page, privacy, no storage, empty state | AC-1, AC-2, AC-3, AC-4 |
| Loading (picker, drop, one file, replace) | AC-5, AC-6, AC-7, AC-8 |
| Defaults | AC-9 (with the WebP exception in §5.5, if approved) |
| Pixel resizing and lock | AC-10, AC-11, AC-12 |
| Size validation | AC-16, AC-18, AC-19 |
| Input file validation | AC-20, AC-21, AC-22, AC-23, AC-24 |
| Preview and processing | AC-25, AC-26 |
| Format, quality, transparency, WebP support | AC-27, AC-28, AC-29, AC-30 |
| Download, safe names, metadata, repeat, failure | AC-31, AC-32, AC-33, AC-34, AC-35 |
| Start over | AC-36 |
| Accessibility | AC-37, AC-38, AC-39, AC-40, AC-41, AC-42, AC-43 |
| Responsive | AC-44, AC-46 |

**Must-have IDs:** AC-1 to AC-12, AC-16, AC-18 to AC-44, AC-46 (41
criteria).

Notes:

- AC-26 includes the 2-second budget. The Tester records the machine used. A
  clear miss on a mid-range laptop is a hold.
- Where AC-9, AC-37 and AC-39 mention percentage mode or its controls, those
  clauses apply only if percentage mode ships (§3.2).

### 3.2 Should (planned for this issue; a missing item does not hold delivery)

| Criteria | Item | Rule |
| --- | --- | --- |
| AC-13, AC-14, AC-15, AC-17 | Percentage mode (AF-1, BR-7 percentage, BR-9) | **All or nothing.** If it ships, all four criteria and the percentage clauses of AC-9, AC-37 and AC-39 become must-haves. A partly working percentage mode is a hold. If it is left out, the "Resize by" control is not shown. |
| AC-45 | Settings and preview both visible without scrolling at 1280 × 800 | Desirable desktop polish. A miss is logged as a follow-up, not a hold. |

### 3.3 Could (not in issue #30; a new issue is needed)

- Pasting an image from the clipboard (Q4).
- Preset sizes, such as social-media dimensions (Q4).
- A chosen fill colour for JPEG transparency (Q5).
- An option to keep metadata (Q6).
- More input formats: static GIF, AVIF, HEIC (Q3).

## 4. Exclusions (out of scope for issue #30)

Everything in `requirements.md` §6 stays out:

- several images at once, ZIP downloads, folder input
- crop, rotate, flip, filters, adjustments, watermarks or other editing
- target-file-size compression
- keeping animation (animated inputs are not supported)
- URL, cloud or server import, upload or sharing
- saved settings or history, undo/redo, accounts
- clipboard paste, presets, choosing the resampling algorithm
- install as app, offline caching, service workers
- languages other than English

Also out: the §3.3 Could items, and any change to other cases in `use-case/`
or to the Pages catalog beyond picking up the new case automatically.

## 5. Recommended answers (for maintainer confirmation)

These keep the BA assumptions unless stated. None of them widens scope.

### 5.1 BA open questions

| Q | Recommendation | Reason |
| --- | --- | --- |
| Q1 Limits | **Keep** 25 MB input, 50 MP decoded input, 1 to 8,192 px per side, 16,777,216 px output area. | The output cap stays within common mobile canvas limits. Large inputs that still run out of memory are covered by AC-24 and AC-35. |
| Q2 Upscaling | **Allow** it within BR-6, and up to 400 % in percentage mode. | It costs nothing extra and some users need it. The output caps prevent runaway sizes. |
| Q3 More input formats | **No** for #30. Defer to a new issue. | Browser decode support varies, and PNG, JPEG and WebP cover most use. |
| Q4 Paste and presets | **No** for #30. Defer to a new issue. | They make the tool easier to use but are not needed for the outcome, and they add design and test work. |
| Q5 JPEG fill | **White**, with the AC-29 notice. No colour picker. | It is predictable and matches common tools. |
| Q6 Metadata | **Remove all** metadata. No keep option. | It is better for privacy (for example GPS). Tradeoff: an embedded colour profile may also be dropped, so wide-gamut photos can shift slightly in colour. This is accepted for v1. |

### 5.2 Settings hidden until an image loads

**Agree.** AC-4 allows hidden or disabled. Hiding gives the empty state one
clear task and avoids a page full of disabled controls.

### 5.3 Settings before the preview on mobile (one DOM order)

**Agree.** One DOM order keeps focus order and reading order the same at
every size (AC-37). Tradeoff: on a phone the visitor scrolls past the settings
to see the preview and Download. This is accepted. Do not add a sticky bar,
because it could cover the focused element.

### 5.4 No confirmation on Start over

**Agree.** The original file is still on the device, and any output can be
made again in a few seconds. A dialog would add friction and focus-management
risk for little benefit.

### 5.5 Small outputs previewed at actual size

**Agree.** Enlarging a small output would misrepresent it. The PM reads
AC-25's "scaled to fit" as "never larger than the preview area, and never
enlarged". The Tester should check AC-25 with this reading, and the "Shown at
actual size" caption must appear.

### 5.6 WebP input defaults to PNG where WebP cannot be encoded

**Agree, as a narrow exception to AC-9**, only in browsers that cannot encode
WebP. PNG is lossless and keeps any transparency in the WebP source, so it is
safer than JPEG. The tool shows the note "WebP output isn't supported in this
browser, so PNG is selected."

- **Material decision needed:** The maintainer confirms this exception.
- **If confirmed:** The Business Analyst updates the wording of AC-9 (and
  AC-30 if needed) for issue #30 before implementation, so verification checks
  the agreed behaviour. The PM does not edit `requirements.md`.
- **If rejected:** UX must define another behaviour that keeps AC-9 as
  written. One option is to keep WebP selected but disabled and show the
  AC-30 message with Download disabled. That option blocks the core flow, so
  the PM does not recommend it.

## 6. Tradeoffs

1. **Percentage mode is a Should.** It carries the most rounding and
   mode-switching rules (BR-7, BR-9) and the most test cases. Pixel mode with
   the lock already delivers the outcome. It stays in the design and the plan,
   so it can ship in #30, but its absence does not block the core outcome.
2. **Drag and drop stays a Must.** It is low cost and expected. The
   window-level drop guard in AC-6 also stops an accidental drop from leaving
   the page and losing work.
3. **Format and quality stay Musts.** Re-encoding is needed anyway. Format
   choice and quality are the main ways to reduce file size, and AC-29 and
   AC-30 are correctness guards for those choices.
4. **AC-45 is a Should.** It is a desktop layout target. Accessibility and
   320 px reflow (AC-43, AC-44) stay Musts.
5. **Metadata is always removed (Q6).** Privacy wins over keeping colour
   profiles and camera data.
6. **Limits are fixed and conservative (Q1).** Some very large photos are
   refused, which is better than crashing mobile browsers.

## 7. Risks to watch (for Architect and Tester)

- **AC-2, no request after load:** Browsers can request a default favicon on
  their own. The page should declare its own local or inline icon so no
  unexpected request appears.
- **AC-23, pixel limit:** Some ways of reading dimensions need a full decode
  first. Memory use on mobile at around 50 MP must not crash the tab. AC-24 and
  AC-35 must cover any failure.
- **AC-30, WebP encode detection:** It must be detected at run time, not
  guessed from the browser name. Test in at least one browser without WebP
  encoding, or record it as an unrun check with the reason.
- **AC-33, orientation:** EXIF orientation handling differs between decode
  methods. Test with a synthetic rotated JPEG.
- **Test data (BR-17):** Use synthetic images only.

## 8. Scope decision

- **Issue:** #30
- **Decision:** **`blocked`** (pending maintainer approval)
- **PM recommendation:** **Proceed** with the must-have set in §3.1, the
  Should items in §3.2 and the exclusions in §4, using the answers in §5.
- **Why blocked:** Gate 1 needs maintainer approval of scope and design, and
  none has been recorded in `brief.md`. Gate 2 needs a verified Figma node, and
  `design.md` is a draft with no Figma node. The scope content itself has no
  open blocker.
- **Decisions needed from the maintainer (Triage asks in Copilot chat):**
  1. Approve this scope: the must-have list, percentage mode and AC-45 as
     Should, and the exclusions.
  2. Confirm or change the answers to Q1 to Q6 (§5.1).
  3. Approve the UX decisions in §5.2 to §5.5, and the WebP-to-PNG exception
     to AC-9 (§5.6).
  4. Name the Figma destination (team and project, or an existing file) so UX
     can create and verify the node (`design.md` §11, §12).
- **After approval:** Triage records the decisions in `brief.md`. The BA
  updates AC-9 if §5.6 is approved. UX creates the Figma frames, verifies the
  node, records it in `design.md`, and gets the maintainer's review. Only then
  can the Architect and Developer start. If the maintainer changes the scope,
  this file is revised for issue #30 before implementation.

## 9. Delivery verdict

**Not yet assessed.** There is no implementation or `verification.md` for
issue #30 yet. This section will record `ship` or `hold` for issue #30 after
the PM compares this scope with the changed files, `verification.md`, the
design status and the remaining risks.
