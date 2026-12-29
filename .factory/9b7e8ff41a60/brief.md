# Triage Brief — Issue #51

- **Source issue:** https://github.com/tvriesde/dark-factory/issues/51
- **Use case:** `use-case/bowling-ball-game/`
- **Classification:** Update. This issue describes the existing bowling game workflow, not a distinct static page. The directory already contains the bowling game implementation and requirements.
- **Request summary:** Correct pinfall so a throw can knock down only the pins it hits rather than always producing a strike; animate pins as they fall.
- **Constraints:** Keep this as a static, self-contained HTML/CSS/JavaScript use case, consistent with `use-case/README.md`; no build step, backend, network dependency, or real user data.
- **Assumptions:** “Cones” refers to the game's bowling pins. Follow standard bowling gameplay and preserve the existing game's scoring, frame, player, and control behavior except where needed for individual pin collisions and falling animation. The expected interaction/physics fidelity can be clarified by the specialists against the existing implementation and criteria.
- **Reviews requested:** None. The optional maintainer-approval and verified-Figma gates are unchecked.
- **Maintainer decisions:** None needed for intake; no comments on issue #51.
- **Open PR check:** No open pull request matching issue #51 was found.
- **Next action:** Business analysis updates the bowling use case requirements for individual pinfall and animated pin drops, then proceeds through the normal workflow.
