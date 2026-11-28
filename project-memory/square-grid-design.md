---
name: square-grid-design
description: Design thread "Put square grids back on maps" (2026-11-28, Fable): what Dustin asked, what was found, round 1 questions asked, no brief yet; the gridless rule is NOT changed until he answers
metadata:
  type: project
  modified: 2026-11-28T07:06:29.517Z
---

Thread "Put square grids back on maps" (design, Fable high). Dustin 2026-11-28 ~2:00 AM ET: "turn the map back into
squares"; asked "every map or one?", he answered "grid". Read as: square grids on the maps, replacing the 11-12
gridless rule. **State: round 1 (seven questions, each with a recc) asked 2026-11-28 ~2:15 AM ET, waiting for
Dustin. Nothing built. The MEMORY.md line "Maps are GRIDLESS" and the project instructions stay as they are until
he answers; then change memory and tell the coordinator so the project instructions change too.**
Brief will be `project-files/briefs/square-grid.md` (not written yet).

**Round 1 asked (my recc in brackets):** 1 which maps (every map tokens stand and fight on; travel maps in miles,
the 4 town maps and the GM screen stay gridless); 2 square size (2 yd, scale unchanged); 3 diagonals (system
default, every second diagonal costs two); 4 line look (ready maps take back their maker's own grid look, built
maps thin faint lines); 5 maps already in the world (switch all in one pass after a backup, tokens to the nearest
free square); 6 DM-moved tokens snap to squares, props stay free; 7 queue place (next, ahead of timeline B2, #77,
#80, #81).

**Found (read 2026-11-28):**
- WFRP4e 10.1.2 `system.json` on the PC: `grid: { distance: 2, units: "yd", type: 1 (square), diagonals: 4 }`.
  4 = Foundry's ALTERNATING_1 (first diagonal 1 square, second 2). So 2-yard squares are the system's own default.
- Ready maps kept their pack's own pixel square size (50 to 256 px) and grid look when Scene Maker copied them; only
  `grid.type` was set to GRIDLESS. Switching the type back puts the maker's squares back on the art.
- Where gridless is set in code: `dm-kit/foundry/scene-maker.js` (built rooms/yards ~1088, dungeons/terrain ~1247,
  ready map copy ~1564, restore-from-pack ~1348, region maps ~563 which stay gridless),
  `malus-narrator/travel.js` (miles maps, stay gridless). Constants that assume 100 px = 2 yd whatever the scene:
  `watch.js` and `log.js` YARDS_PER_PX, `npc-rules.js` PX_PER_YARD = 50, `dm-helper.js` YD (ready maps run 50 to
  256 px a square, so these are worth a look in the build).
- Catalogue (`map-catalogue.json`): 61 battle, 12 region, 4 town maps. Two EiS fan maps (docks, tourney-field) have
  a second "gridless" art variant.
- Weapon ranges #81 was designed for gridless (rings, band-gap fix). On a square grid the system measures whole
  squares (2 yd steps), so the band gap cannot be hit; read from code, not seen on the PC. The #81 brief needs an
  amendment for squares before it is built.
- Engaged reach (2 yd between token edges) is unchanged: neighbouring squares, diagonals too, are in reach.
- Token placement (#2) and NPC movement (#24) place and walk in free pixels; with squares they should end on square
  centres, and Walk/Run are counted in squares.

Related: [[weapon-ranges-design]], [[token-placement-build-2]], [[npc-build-2-state]], [[map-maker-design]],
[[build-queue]]
