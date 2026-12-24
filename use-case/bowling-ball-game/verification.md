# Bowling Ball Game Verification

- **Verdict:** fail (retest, 2026-12-24)
- **Source issue:** No issue link provided; intake request is in `.factory/f10d86badf62/brief.md`.
- **Tested snapshot:** Factory preview at `https://df2-web.proudglacier-6c1a412a.switzerlandnorth.azurecontainerapps.io/preview/f10d86badf62/864bd8ef2b5f456facbcfbe58d3146ed/use-case/bowling-ball-game/`. Changed implementation path: `use-case/bowling-ball-game/index.html`, SHA-256 `dedbb9631e5bbf6725ff4828f0627ca3ce36e3d8026ee2de3ec763743dc43333` (8734 bytes, hash of served response). The developer reports no implementation changes in the fix round. This is a working snapshot, not a Git commit. The referenced CSS and JS already exist on the repository default branch according to the developer handoff, but are absent from this preview; this test does not establish whether they load when the full repository is served.
- **Environment:** Real browser against factory preview; this runtime cannot launch a local server. No local server was started. All results below are browser observations unless marked source inspection or unrun.

## Retest findings

### 1. FAIL — BBG-029/031/032/036: assets and usable lane (critical)

**Steps:** Open the preview route at 1280x720, then reload at 390x844. Inspect network, console, visible instructions, and lane/ball dimensions.

**Expected:** CSS and JS load; click/swipe/release instructions are visible, with styled pins and a usable ball on a visibly taller track. **Actual:** Both relative `styles.css` and `game.js` return HTTP 404 and produce two console errors on each fresh load. The instruction text is visible and old controls are hidden, but lane children are unstyled. Desktop lane is 1264x530px, ball 1264x0px; narrow lane is 374x450px, ball 374x0px. Height comparison with the original fully styled track is unverified. This finding applies to the tested preview, not a claim that the files are absent from the repository.

### 2. FAIL — BBG-030/031/032/033/034: mouse input (critical)

**Steps:** At 390x844 press at the apparent ball position (195,263), drag upward to (195,140), and release outside the ball; wait 1.5 seconds. Also press and drag elsewhere on the lane, click at (195,263), drag 5px upward, and drag horizontally from (195,263) to (300,263).

**Expected:** Only a ball press starts drag feedback; upward release resolves exactly one roll, including outside release; short/click/horizontal gestures return the ball and announce retry without advancing play. **Actual:** Ball has zero height, so no attempt entered the dragging state. For all attempts the screen remained FRAME 1 / ROLL 1, 10 pins, score — and ready status. No roll, feedback, or retry announcement occurred. Since an active drag cannot start, actual capture cleanup on outside release remains unverified.

### 3. FAIL — BBG-002–028: preserved gameplay and lifecycle unavailable (high)

**Steps:** Attempt the valid roll above; inspect progress, pins, status and scorecard after waiting. **Expected:** Existing game updates pinfall, scorecard, frame/roll, and supports full ten-frame progression, rules and reset. **Actual:** `game.js` returns 404; valid mouse interaction does not roll, and the scorecard has zero frame children. Animation, pinfall, score progression, ten-frame completion, reset of a progressed game, and animation/completion lockout are unavailable in this preview. Standard scoring fixture cases (strikes, spares, opens, tenth-frame bonuses) could not be played and remain unverified; this is not evidence that the underlying repository scoring algorithm is wrong.

### 4. FAIL — BBG-022/023/036: narrow responsive usability (high)

**Steps:** At 390x844 reload, measure document width and lane/ball, and inspect scorecard and pins. **Expected:** A taller, styled track with visible and usable pins and ball, and accessible scorecard and controls without horizontal overflow. **Actual:** document scroll width and viewport are both 390px (no horizontal overflow), but the ball is 374x0px and scorecard contains no frame cells; missing stylesheet leaves lane elements unstyled. The absent stylesheet prevents verification of responsive layout or a baseline height increase.

## Other criteria and regression checks

- **BBG-001/003/020/021:** Partial only. Static markup and browser show FRAME 1, ROLL 1, ten numbered pin spans, ready status, and current information. No styled ball or functioning scorecard; cannot mark initial playable state passed.
- **BBG-029:** Instruction text is visible and describes the requested gesture; no separate controls visible. This text-only check passes; overall gesture remains failed.
- **BBG-030:** A press elsewhere caused no state change; this negative check alone passes, while starting on a ball fails.
- **BBG-018/019:** Keyboard Tab focused home then New Game, with computed browser-default outlines; Enter on New Game retained button focus and ready text. Because gameplay never progressed, a real state reset is unverified. The home link navigated back to the same route, which loaded with the same missing resources.
- **BBG-024:** No remote runtime dependencies are declared in the inspected HTML, but offline usability was not established: required relative assets failed in the preview. Full-repository local/offline check unrun.
- **BBG-025–028/035:** Overlapping and post-completion scoring, subsequent full game and reset during animation unrun because no playable roll was possible.
- **Design accessibility:** Browser snapshot exposes the lane image name, but the ball itself is `aria-hidden` in source instead of carrying the specified accessible name. Focus order and focus retention were tested only on the unstyled preview.
- **Manual/source inspection:** Read current HTML and all current case requirements, scope, design, architecture and developer handoff. No CSS/JS behavior was inferred from inaccessible preview files. No tests were run using injected or simulated implementations.

## Required retest

Serve the complete working repository locally when an environment with server access is available, directly load `/use-case/bowling-ball-game/`, and check the actual CSS/JS requests. If the factory preview is the delivery target, make its asset loading work too. Retest the four findings above, compare lane dimensions with the previous version at both viewport sizes, exercise the full game, scoring cases, lockouts, reset, keyboard focus, offline behavior, and asset/console errors. Do not treat this report as a pass for unobserved core flows.
