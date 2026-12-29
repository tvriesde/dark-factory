# Verification - Bowling pinfall update

- **Verdict: pass**
- **Source issue:** https://github.com/tvriesde/dark-factory/issues/51
- **Retested:** 2026-12-29, Chromium through the localhost preview proxy.
- **Tested revision:** `b4449b58538f6a7dd4144188d2793b15a6330556`.
- **Implementation working tree:** clean before and after testing; no implementation edits or commits by Tester. Only verification artifacts were subsequently written.
- **Route:** `/use-case/bowling-ball-game/`, served directly from this checkout with Python's static HTTP server. Server stopped after verification.

## Exact implementation snapshot

SHA-256, unchanged between the beginning and end of testing:

| Path under `use-case/bowling-ball-game/` | SHA-256 |
| --- | --- |
| `index.html` | `2b67bf2797cc9102ab422394323a02649dd0619de3ceaf0b71bd5eb079a5421a` |
| `game.js` | `ac6b84a2c764df4d29578f31b80863a4abd96f316f13a7c0de9cae8f3f9ff20c` |
| `renderer.js` | `0e1373df0106459a969f3103c325272a52e6a2f196da8880edaecb56f98f2d01` |
| `styles.css` | `ee374f1fefb358cafbd874c6cb67d50ea231d6c80b19b6606bde2e03f7e6cb08` |

## Decision and previous findings

The previous readability finding, BBG-022/035/041/042, is closed by fresh browser checks and independent visual inspection, not by the developer's screenshots or renderer inputs. At ordinary CSS scale on both 390x844 and 1280x720, the synchronized close-up shows an isolated pin leaning diagonally, then lying on the deck; nine unaffected pins remain individually distinguishable and upright. Aim 50 shows the arriving ball, initial tips, and subsequent outward chain movements. Changing pin orientation is now visibly different from merely shortening the mesh. The distant perspective lane remains visible below the close-up.

The maintainer explicitly assigned real-phone testing to themselves and said direct-file opening is not needed. Those two former environment findings are therefore not delivery gates. Touch emulation and served/offline operation were freshly retested; neither is represented as physical-device or direct-file evidence.

**Unresolved failures:** none within the current maintainer-defined scope.

## Browser method and visual evidence

All gameplay below used the real page controls and application event handlers. Full games and isolated poses used a browser-only requestAnimationFrame queue installed before navigation: callbacks were queued, and `stepRoll(t)` delivered timestamps to them. No game state, score, collision outcome or application function was substituted. Each ordinary accelerated roll used timestamps 0 and 4000 ms. Native-time rolls in a separate clean browser context independently checked animation locking and completion, including touch emulation and reduced motion.

To reproduce the core visual retest: disable reduced motion, open the route at either viewport, New Game, fill Aim with 11, click Roll Ball, and deliver timestamps 0 and 1710 ms. Inspect the lane at ordinary scale while the score remains pending. Deliver 2600 ms and inspect the settled pin and nine upright pins. New Game, Aim 50, roll, then inspect at 1200, 1750 and 2150-2500 ms; deliver 3000 ms for the committed strike. Without the test clock, simply observe each complete roll.

Tester screenshots were displayed and visually inspected by Tester. Browser-side evidence paths (not checkout files) include:

| View/state | Browser screenshot |
| --- | --- |
| Mobile Aim 11 mid-fall / settled | `.playwright-mcp/be878e/element-2026-12-29T09-11-37-810Z.png`, `element-2026-12-29T09-11-43-428Z.png` in the same directory |
| Mobile Aim 50 arrival / chain / later chain | same directory: `element-2026-12-29T09-11-51-525Z.png`, `element-2026-12-29T09-11-55-625Z.png`, `element-2026-12-29T09-11-59-558Z.png` |
| Desktop Aim 11 mid-fall / settled | same directory: `element-2026-12-29T09-12-05-486Z.png`, `element-2026-12-29T09-12-09-968Z.png` |
| Desktop Aim 50 arrival / chain / later chain | same directory: `element-2026-12-29T09-12-15-235Z.png`, `element-2026-12-29T09-12-20-785Z.png`, `element-2026-12-29T09-12-25-268Z.png` |
| Complete narrow / desktop layouts and visible keyboard focus | same directory: `page-2026-12-29T09-14-20-127Z.png`, `page-2026-12-29T09-14-52-242Z.png` |

These are fresh Tester captures. Developer-provided image files were not used as substitutes for observing the current browser rendering.

## Criterion evidence

