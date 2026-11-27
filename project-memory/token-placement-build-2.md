---
name: token-placement-build-2
description: Token placement Build 2 (#2), 2026-11-27: every ready map marked, the shift taken out, floors/night pictures with own marks; PC step queued
metadata:
  type: project
  modified: 2026-11-27T13:15:01.436Z
---

Thread "Build token placement Build 2" (Opus, 2026-11-27, Dustin "work on the open ones"). Brief
project-files/briefs/token-placement.md ("Build 2"). Build 1: [[token-placement-build]].

**State 2026-11-27 13:15 UTC: committed f4e72f8 on branch claude/project-thread-fy6gt4, NOT on main.** The
coordinator holds the PC (effects Build 2 and NPC movement Build 2 go first); push to main only on the
coordinator's go, then the PC step at once: `node dm-kit/build-test/token-placement/test-build2.mjs`
(players out; it backs the world up; `--cleanup` bins the "zz Marks ..." scenes after Dustin's OK).
Rebase first: NPC movement B2 may touch scene-maker.js / placement.js.

**Built:**
- All 61 ready battle maps and their 10 other-picture floors / night pictures marked in map-catalogue.json
  (rooms, areas, solids, spots with kinds and seats, ways in), each proof sheet looked at.
- Plans drawn beside a ground floor (upper floors, cellars on one picture): a slit polygon solid "beside the
  ..." plus an area "upstairs" / "down in the cellar".
- The seven-rays-inn shift [64, 4] was WRONG and is gone: v14 draws the picture at the scene rect of the
  scene's own grid, so pack walls already sit on the art. Hub walls on the PC are still +64,+4 until the
  sandbox is rebuilt (the PC test does it); start.json door marks moved back to the pack's.
- placement.js: shut regions (no door, no edge) get nobody unless named; bigOrder/middleOf for "biggest";
  "none big enough" note for a 2-square horse and 1-square stalls (the keep).
- scene-maker.js floorView/pictureView: a floor or night picture with its own marks is read by them (scene
  flag floor + source); check_malus is_marked per floor.
- tools/marks/ (foundry_pack.py, sheet.py, try-marks.mjs, catalogue.py) and tools/test/map-marks.test.mjs.
  Pictures, sheets, pack scene data stay out of the repo (map art).

**R2-5 report for Dustin:** the PC test prints check {all: true} for the campaign as counts per scene only
(no token names: book scenes, spoilers). Nothing in a book scene is moved without his yes.

**Known, not a marks issue:** a second horse may land indoors when the way-in ground is crowded.
