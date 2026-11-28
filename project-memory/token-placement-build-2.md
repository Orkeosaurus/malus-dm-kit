---
name: token-placement-build-2
description: Token placement Build 2 (#2), map marks on every ready map and the painted-wall flag: PASSED and LIVE 2026-11-28 at cc667d2
metadata:
  type: project
  modified: 2026-11-28T06:35:39.152Z
---

Thread "Build token placement Build 2" (Opus, 2026-11-27, Dustin "work on the open ones"). Brief
project-files/briefs/token-placement.md ("Build 2"). Build 1: [[token-placement-build]].

**PASSED and LIVE 2026-11-28 at cc667d2** (ee20102 + the keep fix). First PC step failed only the keep (2x2 horses
across stone walls painted on the art; the pack scene has 0 walls); the second passed every check and the keep, barge
and hub pictures by eye. The 8 "zz Marks ..." test scenes were binned 11-28 on Dustin's "Bin them now" (backup
malus-20261128-065633). Thread closed on his word ("ok", 2026-11-28). Small things seen, not faults: a 2-square horse in the keep lies across two
one-square stalls and its note says both "in west stall 2" and "none big enough"; sandbox build lines say "put at at".

**Built:**
- All 61 ready battle maps and their 10 other-picture floors / night pictures marked in map-catalogue.json
  (rooms, areas, solids, spots with kinds and seats, ways in), each proof sheet looked at.
- Painted walls on a scene with no Foundry walls: a solid with `"wall": true` (kept clear like a wall, even for
  seats/beds; check says "on a wall"; makes no room, leave gaps for doorways). Done on the keep and the
  river-barge deckhouse (day + night). Other wall-less maps (great-taproom, tourney, quay, roads...) need none.
- A token bigger than a square stands in an area with its body inside it (placement.js standsIn, rim 0.4 r).
- Plans drawn beside a ground floor: a slit polygon solid "beside the ..." plus an area "upstairs".
- The seven-rays-inn shift [64, 4] was WRONG and is gone (v14 draws the picture at the scene rect).
- placement.js: shut regions get nobody unless named; "none big enough" note; scene-maker.js floorView/pictureView.
- tools/marks/ (foundry_pack.py, sheet.py, try-marks.mjs, catalogue.py; map spots outside marks are edited by
  hand) and tools/test/map-marks.test.mjs. Pictures, sheets, pack scene data stay out of the repo (map art).

**R2-5 report for Dustin (both PC runs the same, counts only, no token names):** Expedition Crew: 6 tokens, 6 off the map,
not marked; the zz/(bin) test scenes clean. Nothing in a book scene is moved without his yes.

**Collision (11-28):** both PC runs began with "Sandbox setup build", which DELETES (not bins) every sandbox-flagged
scene and actor, so NPC movement B2's "zz Movement test" scene and "zz Hand" (awaiting Dustin's cleanup OK) went at
~06:09Z. Backup before it: malus-20261128-060900. Told the coordinator, offered a restore into the Build bin and a
sandbox-build guard against other builds' test docs. A test that rebuilds the sandbox must first look for them.

**Known, not a marks issue:** a second horse may land indoors when the way-in ground is crowded.