| Criteria | Fresh observed evidence and result |
| --- | --- |
| BBG-001-003, 021, 028 | Ready/reset showed Player 1, Frame 1, Roll 1, ten upright pins, Aim 50, Roll Ball and two empty scorecards with unresolved totals. Range and drag changed the path without changing ready-state scoring. Pass. |
| BBG-004-006, 020, 027 | Aim 11 animated and recorded one pin, with nine upright and one settled fallen pin. A forced repeat during the roll added nothing. Next Aim 20 recorded two, not three or ten. Aim 0 recorded gutter/zero with no falls. Native-time touch roll was still locked at the 1600 ms observation and completed to one by 2600 ms. Pass. |
| BBG-007-009, 013, 036 | Aim 50 on a fresh rack recorded Strike and handed Player 2 a fresh rack. Aim 11 then 20 recorded an open frame worth 3 and handed off only after the second roll. Mixed-game spares handed off on the second roll. Player/frame/roll labels followed complete-frame turns. Pass. |
| BBG-010-014, 024-026 | Complete control-driven games produced 300 vs 0 and 167 vs 0. Perfect game showed ten frame scores of 30 and three tenth-frame strikes; gutter player showed ten zero scores. Mixed-game frame scores were 20,16,16,20,30,23,20,10,6,6 (sum 167), with pending bonuses excluded until earned. All ten frames, marks and extras were displayed. Pass. |
| BBG-015-018, 038 | Perfect player retained all three tenth rolls before Player 2's tenth began; final 300-0 winner appeared after Player 2 completed. Separate tenth test after nine gutter frames: Player 1 aims 50,11,20 yielded fresh rack after strike, nine standing after bonus one, then Player 2's fresh rack. Player 2 aims 30,42,50 yielded six/four remaining, spare/fresh bonus rack, then final 13-20 Player 2 win. Mixed game's open tenth ended after two. Forced click after completion left both cards unchanged. Pass. |
| BBG-019, 039 | Reset during drag, travel and mid-fall restored ready state, default aim, full rack and empty cards. Delivering old later timestamps did not record stale results. Keyboard Space reset kept focus on New Game. Pass. |
| BBG-022 | Full-page visual inspection at 390x844 and 1280x720 showed readable close-up, lane, controls and both scorecards; vertical scrolling exposes all content. Document width equaled viewport width. Additional 320x740 overflow check also passed. Pass. |
| BBG-023 | Static route and local CSS/two scripts loaded with no build or external runtime assets. In a clean context, taking networking offline after loading still allowed the second roll to finish and hand off correctly. Direct-file test excluded by maintainer. Pass for required served-static operation. |
| BBG-029-031 | Mouse drag to 11 changed aim but retained ready status; release outside used 11 and recorded exactly one despite a repeated click. Pointercancel during another drag produced no roll. Tab order after home was Aim, Roll Ball, New Game. ArrowRight moved 50 to 51; Enter and Space activated controls. Focus remained on Roll through animation. Keyboard focus outline was visibly present (3px solid green). Touch-only Chromium CDP start/move/end changed aim to 11 and recorded one native-time roll. Physical phone reserved for maintainer. Pass for agent-verifiable input scope. |
| BBG-032-033 | Superseded fixed 2D dimensions; not applicable. |
| BBG-034-035 | Independently inspected shaded, dimensional ball/pins, receding wooden lane and alley. Frozen and native-time throws showed ball travel toward the selected path before resolution. Close-up arrival/contact views and committed results agreed. Pass. |
| BBG-037 | After Player 1's strike, Player 2's one-then-two frame left Player 1's entire scorecard unchanged. Only Player 1's following two gutters resolved their strike to 10. Separate cards and pending totals remained independent in full games. Pass. |
| BBG-040 | In a new browser context, forcing canvas getContext to return null before load displayed the accessible graphics alert, locked Roll and left frame 1 empty after forced activation. Reset did not unlock it. Separate contextlost during travel cancelled the pending roll; a later timestamp left cards empty and error visible. Pass. |
| BBG-041-042 | Both viewport visual retests described above passed: Aim 11 targets the isolated outer pin; it tips with a full body/head, settles visibly and leaves nine upright. Aim 50 shows direct impact followed by linked, staggered neighbor tips through the outer pins, rather than simultaneous disappearance. Pending score remains uncommitted during the captured fall poses. Pass. |
| BBG-043-044 | Fresh-rack aims 0/11/50 produced zero/one/ten. Aim 20 after 11 hit only two remaining pins, left the open-frame result at 3 and handed Player 2 a clean rack. Visible rack, status, accessible standing count, roll marks and frame score agreed. No partial throw was marked strike. Pass. |

Mixed-game reproduction through controls: Player 1 frame aims `41 | 100,37 | 30,42 | 36,50 | 46 | 55 | 47 | 79,57 | 10,30 | 7,30`; Player 2 uses Aim 0 twice per frame. Perfect/gutter reproduction: Player 1 Aim 50 once in each of frames 1-9 and three times in frame 10; Player 2 Aim 0 twice per frame.

## Inspection, checks and limitations

Manual source inspection: read requirements, scope, design, architecture and current implementation; reviewed actual renderer/CSS changes and sourceId addition against the previous tested revision. Collision results come from deterministic path/contact events rather than a random count. The renderer keeps fallen poses, rotates whole pin bodies and provides the synchronized oblique close-up. This inspection supplements, not replaces, the browser checks.

Command checks: both scripts passed `node --check`; `git diff --check` passed; route and renderer HTTP responses were 200. Browser resource entries contained only the local CSS and two scripts. Final ordinary page console had zero errors/warnings and the clean native-time context had no page errors. The initial first navigation logged the browser's automatic favicon 404; no required game asset failed, and subsequent reloads had no console errors.

Unrun/excluded: actual phone hardware (maintainer will test), direct-file opening (not required by maintainer), other browser engines and spoken screen-reader output. Browser accessibility attributes, polite live status, score descriptions and keyboard/focus behavior were checked, but no claim is made about spoken output. No unverified in-scope core flow remains.
