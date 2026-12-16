# Tip calculator — UX design

- **Source:** [tvriesde/dark-factory#36](https://github.com/tvriesde/dark-factory/issues/36)
- **Design:** `wireframe-fallback`; ready for scope review. New case; no prior interface to update.
- **Figma:** Not required. No approved destination is recorded in [brief.md](brief.md), and this session has no Figma tool. The annotated sketches below are the design handoff; no Figma node exists.
- **Coverage:** [Requirements](requirements.md) AC-01–AC-06 in the layouts, interactions and states below. AC-07 is a delivery constraint: use native controls, system fonts and local assets only; static preview and offline operation are for implementation verification.

## Layout and hierarchy

Use one page titled **Tip calculator** with the intro “Split a restaurant bill, including tip.” Inputs precede results in reading and source order. Prioritize **Amount per person** in the results with the largest amount text; keep **Tip amount** and **Total with tip** visible as the breakdown. Use tabular numerals if available. No submit button, modal, or sticky panel.

**Wide layout — valid preset example**

```text
 Tip calculator
 Split a restaurant bill, including tip.

 ┌── Inputs ─────────────────────────┐   ┌── Results ────────────────┐
 │ Bill amount (USD)                 │   │ Amount per person        │
 │ [ 100                           ] │   │ $57.50                   │
 │                                   │   │                           │
 │ Tip percentage                    │   │ Tip amount        $15.00 │
 │ [○ 10%] [● 15%] [○ 20%] [○ Custom] │   │ Total with tip   $115.00 │
 │                                   │   └──────────────────────────┘
 │ Number of people                  │
 │ [ 2                             ] │
 └───────────────────────────────────┘
```

Center the content in a max-width ~960px container. At 768 CSS px and up, use two top-aligned columns with ~24px gap; give the controls the wider column. Keep the summary next to the inputs so edits and totals are visible together. Let options and result rows reflow if their contents need more room.

**Narrow layout — 320 CSS px, Custom active, invalid people count**

```text
 Tip calculator
 Split a restaurant bill,
 including tip.

 Bill amount (USD)
 [ 100                    ]

 Tip percentage
 [○ 10%      ] [○ 15%     ]
 [○ 20%      ] [● Custom  ]
 Custom tip (%)
 [ 12.5                   ]

 Number of people
 [ 0                      ]
 Enter at least 1 person.

 ┌─ Results ──────────────┐
 │ Amount per person      │
 │ —                      │
 │ Tip amount           — │
 │ Total with tip       — │
 │ Fix the highlighted    │
 │ fields to see results. │
 └────────────────────────┘
```

Below 768 CSS px stack inputs then results with ~16px page gutters. The tip options use a two-by-two grid, read row by row. Make inputs full width and fields and option labels at least 44px tall. Allow vertical scrolling and let messages wrap; never truncate amounts or require horizontal scrolling. At narrow widths or larger text sizes, stack a breakdown label above its value as needed; allow a long numeric string to wrap as a last resort. Do not use fixed-height panels.

## Controls, focus and feedback

- **Bill amount (USD)** and **Custom tip (%)**: labeled text fields with decimal keyboard hints; keep units in labels and out of the typed value. **Number of people**: labeled text field with a numeric keyboard hint. Preserve raw edits so malformed input can be explained rather than swallowed; validate pasted text the same as typed text.
- **Tip percentage**: one fieldset/legend with four native radios (10%, 15%, 20%, Custom), styled as tappable choices. Selection uses a checked mark as well as color. Show the Custom field directly after the group only while selected; it starts blank and keeps its draft for a switch back during the same visit. Hidden custom input and error are absent from the focus order and accessibility tree and cannot affect calculation.
- Tab order: Bill → checked radio in Tip percentage → Custom tip if active → Number of people. Use arrow keys to navigate and select in the radio group, and Space to select a focused choice. Tab and Shift+Tab follow document order. Revealing Custom does not move focus; Tab next reaches the field. No autofocus, focus jumps, or scroll jumps on recalculation or validation. Use a clearly visible focus ring and sufficient contrast for text, borders and states; show errors with text, not color alone.
- Update visible results immediately on every input and selection change. Expose the three results under a **Results** heading as labeled term/value pairs. Use one polite, atomic status for a brief summary after typing pauses (and for discrete selection changes); don’t make each amount a separate live region. Announce when results become unavailable without repeating the same announcement on each keystroke. Associate inline messages with their inputs via `aria-describedby`, set `aria-invalid` only while invalid, and surface new error text politely without moving focus or repeatedly announcing unchanged errors.

## States and copy

| State | UI behavior and copy | Criteria |
| --- | --- | --- |
| Initial / incomplete | Start with Bill blank, 15% checked, and People `1`. For any blank or whitespace-only active input, keep all three labels and show `—` instead of amounts. If there are no invalid fields, show “Fill in the fields to see results.” No inline error for a blank field. | AC-01, AC-03 |
| Valid preset / custom | Replace all dashes with current USD values (two decimals), including `$0.00` for a valid zero. No confirmation step; updating while focused is the success state. Selecting a preset hides any custom error and immediately recalculates if the remaining inputs are valid. | AC-02, AC-03, AC-05 |
| Invalid | Show the relevant message directly below each invalid active input. Replace all three amounts with dashes, clear the rounding note, and show “Fix the highlighted fields to see results.” Invalid takes precedence over incomplete for the results hint. Correcting the field clears its message; restore amounts only when all active fields are valid. | AC-04, AC-06 |
| Valid, rounded share differs | Prefix the share with “About” (e.g., “About $33.33”). Below the share show “Rounded shares may not add up to the total.” Remove both when the rounded shares add up exactly, or when results become unavailable. Tip and total remain ordinary USD values. | AC-05 |

**Inline messages** (use the specific correction first):

| Input | Invalid entry | Message |
| --- | --- | --- |
| Bill amount (USD) | Negative | Enter a bill amount of $0 or more. |
| Bill amount (USD) | Malformed or more than two decimal places | Enter the amount with up to 2 decimal places, like 12.50. Use a decimal point and omit the dollar sign and commas. |
| Custom tip (%) | Negative | Enter a tip of 0% or more. |
| Custom tip (%) | Malformed or more than two decimal places | Enter the tip with up to 2 decimal places, like 12.5. Use a decimal point and omit the percent sign and commas. |
| Number of people | Zero or negative | Enter at least 1 person. |
| Number of people | Fractional, decimal notation, or other malformed text | Enter a whole number of people using digits only, like 2. |
| Affected input | Value too large to calculate reliably | This amount is too large. Enter a smaller bill amount. / This tip is too large. Enter a smaller tip percentage. / This group is too large. Enter a smaller number of people. (Show only the applicable sentence pair.) |

Calculation order, half-up rounding, and when the share is approximate follow `requirements.md`; the UI does not allocate leftover cents or add a currency selector. Verify the full edit/correct/read flow at 320 CSS px and keyboard-only at desktop width, including switching away from an invalid Custom draft and clearing an active input after a valid result.
