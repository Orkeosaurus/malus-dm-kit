---
name: dungeon-survey
description: "Cave/dungeon art survey + code-drawn cave probes for the Scene Maker's next step (2026-11-18): what art exists, what is missing, v14 API facts and timings"
metadata:
  node_type: memory
  type: project
  originSessionId: a72913d5-aa7b-4683-853f-055f5c3f2103
  modified: 2026-11-18T06:48:17.225Z
---

2026-11-18 ~01:30 local: read-only survey and two Foundry probes for the coordinator's design of "Scene Maker makes caves/dungeons from scratch". Results: Malus DM\build-test\scene-maker-drop\results\dungeon-survey\ (survey.md, survey.json incl. probe results, scripts\), contact sheets and probe shots in ..\shots\dungeon-survey\ (git-ignored).

- Local art: 7 tiling FA textures (cobble, flat stone, plank, hay), core ui/tiles fire/vines/ice, Monk's Enhanced Journal granite/marble (tile). Foundry core ships 30 FA doors in canvas/doors (stone doors, 2 portcullises). Bloodsplats bones/corpses/scorch; JB2A braziers, flames, fog, webs, traps, lava. MISSING: any cave floor/rock/dirt/water texture, cave or stone dungeon walls, pillars, coffins, altars, statues, mushrooms, crystals, mine pieces, ladders, bridges, wall torches.
- fa-free (71 files) came from Malus DM\foundry\fa-fetch-tutorial.py (FA public bucket). FA Nexus 0.6.2 is enabled but free tier only: Building tool, Paths, texture painting are Pro (not unlocked). No dungeon generator module installed.
- Probe 1 worked: OffscreenCanvas 4000x3000 + Path2D clip + createPattern (scale 0.5, FA is 200 px/sq) + convertToBlob webp + FilePicker.implementation.upload: ~1.2 s, 415 KB. Marching squares + Douglas-Peucker gave 222 walls on the drawn edge. File left at worlds/malus/scene-maker/probe/probe-cave.webp (+ identical probe-cave-bridge.webp, + orphan thumb assets/scenes/thumb-ZrxjAB4R-KJLm38YPmBPnA.webp).
- Probe 2: 300 walls in one createEmbeddedDocuments 260 ms, 60 tiles 168 ms. Textured polygon Drawing (fillType 2) shows to players, under tokens, but its texture can't be scaled.
- v14 facts: scene background is levels[0].background {src, color}; Scene.create backgroundColor is ignored (level color #999999 shows). Actor.create(data, {skipItems: true}) skips WFRP4e's Add Basic Skills dialog. A player sees through a token whose actor they OBSERVE.

- 2026-11-18 ~06:30-07:00 UTC (Dustin's own "Yes, fetch the free art"): Malus DM\foundry\fa-fetch-dungeon.py fetched 5,248 FA FREE files (375.6 MB, sha256-checked, 0 failed) into Data\assets\fa-free (FA layout; now 5,313 files, 378 MB). Its file list is FA's public FA Nexus manifest (n8n.../foundry-nexus-assets-update-v2 -> manifests_v2 .json.br; 148,716 free / 20,842 premium items, each tagged tier). Report: results\dungeon-survey\fa-fetch.md + fa-fetch.json (file, squares, fa_grid, px, tiles, sheet/cell); 64 sheets shots\dungeon-survey\fetched-*.jpg. Textures are .jpg (FA's "webp" source ext is .jpg for textures), pieces .webp; FA = 200 px/square. Cave walls in free = 4x1/4x2 edge strips (Elevation/Cliff_Paths, class "path"). MISSING in FA free: all snow/ice/frozen ground, snowy roofs, snowy trees (Arctic biome is premium only); no log-cabin walls, onion domes or flowing-water texture at all, even premium. Dustin (06:17 UTC): a Kislev town should have snow on the ground and be more Slavic in style. Dustin 06:43-06:44 UTC, about something shown in the project thread (not the FA sheets): "they look kind of mid", "theyre too linear", "no the textures are fine", "they dont feel lived in", "think about the functionality, what are they servicing?", so the textures are OK. The complaint is that the layouts are too linear and don't feel lived in. Design each place from its purpose (what it is for, who uses it, how they move through it) rather than as a corridor of rooms. Example (06:46 UTC): "a dwarf hold would have to have very wide rooms as well ... because the dwarfs live in it" (a home for a whole people: halls, homes, workshops, stores, not a corridor of chambers).

**Why:** feeds the dungeon/cave design brief (briefs/ in project files).
**How to apply:** reuse the scripts in results\dungeon-survey\scripts; see [[map-maker-design]], [[foundry-bridge-quirks]].
