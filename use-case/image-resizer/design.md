# Design: Image resizer

- **Source issue:** [#30](https://github.com/tvriesde/dark-factory/issues/30)
- **Use-case path:** `use-case/image-resizer/`
- **Author:** UX Designer, for issue #30
- **Design status (issue #30):** **`design: approved (Figma gate waived by
  maintainer for #30)`**. Updated 2026-12-03.
  - **Content approved:** The maintainer approved the scope, the answers to
    Q1 to Q6 and every layout choice in this file in Copilot chat (recorded in
    `brief.md`, "Maintainer decisions", commit `9ce64c0`). All open design
    points are now resolved (§12). The wireframes, states, copy and
    interactions below are final for issue #30.
  - **Gate 2 waived:** The maintainer waived Gate 2 (verified Figma design
    before implementation) for this run (`brief.md`, "Maintainer decisions",
    item 5). The approved annotated wireframes in this file are the **design
    of record** for issue #30. Architecture and Developer may start from
    this file.
  - **Figma state:** The UX session on 2026-12-03 had **no Figma tools
    connected**, so **nothing has been written to Figma.** No Figma file URL
    or node ID exists for this case. None is recorded here, and none should
    be assumed.
  - **Follow-up (not blocking):** The maintainer will add a Figma design
    later. When that happens, run UX in a session with the Figma tools
    connected (or take a maintainer handoff with design evidence checked in
    a connected session, not just a URL) and follow §11. Until then, this
    file wins over any Figma content.
- **Implementation review (issue #30):** **Accepted.** UX reviewed the
  built `index.html`, `styles.css` and `app.js` against this file on
  2026-12-03. All six reported deviations are accepted, and no changes are
  required (§13). Where §13 differs from the wireframes in §4, §13 wins.
- **Figma required:** **No, for this run.** Gate 2 is waived by the
  maintainer for issue #30 (`brief.md` item 5). A Figma file remains a later
  follow-up and does not block delivery.
- **Approved Figma destination (issue #30, maintainer in chat):** Create a
  **new Design file in the maintainer's Figma drafts**, with no team or
  project, named **"Image resizer – use case"**. Inside it, use one page and
  section named **"Image resizer · issue #30"** (frames listed in §11). Write
  approval covers this destination only.
- **Figma file URL / node IDs:** **None; waived.** The file has not been
  created (see "Figma state" above).
- **Criteria covered:** AC-1 to AC-46 from `requirements.md`, including the
  updated AC-9 and BR-10 WebP-to-PNG exception (S13). Percentage mode (AC-13
  to AC-15, AC-17) is a Should in `scope.md`. If it is not shipped, the
  "Resize by" control is not shown at all (§5). Some criteria are mostly about
  implementation: AC-1 to AC-3 (no network or storage), AC-26 (speed) and
  AC-31 to AC-33 (file contents). For these, the design specifies only the
  visible UI, copy and constraints that support them. See the traceability
  table in §10.

## 1. Design principles

1. **One clear task per screen state.** In the empty state, the only task is
   choosing an image. Once an image is loaded, the screen shows the settings
   and the result together.
2. **Privacy is visible.** "Your image stays on this device" appears in every
   state, not only on the first screen.
3. **Never lose work.** A rejected file, an invalid field or an encoding failure
   never clears an image that is already loaded or its last valid preview.
4. **One DOM order for every breakpoint.** Layout changes use only reflow and
   never reorder elements with CSS. This keeps focus order and reading order
   the same on phone, tablet and desktop.
5. **Nothing loaded from elsewhere.** The page uses the system font stack and
   inline SVG icons. It has no web fonts, icon CDNs, analytics or remote images
   (AC-1, AC-2).

## 2. Information architecture

```text
<header>
  h1 "Image resizer"
  Lead text (empty state only)
  Privacy note  ← always visible
<main>
  [A] Image source   (one element; changes appearance between states)
      Empty:  large drop zone + "Choose image" + accepted formats/limits
      Loaded: file bar = original thumbnail + name/format/size/dimensions
              + "Choose another image" (same button element, relabelled)
      Carries file-level messages: file errors, "one image at a time"
  [B] Resize settings   (hidden until an image is loaded)
      h2 "Resize"
      Size  (fieldset)    Resize by: Pixels | Percentage
                          Pixels:     Width (px) · Keep aspect ratio · Height (px)
                          Percentage: Percentage (%) + calculated target text
                          Size-level error (output too large)
      Output (fieldset)   Output format: PNG | JPEG | WebP
                          Quality (1–100): slider + number field, or PNG note
                          Transparency notice (when applicable)
  [C] Preview and download   (hidden until an image is loaded)
      h2 "Preview"
      Resized preview (checkerboard backdrop) + scale caption
      Comparison: Original vs Resized (dimensions · format · file size)
      Encoding error (when applicable)
      [Download] + file name to be saved · [Start over]
<footer>
  Short "how it works" line + limits recap
Live regions (visually hidden): status (polite), alert (assertive)
<noscript> message
```

The page has one `h1` and two `h2`s, "Resize" and "Preview". "Size" and
"Output" are `fieldset` legends. The landmarks are `header`, `main` and
`footer`.

## 3. Visual tokens (approved for issue #30)

| Token | Value | Use | Contrast (checked) |
| --- | --- | --- | --- |
| Ink | `#1A1F2B` | Body text, headings, focus ring | ≈ 16:1 on white, ≈ 15:1 on page background |
| Muted | `#4A5263` | Secondary text, input and drop-zone borders | ≈ 7.8:1 on white, ≈ 7.3:1 on page background |
| Page background | `#F5F7FA` | Page | — |
| Surface | `#FFFFFF` | Cards, inputs, preview frame | — |
| Primary | `#1F5FBF` | Primary button fill, selected segment, drag-over border | White text on it ≈ 6:1 |
| Primary tint | `#EAF1FB` | Drag-over background, selected segment background | Ink text on it > 13:1 |
| Error | `#B3261E` | Error text, icon and 2px invalid border | ≈ 6.5:1 on white |
| Success | `#1E6B3A` | "Ready" badge text and icon | ≈ 6.5:1 on white |
| Notice background / border | `#FFF4D6` / `#8A5A00` | Info and transparency notices (ink text) | Border ≈ 5.4:1 on the notice background |
| Disabled | Text `#4A5263` on `#E4E7EC`, dashed border | Disabled buttons and fields | ≈ 6.3:1 (still readable) |

- **Type:** System UI stack. Body text is 16px with 1.5 line height. h1 is
  28px/600 on desktop and 24px on mobile. h2 is 20px/600. Captions are 14px and
  never smaller.
- **Spacing:** An 8px grid. Cards have 16px padding on mobile and 24px from
  tablet up. Cards have a 12px radius.
- **Focus ring:** A 3px solid ink (`#1A1F2B`) outline with a 2px offset on
  every interactive element. It meets 3:1 against white, the page background
  and primary fills (AC-38). It uses `:focus-visible`. Under forced colours it
  falls back to the `Highlight` system colour.
- **Touch targets:** The design target is 44 × 44 CSS px for buttons,
  segments, radios and the checkbox row. The hard floor is 24 × 24 (AC-44).
- **Checkerboard:** The preview backdrop is a decorative 8px checkerboard
  (`#FFFFFF` / `#E4E7EC`), drawn with CSS only, so transparency is visible.

## 4. Responsive layouts and annotated wireframes

All example data is synthetic: `sample-landscape.jpg`, 4000 × 3000 px,
2.4 MB, and a placeholder gradient image.

| Breakpoint | Width | Layout |
| --- | --- | --- |
| Mobile | ≤ 600px | One column, 16px side padding, full-width controls, 320px safe |
| Tablet | 601–1023px | One column, max-width 760px. The Size and Output fieldsets sit side by side in the settings card. The preview spans the full width below. |
| Desktop | ≥ 1024px | Max-width 1200px. A full-width file bar sits above a 2-column grid: settings 380px and preview `1fr`. |

The empty state uses one centred column, max-width 720px, at every
breakpoint.

### 4.1 Desktop, empty state (1280 × 800)

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│  Image resizer                                                       (h1)    │
│  Make a smaller or larger copy of a picture. Pick the size, format and       │
│  quality, then download it.                                    (lead, muted) │
│  [lock icon] Your image stays on this device. Nothing is uploaded.           │
│                                                                              │
│      ┌ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┐       │
│      │                        [image icon]                         │       │
│      │                   Drag an image here, or                    │       │
│      │                     ┌──────────────────┐                    │       │
│      │                     │   Choose image   │ ← primary button;   │       │
│      │                     └──────────────────┘   1st tab stop      │       │
│      │         PNG, JPEG or WebP · up to 25 MB · up to 50 MP       │       │
│      └ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┘       │
│       ↑ drop zone: 2px dashed Muted border, min-height 240px, surface fill   │
│         (file-level errors and notices appear inside, under the limits)     │
│                                                                              │
│  Resizing happens in your browser. One image at a time.       (footer)      │
└──────────────────────────────────────────────────────────────────────────────┘
  Settings, preview, Download and Start over are not rendered (hidden), and no
  error is shown (AC-4).
```

### 4.2 Desktop, image loaded and output ready (1280 × 800, no scrolling, AC-45)

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ Image resizer   [lock] Your image stays on this device. Nothing is uploaded. │ ← compact header
├──────────────────────────────────────────────────────────────────────────────┤   ~64px
│ ┌──────┐ sample-landscape.jpg                     ┌────────────────────────┐ │ ← [A] file bar
│ │thumb │ Original · JPEG · 4000 × 3000 px · 2.4 MB│  Choose another image  │ │   ~96px; also a
│ │ 72px │                                          └────────────────────────┘ │   drop target
│ └──────┘ ← original image, object-fit contain, alt "Original image, 4000 ×  │
│            3000 pixels"                                                      │
├──────────────────────────────┬───────────────────────────────────────────────┤
│ Resize                 (h2)  │ Preview                                 (h2)  │
│ ┌ Size ────────────────────┐ │ ┌───────────────────────────────────────────┐ │
│ │ Resize by                │ │ │░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░│ │
│ │ [▣ Pixels ][ Percentage ]│ │ │░░░░┌─────────────────────────────────┐░░░░│ │
│ │                          │ │ │░░░░│                                 │░░░░│ │
│ │ Width (px)   Height (px) │ │ │░░░░│   resized image (contain,       │░░░░│ │
│ │ [ 1200   ]⛓ [ 900     ]  │ │ │░░░░│   never upscaled past 100 %)    │░░░░│ │
│ │ [✓] Keep aspect ratio    │ │ │░░░░└─────────────────────────────────┘░░░░│ │
│ └──────────────────────────┘ │ └───────────────────────────────────────────┘ │
│ ┌ Output ──────────────────┐ │ Shown at 48 % of actual size        (caption)│
│ │ Output format            │ │                                               │
│ │ ( ) PNG (•) JPEG ( ) WebP│ │ Original  4000 × 3000 px · JPEG · 2.4 MB      │
│ │                          │ │ Resized   1200 × 900 px  · JPEG · 312.5 KB    │
│ │ Quality (1–100)          │ │ [✓ Ready]                                     │
│ │ [━━━━━━━━━━●━━] [ 85  ]  │ │ ┌──────────────┐  ┌────────────┐             │
│ │ Lower quality makes a    │ │ │ ⬇ Download   │  │ Start over │             │
│ │ smaller file.            │ │ └──────────────┘  └────────────┘             │
│ └──────────────────────────┘ │ Saves as sample-landscape-1200x900.jpg       │
└──────────────────────────────┴───────────────────────────────────────────────┘
  Height budget: header 64 + file bar 96 + settings column ≈ 560 → about 720px,
  which fits 800 with room. The preview frame height is
  clamp(240px, 100vh − 360px, 560px).
  ⛓ = linked-chain icon shown between W and H while the lock is on. With the
  lock off it becomes a broken chain. It is decorative; the state comes from the
  checkbox.
```

### 4.3 Tablet, image loaded (768 × 1024)

```text
┌──────────────────────────────────────────────────────────────┐
│ Image resizer                                                │
│ [lock] Your image stays on this device. Nothing is uploaded. │
│ ┌──────┐ sample-landscape.jpg                                │
│ │thumb │ Original · JPEG · 4000 × 3000 px · 2.4 MB           │
│ └──────┘ [ Choose another image ]                            │
│ ┌ Resize ──────────────────────────────────────────────────┐ │
│ │ ┌ Size ───────────────────┐ ┌ Output ──────────────────┐ │ │ ← two sub-columns
│ │ │ [▣ Pixels][ Percentage ]│ │ ( ) PNG (•) JPEG ( ) WebP│ │ │   inside one card
│ │ │ Width (px)  Height (px) │ │ Quality (1–100)          │ │ │
│ │ │ [1200   ]⛓ [900     ]   │ │ [━━━━━━━━●━━] [ 85 ]     │ │ │
│ │ │ [✓] Keep aspect ratio   │ │ Lower quality makes a    │ │ │
│ │ └─────────────────────────┘ │ smaller file.            │ │ │
│ │                             └──────────────────────────┘ │ │
│ └──────────────────────────────────────────────────────────┘ │
│ Preview                                                      │
│ ┌──────────────────────────────────────────────────────────┐ │
│ │░░░░░░░░░░░░░░ resized image, contain ░░░░░░░░░░░░░░░░░░░░│ │ ← max-height 60vh
│ └──────────────────────────────────────────────────────────┘ │
│ Shown at 52 % of actual size                                 │
│ Original 4000 × 3000 px · JPEG · 2.4 MB                      │
│ Resized  1200 × 900 px · JPEG · 312.5 KB   [✓ Ready]         │
│ [ ⬇ Download ]  [ Start over ]                               │
│ Saves as sample-landscape-1200x900.jpg                       │
└──────────────────────────────────────────────────────────────┘
```

### 4.4 Mobile, empty and loaded (320 × 640 shown; same at ≤ 600px)

```text
EMPTY                              LOADED (scrolls vertically only)
┌────────────────────────────┐     ┌────────────────────────────┐
│ Image resizer              │     │ Image resizer              │
│ Make a smaller or larger   │     │ [lock] Your image stays on │
│ copy of a picture…         │     │ this device. Nothing is    │
│ [lock] Your image stays on │     │ uploaded.                  │
│ this device. Nothing is    │     │ ┌────┐ sample-landscape.jpg│ ← long names wrap
│ uploaded.                  │     │ │thmb│ JPEG · 4000 × 3000  │   (overflow-wrap:
│ ┌ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┐│     │ └────┘ px · 2.4 MB         │   anywhere)
│ │     [image icon]        ││     │ [  Choose another image  ] │ ← full width, 44px
│ │ Drag an image here, or  ││     │ Resize                     │
│ │ [     Choose image     ]││     │ Resize by                  │
│ │ PNG, JPEG or WebP ·     ││     │ [▣ Pixels ][ Percentage ]  │ ← each ≥ 44px tall
│ │ up to 25 MB · up to     ││     │ Width (px)                 │
│ │ 50 MP                   ││     │ [ 1200                   ] │ ← stacked, full width
│ └ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┘│     │ [✓] Keep aspect ratio  ⛓   │
│ Resizing happens in your   │     │ Height (px)                │
│ browser. One image at a    │     │ [ 900                    ] │
│ time.                      │     │ Output format              │
└────────────────────────────┘     │ [ PNG ][▣JPEG ][ WebP ]    │ ← 3 × ~92px segments
  Drop zone min-height 200px.      │ Quality (1–100)            │
  On touch devices "Drag an image  │ [━━━━━━━━━━●━━━] [ 85 ]    │
  here, or" still shows; it is     │ Lower quality makes a      │
  harmless and the button is the   │ smaller file.              │
  main control.                    │ Preview                    │
                                   │ ┌────────────────────────┐ │
                                   │ │░░ resized, contain ░░░░│ │ ← width 100%,
                                   │ └────────────────────────┘ │   max-height 60vh
                                   │ Shown at 25 % of actual    │
                                   │ Original 4000 × 3000 px ·  │
                                   │ JPEG · 2.4 MB              │
                                   │ Resized 1200 × 900 px ·    │
                                   │ JPEG · 312.5 KB  [✓ Ready] │
                                   │ [       ⬇ Download       ] │ ← full width
                                   │ Saves as sample-landscape- │
                                   │ 1200x900.jpg               │
                                   │ [       Start over       ] │
                                   └────────────────────────────┘
```

- No sticky or fixed bars, so the focused element is never covered
  (WCAG 2.4.11).
- Rotating the device or resizing the window only reflows the page. The
  image, settings and output stay in memory, and the preview refits with
  `object-fit: contain` without being made again (AC-46).
- At 1280px and 200 % zoom the page is effectively 640px wide, so it uses the
  tablet layout. At 400 % it uses the mobile layout. Nothing is clipped, and
  text spacing overrides wrap rather than overflow (AC-43).

## 5. Controls and interactions

| Control | Element and label | Behaviour |
| --- | --- | --- |
| Choose image / Choose another image | One visible `button` that opens a visually hidden `input type="file"` (`accept="image/png,image/jpeg,image/webp"`, no `multiple`). The button is the single tab stop. The input has `tabindex="-1"`. Accessible name: "Choose image". After a load it is relabelled "Choose another image" and stays in the same DOM position. | Opens the OS picker. A valid choice loads the image (AC-5) or replaces the current one and resets the settings (AC-8). Cancelling the picker changes nothing. |
| Drop zone (empty) / file bar (loaded) | A container with the visible text "Drag an image here, or". It is not focusable, because the button is the keyboard path (AC-37). | **dragenter/dragover with files:** the dashed border becomes a solid 3px Primary border, the fill becomes Primary tint, the icon changes to a download arrow and the text becomes **"Drop to load image"**. Shape, icon and text change, not only colour (AC-6, AC-42). **drop:** the first file is used. If there are more, the one-at-a-time notice shows (AC-7). **dragleave/drop:** the zone returns to normal. A drop anywhere else on the page is cancelled at window level, so the browser never navigates away (AC-6). |
| Resize by | A `fieldset` with legend "Resize by" and two native radios, "Pixels" and "Percentage", styled as a segmented control. The selected segment has a Primary fill, white text and a ✓ mark. | Arrow keys move between the options (native). Switching follows BR-9: pixels to percentage rounds and clamps to 1–400 and recalculates both sides. Percentage to pixels keeps the current target and turns the lock on (AC-15). Focus stays on the radio. **If percentage mode is not shipped** (a Should in `scope.md`), this whole fieldset is left out, not disabled. The Size fieldset then starts with Width (px), and the tab order skips step 2 in §6. |
| Width (px), Height (px) | `input type="text" inputmode="numeric" autocomplete="off"` with visible `<label>`s "Width (px)" and "Height (px)". `type="text"` is used so that values like "12.5" or "abc" stay visible and can get a clear error, instead of being cleared by the browser. | Validation and output run after a 300ms pause in typing, and at once on Enter or blur (BR-15). With the lock on, a valid edit updates the other field (BR-8, AC-10, AC-11). While a field is invalid, the other field is not changed. |
| Keep aspect ratio | A native `input type="checkbox"` with visible label "Keep aspect ratio" and a linked/broken chain icon. The checked state is shown by a ✓ mark and the icon, and exposed to assistive technology by the checkbox (AC-39, AC-42). | Turning it on recalculates height from the current width (AC-12). Hidden in percentage mode, which shows the note "Percentage always keeps the aspect ratio." |
| Percentage (%) | `input type="text" inputmode="numeric"` with the visible label "Percentage (%)". Below it is an `<output>`: "Target: 1000 × 750 px". | The same timing as Width/Height. The target text updates after each valid value (AC-13, AC-14). |
| Output format | A `fieldset` with legend "Output format" and native radios PNG, JPEG and WebP (segmented style). | The default is the input format (AC-9). If the browser cannot encode WebP, its radio is `disabled` and has the visible helper text "Not supported in this browser" linked by `aria-describedby` (AC-30). Exception: a WebP input in such a browser defaults to PNG and shows the fallback note until the user changes the format (S13). |
| Quality (1–100) | A visible `<label>` "Quality (1–100)" for the number field (`type="text" inputmode="numeric"`). The range slider (min 1, max 100, step 1) uses `aria-labelledby` pointing to the same label. Helper text: "Lower quality makes a smaller file." | The slider and the field stay in sync. Slider changes redo the output after 300ms. For PNG, both are `disabled` and the helper text is replaced by "PNG is lossless, so quality doesn't apply." The controls are not removed, so the layout stays stable (AC-28). |
| Download | The primary `button` "Download" with a ⬇ icon (`aria-hidden`). The caption below it says "Saves as `<name>`" (`aria-describedby`). | Saves exactly the output shown in the preview (BR-15). Announces "Download started". Stays enabled for repeat downloads (AC-34). It is `disabled` while processing, while any field is invalid, while the output is too large, and after an encoding failure (AC-16 to AC-18, AC-26, AC-35). |
| Start over | A secondary `button` "Start over". | Clears the image, settings, preview, output and messages, and shows the empty state. Focus moves to "Choose image" and "Cleared" is announced (AC-36). No confirmation dialog is shown, because nothing is lost that can't be re-chosen. |

**Keyboard summary:** Tab and Shift+Tab move between controls. Space and
Enter activate buttons and the checkbox. Arrow keys work in the radio groups
and the slider. Home and End set the slider to 1 and 100. Enter in a numeric
field commits it at once. The page has no shortcuts, modals or custom key
traps (AC-37).

## 6. Focus order and focus management

Tab order in the loaded state is the same at every breakpoint:

1. Choose another image
   - Then "Dismiss message", only while a file error (S9) or the several-files
     notice (S10) shows in the file bar. The S13 fallback note has no Dismiss
     button and is not a tab stop.
2. Resize by (radio group: one tab stop). Left out if percentage mode is not
   shipped.
3. Width (px), then Keep aspect ratio, then Height (px). In percentage mode:
   Percentage (%).
4. Output format (radio group: one tab stop)
5. Quality slider, then Quality number field. Both are skipped while PNG is
   selected, because they are disabled.
6. Download (skipped while disabled)
7. Start over

| Event | Focus result |
| --- | --- |
| Image loaded with the picker | Focus stays on the same button, now labelled "Choose another image". The status region announces "Loaded `<name>`, `<W>` × `<H>` pixels". |
| Image loaded by dropping | Focus does not move. The same announcement plays. |
| File rejected or unreadable | Focus does not move. An alert is announced. |
| Mode switched | Focus stays on the radio. The newly shown fields follow it in tab order. |
| Field becomes invalid | Focus stays in the field. The error is linked with `aria-describedby` and the field gets `aria-invalid="true"`. |
| Download | Focus stays on Download. |
| Dismiss message | The message is removed. Focus moves to "Choose image" or "Choose another image", the control just before it, so focus is never lost. |
| Start over | Focus moves to "Choose image" (AC-36). |
| Focused control gets disabled (for example Download when a processing run starts) | This can't happen by keyboard alone, because processing starts from another control. If it ever does, focus moves to the next control in tab order. |

## 7. Screen states

Each state lists what is visible, what is enabled and what is announced.
Status means a polite live region. Alert means an assertive one.

### S1 Empty (AC-4)

- **Visible:** h1, lead text, privacy note, drop zone with "Choose image" and
  the formats/limits line, and the footer.
- **Not shown:** settings, preview, Download and Start over. No errors.
- **Announced:** nothing.

### S2 Drag over (AC-6)

See the drop zone row in §5. The highlight uses a solid border, a tint, an icon
change and the text "Drop to load image". With reduced motion there is no
transition. Otherwise a 120ms border and background fade is used.

### S3 Reading image (decode in progress)

- **Visible:** In the drop zone or file bar, a small spinner and the text
  "Reading image…". It appears only if decoding takes longer than 300ms. The
  Choose button stays enabled. Choosing again cancels the earlier read and
  reads the new file.
- **Announced:** nothing until the image loads or fails.

### S4 Loaded, default settings (AC-5, AC-8, AC-9)

- **Visible:** The file bar with the original thumbnail and details. The
  settings are at their defaults: Pixels, original W × H, lock on, format the
  same as the input, and quality 85 for JPEG or WebP. The one exception is a
  WebP input in a browser that cannot encode WebP: it defaults to PNG and
  shows the fallback note (S13). The preview shows S5, then S6.
- **Announced:** Status: "Loaded `<name>`, `<W>` × `<H>` pixels". With the
  S13 fallback, the note text is appended to the same message.

### S5 Processing (AC-26)

```text
┌──────────────────────────────────────┐
│░░░░ previous preview, 40 % opacity ░░│   Overlay: spinner + "Processing…"
│░░░░░░   ( ◌ ) Processing…   ░░░░░░░░░│   (static icon if reduced motion)
└──────────────────────────────────────┘
Resized   1200 × 900 px · JPEG · —        ← size shows "—" until done
[ ⬇ Download ]  (disabled, dashed)         aria-busy="true" on preview region
```

- The overlay appears only if processing takes longer than 150ms, to avoid
  flicker. Download is disabled from the moment processing starts.
- **Announced:** nothing; "Processing" is not announced.

### S6 Output ready / download ready (AC-25, AC-31, AC-34)

- **Visible:** The preview shows the new output with the caption "Shown at
  N % of actual size". The caption says "Shown at actual size" when the output
  fits. Small outputs are never enlarged (maintainer-confirmed; AC-25 reads
  "scaled to fit" as "never larger than the preview area and never
  enlarged"). The page shows the Resized line with the file size and a ✓
  "Ready"
  badge (icon plus text). Download is enabled, with the caption "Saves as
  `<base>-<W>x<H>.<ext>`".
- **Announced:** Status: "Resized to `<W>` × `<H>` pixels".
- **After Download:** Status: "Download started". The UI stays in S6.

### S7 Invalid field (AC-16, AC-17, AC-19, and AC-28 for quality)

```text
Width (px)
┌──────────────────┐
│ 12.5             │  ← 2px Error border + aria-invalid="true"
└──────────────────┘
⚠ Enter a whole number from 1 to 8,192.   ← Error colour, icon + text, aria-describedby
```

- Height is not recalculated. The preview keeps the last valid output and adds
  the overlay label "Not updated – fix the highlighted field". Download is
  disabled.
- **Announced:** Alert, once, after the typing pause. It is not repeated while
  the same error stays.
- **Correcting the value:** removes the message, the border and
  `aria-invalid`, then goes through S5 to S6 (AC-19).

### S8 Output too large (AC-18)

This is a size-level error under the Size fieldset, linked to both fields or
to the percentage field:

```text
⚠ That's too big. The output can have at most 16,777,216 pixels
  (for example 4,096 × 4,096). This size is 5,000 × 4,000 = 20,000,000 pixels.
```

- Download is disabled and the preview shows "Not updated".
- **Announced:** Alert.

### S9 File error (AC-20 to AC-24)

- **Where:** In the drop zone (S1) or in the file bar (S4 to S8). If an image is
  already loaded, its settings and preview stay unchanged.
- **Look:** Error-coloured left border, ⚠ icon and text, and a "Dismiss"
  button (×, accessible name "Dismiss message").
- **Clears when:** the next file loads, Start over is used, or Dismiss is
  pressed.
- **Announced:** Alert.

### S10 Several files dropped (AC-7)

- **Look:** An info notice (Notice style, ⓘ icon) in the file bar: "Only the
  first file was loaded. This tool handles one image at a time." It also has
  Dismiss.
- **Announced:** Status.

### S11 PNG selected (AC-28)

The quality slider and field are disabled, and the helper text reads "PNG is
lossless, so quality doesn't apply."

### S12 Transparency with JPEG (AC-29)

This is a Notice under Output format. It shows only when the source has
transparent pixels and JPEG is selected: "ⓘ This image has transparent areas.
JPEG can't store transparency, so they'll be filled with white." It is linked
to the JPEG radio with `aria-describedby`. It is not announced separately,
because it appears next to the control the user just changed.

### S13 WebP unsupported (AC-30, and the AC-9 and BR-10 exception)

Resolved for issue #30. The maintainer confirmed the exception, and AC-9 and
BR-10 now state it.

- **Detection:** WebP encoding support is detected at run time once, before
  the first image loads. It is never guessed from the browser name (BR-10).
- **Any input, browser can't encode WebP:** The WebP radio is `disabled`.
  Under it is the helper text "Not supported in this browser", linked with
  `aria-describedby` (AC-30). The disabled radio uses the Disabled token with
  a dashed border, so the state does not rely on colour alone.
- **WebP input, browser can't encode WebP:** Decoding still works. The default
  output is **PNG**. A Notice (ⓘ, Notice style, no Dismiss button) shows
  directly under the Output format radios: **"WebP output isn't supported in
  this browser, so PNG is selected."** Because PNG is selected, the S11 PNG
  helper also shows under Quality. The "Saves as" caption uses `.png`, for
  example `sample-sticker-800x800.png`.
- **WebP input, browser can encode WebP:** The default is WebP and no note
  shows (AC-9 check).
- **PNG or JPEG input:** The default is the input format, and the fallback
  note never shows, even if WebP is unsupported.
- **When the note clears (decision):** The note explains the *default*, so it
  disappears as soon as the user changes the output format. It stays hidden if
  they later pick PNG again for the same image, because the choice is now
  theirs and the WebP helper text still explains why WebP can't be used. The
  note shows again only when a new WebP image loads (settings reset, AC-8). It
  also clears on Start over (S15) and when a non-WebP image loads. Changing
  size or quality does not clear it. The note is removed from the layout, not
  just hidden visually, so no stale text is left for screen readers.
- **Announcement:** Focus stays on "Choose another image", away from the
  note. So the fallback is added to the single load status message: "Loaded
  `<name>`, `<W>` × `<H>` pixels. WebP output isn't supported in this browser,
  so PNG is selected." Clearing the note is not announced, because it follows
  the user's own format change.
- **Accessibility link:** The note is linked to the Output format `fieldset`
  with `aria-describedby`, while it is shown.

```text
DESKTOP (settings column, 380px)          MOBILE (320px, full width)
┌ Output ──────────────────────────┐      Output format
│ Output format                    │      [▣ PNG ][ JPEG ][ WebP ]  ← WebP
│ (•) PNG  ( ) JPEG  ( ) WebP      │                       dashed, disabled
│                     ┆ disabled,  │      Not supported in this browser
│                     ┆ dashed     │      ┌──────────────────────────┐
│ Not supported in this browser ←──┼─ AC-30 │ⓘ WebP output isn't       │
│ ┌──────────────────────────────┐ │      │ supported in this        │
│ │ⓘ WebP output isn't supported │ │      │ browser, so PNG is       │
│ │  in this browser, so PNG is  │ │      │ selected.                │
│ │  selected.                   │ │      └──────────────────────────┘
│ └──────────────────────────────┘ │      Quality (1–100)
│   ↑ Notice style; clears when the│      [━━━━━━━●━━━] [ 85 ] (disabled)
│     user changes the format      │      PNG is lossless, so quality
│ Quality (1–100)        (disabled)│      doesn't apply.
│ [━━━━━━━━━━●━━] [ 85 ]           │
│ PNG is lossless, so quality      │      Preview … Saves as
│ doesn't apply.                   │      sample-sticker-800x800.png
└──────────────────────────────────┘
  Synthetic example: sample-sticker.webp, 800 × 800 px, 96.0 KB.
```

### S14 Encoding failure (AC-35)

- **Visible:** An error in the preview area: "⚠ Couldn't create the resized
  image. Try smaller dimensions." Download is disabled and no Ready badge
  shows. All settings stay editable. The next valid change tries again.
- **Announced:** Alert.

### S15 Cleared (AC-36)

The page returns to S1, focus moves to "Choose image", and "Cleared" is
announced as status. All notices clear, including the S10 notice, the S12
transparency notice and the S13 fallback note. There is no confirmation
dialog (maintainer-confirmed for issue #30).

### S16 No JavaScript (A-12)

A `<noscript>` block replaces the drop zone: "Image resizer needs JavaScript.
Turn on JavaScript in your browser settings to resize images."

## 8. Copy deck

| Key | Text |
| --- | --- |
| h1 | Image resizer |
| Lead | Make a smaller or larger copy of a picture. Pick the size, format and quality, then download it. |
| Privacy note | Your image stays on this device. Nothing is uploaded. |
| Drop zone | Drag an image here, or |
| Drop zone (drag over) | Drop to load image |
| Choose button | Choose image / Choose another image |
| Limits line | PNG, JPEG or WebP · up to 25 MB · up to 50 MP |
| Reading | Reading image… |
| Original line | Original · `<FORMAT>` · `<W>` × `<H>` px · `<size>` |
| h2 settings | Resize |
| Legends | Size · Resize by · Output · Output format |
| Mode options | Pixels · Percentage |
| Labels | Width (px) · Height (px) · Keep aspect ratio · Percentage (%) · Quality (1–100) |
| Percentage note | Percentage always keeps the aspect ratio. |
| Target | Target: `<W>` × `<H>` px |
| Quality helper | Lower quality makes a smaller file. |
| PNG helper | PNG is lossless, so quality doesn't apply. |
| WebP unsupported | Not supported in this browser |
| WebP fallback note (AC-9, BR-10, exact) | WebP output isn't supported in this browser, so PNG is selected. |
| Status: loaded with fallback | Loaded `<name>`, `<W>` × `<H>` pixels. WebP output isn't supported in this browser, so PNG is selected. |
| Transparency notice | This image has transparent areas. JPEG can't store transparency, so they'll be filled with white. |
| h2 preview | Preview |
| Scale caption | Shown at `<N>` % of actual size / Shown at actual size |
| Comparison | Original `<W>` × `<H>` px · `<FMT>` · `<size>` / Resized `<W>` × `<H>` px · `<FMT>` · `<size>` |
| Ready badge | Ready |
| Processing | Processing… |
| Stale overlay | Not updated – fix the highlighted field |
| Download | Download |
| Save caption | Saves as `<base>-<W>x<H>.<ext>` |
| Start over | Start over |
| Footer | Resizing happens in your browser. One image at a time. |
| Err: pixel field | Enter a whole number from 1 to 8,192. |
| Err: percentage | Enter a whole number from 1 to 400. |
| Err: quality | Enter a whole number from 1 to 100. |
| Err: output too big | That's too big. The output can have at most 16,777,216 pixels (for example 4,096 × 4,096). This size is `<W>` × `<H>` = `<N>` pixels. |
| Err: unsupported (exact, AC-20) | This file isn't a supported image. Choose a PNG, JPEG or WebP file. |
| Err: too large file | This file is too large. Choose an image of 25 MB or less. |
| Err: too many pixels | This image has too many pixels. Choose one of 50 megapixels or less (for example 8,000 × 6,000). |
| Err: unreadable | This image couldn't be read. The file may be damaged. Try another file. |
| Err: encode (exact, AC-35) | Couldn't create the resized image. Try smaller dimensions. |
| Notice: several files | Only the first file was loaded. This tool handles one image at a time. |
| Status: loaded (AC-5) | Loaded `<name>`, `<W>` × `<H>` pixels |
| Status: resized (AC-25) | Resized to `<W>` × `<H>` pixels |
| Status: download (AC-31) | Download started |
| Status: cleared (AC-36) | Cleared |
| Alt: original (AC-41) | Original image, `<W>` × `<H>` pixels |
| Alt: preview (AC-41) | Resized preview, `<W>` × `<H>` pixels |
| Dismiss | Dismiss message (accessible name; visible ×) |
| noscript | Image resizer needs JavaScript. Turn on JavaScript in your browser settings to resize images. |

- Numbers use thousands separators in copy (8,192), and sizes use KB or MB with
  one decimal place (A-13).
- File names are always inserted as plain text (AC-32). Long names wrap
  instead of being cut off, so the full name stays readable.

## 9. Accessibility notes (WCAG 2.2 AA)

- **Live regions:** There are two visually hidden regions, both present in the
  DOM when the page loads.
  - **Status** (`role="status"`, polite): loaded, resized, download started,
    cleared, and the one-image-at-a-time notice.
  - **Alert** (`role="alert"`, assertive): file errors, field and size errors
    (after the typing pause) and the encoding failure. Announcements never move
    focus (AC-40).
  - "Resized to…" is announced only after the typing pause, so the region is not
    flooded while someone types.
- **Labels:** Every input has a visible, programmatically linked label that
  includes its unit (AC-39). The lock is a native checkbox named "Keep aspect
  ratio". The radio groups use `fieldset` and `legend`. Helper and error text is
  linked with `aria-describedby`.
- **Not colour alone:** Errors use an icon, text and a thicker border. Drag-over
  changes the border style, icon and text. The lock uses a ✓ mark and a chain
  icon. The selected segment has a ✓ mark. Disabled buttons have a dashed border
  (AC-42).
- **Contrast:** See §3. All text is ≥ 4.5:1. Borders, focus ring and control
  states are ≥ 3:1 (AC-38, AC-42). In forced-colours mode, borders stay visible
  because states use `border`, not only `background`.
- **Images:** The original thumbnail and the resized preview use the AC-41 alt
  text. The checkerboard and icons are decorative (`aria-hidden` or a CSS
  background).
- **Motion:** The only animations are the drag-over fade, the spinner and the
  processing overlay fade. With `prefers-reduced-motion: reduce`, the spinner is
  a static icon and nothing fades (AC-43).
- **Zoom, reflow and spacing:** See §4. Nothing has a fixed height that could
  clip text. Buttons grow with their label (AC-43, AC-44).
- **Keyboard and focus:** See §5 and §6 (AC-37, AC-38).

## 10. Traceability: design element to acceptance criteria

| AC | Covered by |
| --- | --- |
| AC-1 | §1.5: no external fonts, icons or assets. The design adds no network dependency. |
| AC-2 | Privacy note in every state (§4, §8). No UI element loads or sends data. |
| AC-3 | No "remember settings" UI. Reload shows S1 (§7). |
| AC-4 | S1 Empty, §4.1, §4.4 |
| AC-5 | S4, file bar (§4.2), status copy (§8) |
| AC-6 | Drop zone and drag-over (§5, S2), window-level drop guard |
| AC-7 | Picker without `multiple` (§5), S10 |
| AC-8 | Choose another image (§5), settings reset (S4) |
| AC-9 | S4 defaults, Output format row (§5), S13 WebP-to-PNG exception and fallback note |
| AC-10, AC-11 | Width/Height with lock (§5) |
| AC-12 | Keep aspect ratio (§5) |
| AC-13, AC-14 | Percentage field and Target output (§5) |
| AC-15 | Resize by switching rules (§5) |
| AC-16, AC-17 | S7, error copy (§8) |
| AC-18 | S8 |
| AC-19 | S7 correction path |
| AC-20, AC-21 | S9, exact copy (§8) |
| AC-22, AC-23 | S9, limits copy (§8), limits line in S1 |
| AC-24 | S9, unreadable copy |
| AC-25 | S6, preview with contain fit and comparison lines (§4.2) |
| AC-26 | S5 Processing, Download disabled |
| AC-27 | Output format radios (§5) |
| AC-28 | Quality controls (§5), S11, quality error (S7) |
| AC-29 | S12 transparency notice |
| AC-30 | S13, WebP helper text, disabled WebP radio |
| AC-31 | Download and "Saves as" caption (§5, S6) |
| AC-32 | Plain-text file names and wrapping (§8) |
| AC-33 | Not a visual element. The preview and output use the same orientation, so the design shows no rotation controls. |
| AC-34 | Download stays enabled after use (S6) |
| AC-35 | S14 |
| AC-36 | Start over (§5), S15, focus rule (§6) |
| AC-37 | Keyboard summary (§5), focus order (§6), button alternative to drag |
| AC-38 | Focus ring token (§3) |
| AC-39 | Labels (§5, §9) |
| AC-40 | Live regions (§9), focus table (§6) |
| AC-41 | Alt text (§8, §9) |
| AC-42 | Contrast tokens (§3), not colour alone (§9) |
| AC-43 | Zoom and reflow (§4), reduced motion (§9) |
| AC-44 | Mobile layout (§4.4), touch targets (§3) |
| AC-45 | Desktop height budget (§4.2) |
| AC-46 | Reflow-only resize and orientation note (§4.4) |

## 11. Figma: approved plan and record (issue #30)

### 11.1 Record

| Item | Value |
| --- | --- |
| Approval | Maintainer, in Copilot chat, 2026-12-03 (recorded in `brief.md`, "Maintainer decisions", item 4). |
| Destination | A new Design file in the maintainer's Figma **drafts**. No team or project. |
| File name | Image resizer – use case |
| File URL | **None; waived.** The file has not been created. |
| Verified node IDs | **None; waived.** |
| Verification | **Not done.** On 2026-12-03 the UX session had no Figma tools, so nothing could be created or read back. |
| Gate 2 waiver | Maintainer, in Copilot chat, 2026-12-03 (`brief.md`, "Maintainer decisions", item 5). The annotated wireframes in this file are the design of record. |
| Status effect | `design: approved (Figma gate waived by maintainer for #30)`. The Figma file is a later, non-blocking follow-up. |

**Do not** fill in this table with a guessed or example URL or node ID. Only
record values that were returned by the Figma tools and then read back.

### 11.2 Steps for the later Figma follow-up (with Figma tools connected)

These steps are a non-blocking follow-up. They do not gate implementation
for issue #30.

1. Use `whoami` to confirm the signed-in account. The destination is drafts,
   so no team choice is needed. If the account offers no drafts write access,
   stop and report that to Triage (the follow-up stays open; delivery is not
   blocked).
2. Before creating anything, check whether a file named "Image resizer – use
   case" is already linked here. If it is, reuse it. Otherwise, use
   `create_new_file` **once** (editor type `design`, name "Image resizer – use
   case", in drafts). Record the returned file URL in §11.1 right away, so a
   later run does not create a second file.
3. Use `use_figma` to build the page, section and frames in §11.3, with the
   tokens in §3, the copy in §8 and synthetic data only.
4. Read back the page and the main frames (metadata and screenshots). Check
   that the node IDs exist and that the frame names and the S13 copy match
   this file.
5. Record the file URL, the page or section node ID and the main frame node
   IDs, the date, the tools used for read-back and the criteria covered in
   §11.1. The status may then become `design: verified`.

### 11.3 Frames to build

- **Where:**
  - The Design file **"Image resizer – use case"**, created once in the
    maintainer's drafts (approved destination for issue #30).
  - On later updates, reuse that file and the frames listed here.
  - Leave any other work in the file untouched.
- **Data:** Synthetic example data only. Use `sample-landscape.jpg`,
  `sample-logo.png` (with transparency), `sample-sticker.webp` and placeholder
  gradient images. Send no repository code or private issue text.
- **Page and section:** "Image resizer · issue #30".
- **Frames:**
  - **Desktop, 1280 × 800:**
    1. D01 Empty
    2. D02 Drag over
    3. D03 Loaded – output ready (default settings)
    4. D04 Percentage mode
    5. D05 Lock off (free resize)
    6. D06 Processing
    7. D07 Invalid field (width 12.5)
    8. D08 Output too large
    9. D09 File error with an image already loaded
    10. D10 Several files notice
    11. D11 PNG selected (quality disabled)
    12. D12 JPEG with transparency notice
    13. D13 WebP unsupported (WebP input, PNG fallback note, disabled WebP
        radio)
    14. D14 Encoding failure
  - **Tablet, 768 × 1024:** T01 Empty, T02 Loaded – output ready
  - **Mobile, 320 wide, long frame:** M01 Empty, M02 Loaded – output ready,
    M03 Invalid field, M04 File error (empty state), M05 WebP fallback note
  - **Components:**
    - Buttons: primary, secondary and disabled
    - Text field: default, focus and invalid
    - Segmented radio group
    - Checkbox with chain icon
    - Notice, error and dismiss
    - Ready badge
    - Drop zone: idle and drag over
    - Focus ring
  - **A01 Annotations:** tab order numbers, live-region messages, the
    breakpoint table and AC references for each frame.
- **Then:** Follow step 4 and step 5 in §11.2. The maintainer has already
  approved the content and layout, so the status changes to
  `design: verified` once the read-back succeeds. If the frames differ from
  this file in a way that affects behaviour, Triage asks the maintainer before
  the status changes.

## 12. Maintainer decisions and resolved points (issue #30)

All points from the draft are resolved. The maintainer confirmed them in
Copilot chat on 2026-12-03 (see `brief.md`).

| # | Point | Resolution |
| --- | --- | --- |
| 1 | Figma destination | New Design file in the maintainer's drafts, named "Image resizer – use case" (§11). |
| 2 | One DOM order, with settings before the preview on mobile | Confirmed. No sticky bars (§4.4). |
| 3 | Settings hidden, not disabled, in the empty state | Confirmed (S1, AC-4). |
| 4 | Start over without confirmation | Confirmed (S15). |
| 5 | Small outputs shown at actual size, never enlarged | Confirmed (S6, AC-25 reading in `scope.md` §5.5). |
| 6 | WebP-to-PNG fallback (S13) | Confirmed as the exception now written in AC-9 and BR-10. |
| 7 | Does the fallback note stay after the user picks another format? | **UX decision:** No. It clears as soon as the user changes the output format, and it does not come back if they pick PNG again for the same image. It shows again only when a new WebP image loads (S13). This keeps AC-9 checkable at load time and avoids a stale message. |
| 8 | Q1 to Q6 | Accepted as in `requirements.md` and `scope.md` §5.1. They do not change the layout. The copy for limits (25 MB, 50 MP, 8,192 px, 16,777,216 px) stays as in §8. |
| 9 | Percentage mode is a Should | If it is not shipped, the "Resize by" fieldset is left out entirely (§5, §6). The D04 frame still documents it. |
| 10 | Gate 2 (verified Figma before implementation) | Waived by the maintainer for this run (`brief.md` item 5). These wireframes are the design of record; Figma is a later follow-up (§11). |

**Remaining blockers:** None. The Figma gate is waived for issue #30, and no
design content questions are open.

## 13. Implementation review (issue #30)

UX reviewed the files on the working tree of branch
`use-case/image-resizer-issue-30` on 2026-12-03. The review covered the
deviations that the Developer reported, measured against this file and AC-1
to AC-46. This is a design review only. It does not replace the Tester's
evidence in `verification.md`.

**Outcome: all accepted. No changes are required.**

| # | Deviation (as built) | Decision | Reason and design effect |
| --- | --- | --- | --- |
| 1 | From 1024px up, once an image is loaded, the segments, text fields, slider and lock row in the settings card are at least 40px tall. Everywhere else they stay at 44px. | **Accepted** | §3 sets 44px as the target and 24 × 24 as the hard floor. 40px is well above the floor, and the 44px target still applies at 1023px and narrower, including the 320px case in AC-44. The saved height helps keep settings and preview on screen at 1280 × 800 (AC-45). Note: the 24px minimum comes from AC-44 and WCAG 2.5.8, not AC-41 (alt text). The CSS comment cites AC-41; fixing that is optional. |
| 2 | Width, Keep aspect ratio and Height are stacked in that order at every breakpoint. The §4.2 and §4.3 wireframes showed Width and Height side by side with the checkbox below. | **Accepted; supersedes §4.2 and §4.3** | The side-by-side wireframe gave a visual order (Width, Height, checkbox) that did not match the §6 tab order (Width, checkbox, Height). Stacking makes visual, reading and focus order the same, as principle 4 requires. It matches the mobile layout in §4.4. The chain icon stays next to the checkbox label. |
| 3 | The limits line ("PNG, JPEG or WebP · up to 25 MB · up to 50 MP") is hidden once an image is loaded. The lead text is also hidden. | **Accepted (matches design)** | The loaded wireframes in §4.2 to §4.4 show no limits line, and §2 marks the lead as empty-state only. AC-4 needs the limits only in the empty state, which still shows them. In the loaded state, the S9 errors state the limit that was broken (AC-22, AC-23). The §2 phrase "limits recap" in the footer is not in the copy deck. The §8 footer copy is the reference. |
| 4 | The hidden file input has `tabindex="-1"` and `aria-hidden="true"`. The visible Choose button is the only control. | **Accepted (matches §5)** | §5 already makes the button the single tab stop and gives the input `tabindex="-1"`. Hiding the input from assistive technology removes a duplicate, unlabelled control. The button keeps its visible name, which changes from "Choose image" to "Choose another image" in the same DOM position (AC-37, AC-39). |
| 5 | At 600px and narrower, Download, the "Saves as" caption and Start over are stacked and full width. From 601px up, they sit in one wrapping row in the same order. | **Accepted (matches §4.4)** | The mobile wireframe already shows this stack. From 601px up, the caption sits between the two buttons, not under them as in §4.2 and §4.3. This is accepted because principle 4 forbids CSS reordering, the caption describes Download, and the row saves height for AC-45. |
| 6 | Before decoding, the file is checked to be complete. A truncated file shows the S9 "couldn't be read" error. | **Accepted (no design change)** | This adds no new UI. It uses the existing S9 state, the §8 "Err: unreadable" copy and the alert region. An image that is already loaded stays unchanged, as principle 3 and AC-24 require. |

**Also checked, no change required:**

- Focus moves to "Choose image" on Start over (AC-36).
- If Download becomes disabled while it has focus, focus moves to Start
  over, the next control (§6).
- The S13 fallback note and the several-files notice join the load status
  message, as specified in S13 and S10.

**Criteria affected by this review:** AC-4, AC-24, AC-37, AC-39, AC-44 and
AC-45. Coverage of AC-1 to AC-46 in §10 is unchanged. The Tester confirms
them in `verification.md`.
