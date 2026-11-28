---
name: square-grid-design
description: Design thread "Put square grids back on maps" (2026-11-28, Fable): what Dustin asked, round 1 asked and not yet answered, draft brief, key facts; the gridless rule is NOT changed until he answers
metadata:
  type: project
---

Thread "Put square grids back on maps" (design, Fable high). Dustin 2026-11-28 ~2:00 AM ET: "turn the map back into
squares"; asked "every map or one?", he answered "grid". Read as: square grids on the maps, replacing the 11-12
gridless rule. **State: round 1 (seven questions, each with a recc) asked 2026-11-28 ~2:15 AM ET, waiting for
Dustin. Nothing built. The MEMORY.md line "Maps are GRIDLESS" and the project instructions stay as they are until
he answers; then change memory and tell the coordinator so the project instructions change too.**
**Draft brief: `project-files/briefs/square-grid.md` (marked DRAFT; its Decisions are my reccs, not his words yet).**
When he answers: put his answers in, drop DRAFT, file the spec issue, add it to [[build-queue]].

**Round 1 (my recc in brackets):** 1 which maps (every map tokens stand and fight on; journey maps in miles, the 4
town maps and the GM screen stay gridless); 2 square size (2 yd, scale unchanged); 3 diagonals (system default,
every second diagonal costs two); 4 lines (ready maps take back their maker's own grid look, built maps thin faint
lines); 5 maps already in the world (all in one pass after a backup, tokens to the nearest free square); 6 DM-moved
tokens snap, props stay free; 7 queue (next, ahead of timeline B2, #77, #80, #81).

**Key facts (detail in the brief):** WFRP4e 10.1.2 system.json default grid is square, 2 yd, diagonals 4
(ALTERNATING_1); the world setting is `core.gridDiagonals`. Foundry 14.370 pads gridless and square scenes the same
way, so switching `grid.type` moves nothing. Ready maps kept their pack's pixel square size and line look; only the
type was changed. Weapon ranges #81's brief already carries a recheck note for squares. Engaged reach is unchanged.

Related: [[weapon-ranges-design]], [[token-placement-build-2]], [[npc-build-2-state]], [[map-maker-design]]
