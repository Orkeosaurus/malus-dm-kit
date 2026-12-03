---
name: square-grid-design
description: Maps go back to a square grid, 2 yards a square (Dustin 2026-11-28, seven answers "recc"); spec #83 BUILT and pushed 879cbe9 (2026-11-30), PC step running; what stays gridless; key facts
metadata:
  type: project
---

Thread "Put square grids back on maps" (design, Fable high). Dustin 2026-11-28 1:59 AM ET: "turn the map back into
squares"; asked "every map or one?", he answered "grid". **BUILT 2026-11-30 (thread "Build square grids on battle maps"), pushed 879cbe9; PC step (test-square-grid.mjs --probe, --dry, --run, checks) started 11-30. Brief:
`project-files/briefs/square-grid.md`, spec issue #83 (ready-for-agent), queued next after the builds in flight
([[build-queue]]).** Build = Opus cloud thread + PC step. Until it is built the maps in the world are still gridless.
Project instructions changed by the coordinator 11-28 (repo copy a25f7a6). Design thread resolved on his "ok" 11-28.

**Dustin's seven answers (2026-11-28, 2:13 AM ET, "recc" to all; do not re-ask):**
1. Squares on every map tokens stand and fight on (ready battle maps, built rooms and yards, dungeons and other
   made places, the sandbox, adventure maps). Journey maps in miles, the 4 town maps and the GM screen stay gridless.
2. One square = 2 yards, the scale the maps already have; nothing rescaled; Move 4 walks 4 squares, runs 8.
3. Diagonals: the WFRP4e system's default, every second diagonal step costs two squares (`core.gridDiagonals` 4).
4. Ready maps take back their maker's own squares; maps the DM builds get thin, faint dark lines.
5. Maps already in the world: all in one pass after a backup, tokens to the nearest free square (dry run, undo).
6. People the DM places, NPCs walking, hirelings following end on squares; Walk and Run counted in squares; props
   stay where they fit.
7. Next in line, ahead of timeline B2, #77, #80, #81 (and #82).
Told, not asked: weapon ranges #81 keeps his nine answers and its brief is gone over for squares after this build;
Engaged works the same; the DM still speaks in yards.

**Reach on squares (brief part G, added 11-28 on a note from the Engaged design thread):** on a square scene in
reach = a neighbouring square, corners included; gridless keeps 2 yd. This build does it, so the Engaged build skips it.

**Key facts (detail in the brief):** WFRP4e 10.1.2 system.json default grid is square, 2 yd, diagonals 4
(ALTERNATING_1). Foundry 14.370 pads gridless and square scenes the same way, so switching `grid.type` moves nothing.
Ready maps kept their pack's pixel square size (50 to 256 px) and line look; only the type was changed.

Related: [[weapon-ranges-design]], [[token-placement-build-2]], [[npc-build-2-state]], [[map-maker-design]]

**The build (2026-11-30):** Scene Maker action `squares {dry, undo, scene, also}` is the one-time pass (PC step only,
not for play); undo record in each scene's flag `world.squaresBefore`. Placement engine snaps when the map has
`grid: {square: true}` (lines cross at the canvas corner); on squares a token keeps 0.7 of its half width off walls
(hand-drawn walls sit near the lines). Reach on squares is judged on the squares the tokens stand on.

**PASSED, LIVE 2026-12-03** (879cbe9, d03e05c, test fixes to 165dc52). The pass ran once: 79 maps squared, 23 tokens
nudged under 3 yd onto squares; each scene's `world.squaresBefore` flag lets `squares {undo: true, scene}` take one back.
Never run it again. Skipped by name: Bogenhafen - Carte / Map, Weissbruck - Map, Expedition Crew, Empire, First/Second
Expedition (Imperial Zoo maps the catalogue lacks), Bogenhafen - Schaffenfest (Large), Schaffenfest. Left alone: binned,
miles, town/journey maps, GM screens ("GM Screen" rules side was already square, alpha 0; players' side gridless).
Not sure, left alone (Dustin may look): Middenheim (25 yd a square), The Golden Trout (1 yd a square), "Foundry Virtual
Tabletop" (no units). Backups malus-world-change\malus-20261203-041924 (before the pass). Test scenes binned.
Open small point: check 8's Foundry measure of an NPC walk read null (the ruler itself passed in the probe).
