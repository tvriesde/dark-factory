# Image resizer — prototype scope

- **Source:** [tvriesde/dark-factory #30](https://github.com/tvriesde/dark-factory/issues/30)
- **Scope verdict:** `ready` for maintainer review of this scope and the [draft design](design.md). The [brief](brief.md) and [requirements](requirements.md) define a complete first workflow; no unresolved functional question prevents review.
- **Implementation:** `blocked`. No maintainer approval or verified Figma node is recorded.
- **Delivery verdict:** Pending; no delivery review has been performed.

## User outcome and smallest valuable scope

A visitor can select one local PNG or JPEG, see its decoded dimensions, and resize it to an exact width and height in pixels. Both fields start with the decoded dimensions. The visitor previews the result and downloads a PNG at the requested size without changing the original or sending the image or dimensions anywhere. The static, self-contained page works offline after it loads.

Keep the single-screen flow usable by keyboard and at desktop and narrow widths, as shown in the draft. Include empty, cancel, validation, and recovery states; a failed or obsolete resize must never leave a misleading download.

## Must-have criteria

All eight criteria in [requirements.md](requirements.md) are required for this prototype:

| ID | Required behavior |
| --- | --- |
| AC-01 | Select, resize, preview, and download offline after load, with no triggered network requests and no changes to the original. |
| AC-02 | No resize or download on first load; canceling the picker changes nothing, including after success. |
| AC-03 | Decode PNG and JPEG, show decoded dimensions, and prefill both target fields. |
| AC-04 | Preview and download an exact-size PNG for both downscaling and upscaling. Changed proportions stretch the image without cropping or padding. |
| AC-05 | Accept whole numbers from 1 through 4096 inclusive in either field. Identify invalid fields, prevent output, and retain the source for correction. |
| AC-06 | Reject unsupported files, including misleading extensions, and unreadable files. Clear the source and result, and recover on valid selection. |
| AC-07 | Clear the result immediately when either dimension is edited or a replacement is selected. Never publish an obsolete result. |
| AC-08 | On output failure, show an error and offer no download; keep the source and dimensions for retry. |

## Exclusions and tradeoffs

- No batch processing, remote image URLs, uploads, backend, runtime network dependencies, accounts, or saved history.
- No formats beyond PNG/JPEG input and PNG output; no metadata preservation or compression controls.
- No aspect-ratio lock, cropping, rotation, or enhancement.

One local file and one output format keep the flow small, but visitors cannot resize a set of images or export JPEG. Independent dimensions support exact sizing and both scaling directions, but can distort proportions; the draft states this before resize. The 4096 px per-axis cap limits output size, but excludes larger targets and does not guarantee generation on every device; retryable failure remains in scope.

## Maintainer decision and gates

Pause at the checkpoint for explicit maintainer approval of this scope and the draft design. The material choices for approval are PNG/JPEG input, PNG output, the inclusive 1–4096 px per-axis range, and stretch-to-fit behavior. These are proposed choices, not recorded approvals.

Triage records approval and confirms the Figma destination in Copilot chat before any Figma write. After approval and destination confirmation, the design can be finalized in Figma and its node verified. Draft wireframes do not satisfy the verified Figma gate. Implementation waits for explicit approval and the verified node. If the maintainer requests changes, revise the checkpoint for review.

## Delivery review — pending

Compare the actual changed files with the agreed scope, current design status, [verification.md](verification.md), and remaining risks. Record `ship` or `hold` with reasons and follow-up items at delivery review. Do not ship without passing verification, evidence for the core select → resize → preview → download flow, and all must-haves met.
