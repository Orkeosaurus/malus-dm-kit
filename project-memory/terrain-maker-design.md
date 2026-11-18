---
name: terrain-maker-design
description: Scene Maker build 5 (2026-11-18): build-4 fixes plus ground with levels (plains, hills, pass, mountainside, wastes) and the chaos wastes land; state and next steps
metadata:
  type: project
---

Thread "Let the DM make maps on the fly"; follows [[dungeon-maker-design]]. Dustin (2026-11-18 13:39) "fix" the build 4 test
findings; (13:43) "procedural plains, hilly terrain (like mountain passes, mountainous terrain, etc) chaos wastes".

**Built in the cloud, branch cloud/dungeon-maker-b5 (5cb71b6), install notes builds/dungeon-maker/install-build5.md.
RC install started 14:10 UTC.** Preview sheet: /mnt/project-files/previews/b5-ground-and-fixes.jpg.
- Fixes: drawArt "long" sizing + min size (ore, candles, chest, rack, banner min 1.8 sq); closed tents get ring walls;
  open stores = FA tarp awning on posts (art key `awning`, code fallback); mill on a river bank with a code water wheel;
  code reeds on banks (no reed art); "ruined tower" = broken ring of wall.
- Ground with levels: `terrain` in a kind (terrainOf in outdoor.js): height field cut by share (`split`), majority filter,
  small scraps merged, marching-squares contours (resample 0.9 + Chaikin 3). Each point cliff or slope (noise `cliffs`,
  slope near roads, cliff where 2 levels drop, pit rims sheer); flood fill from the way in opens a ramp through cliffs
  until every big piece is reachable. Cliff = walls move-blocking, sight/light/sound open ("Climb test" in words).
  Painted with FA Elevation strips (Cliff_Paths 800x400, Ridge_and_Slope_Paths) laid by slices along the curve,
  high side = image top = left of the line; ends fade. Hill-shade from blurred levels; rock `upperGround` (Cave_Floor_01_A);
  boulders (piece `boulder`, hexagon walls block all), long grass patches, scree, rock spurs (wastes).
- Kinds: plains (2 levels, slopes only), hills (3 levels, grassy cliffs 25%), pass (valley road, 72% cliffs, mountains),
  mountainside (zigzag track, 5 levels), wastes (craters, chasm 60%, chaos wastes land). Land "chaos wastes"
  (aliases chaos/the wastes): cracked dirt, bones, spiked cliffs, bare trees, tint; looks only (no owned book describes it).
- Kinds may set a default `land`. Sweep: 972 makes, 0 errors.
- device_stage_files can't stage files nested more than 7 folders below a connected folder (FA grass overlays,
  awnings, skeletons, most boulders): those are used on the PC but not seen in cloud previews.

**Open:** results of the PC test; Dustin's choice on leather tents for orcs (hide domes kept by default); resolving the thread is his call.
