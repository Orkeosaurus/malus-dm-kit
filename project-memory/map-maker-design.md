---
name: map-maker-design
description: "Scene Maker macro (places on the fly) installed, Foundry-tested and fixed 2026-11-18 (two rounds); Racooze on, ways in for all maps, daylight, labels, roofs"
metadata:
  node_type: memory
  type: project
  originSessionId: 75633313-b20f-4b91-9bb4-ccfb5659feb3
  modified: 2026-11-18T06:02:46.463Z
---

Installed 2026-11-18 ~00:00 local from build-test\scene-maker-drop (brief briefs/dm-map-maker.md); round-2 fixes 00:35-01:05
local. Macro "Scene Maker" (AwL6xywZaLN8CSMs, no folder) is a loader for Data\worlds\malus\dm-helper\scene-maker.js; source
Malus DM\foundry\scene-maker.js, map-catalogue.json, prop-library.json (drop's new\ holds the same; *.orig.bak = original drop).
Backups: Backups\pre-scene-maker-2026-11-18 and pre-scene-maker-fixes2-2026-11-18; CLAUDE.md .pre-scenemaker.bak / .pre-scenemaker2.bak.
DM kit: section "Places on the fly (Scene Maker)" plus two bullets (no map features before find/open; generic foes = Core "Human" + label).
Reports: results\REPORT.md, racooze\REPORT-racooze.md, round2\REPORT-round2.md; diffs results\fixes.diff and fixes2.diff.
Repo pushed (e8b3541). Pictures: drop's shots\ (git-ignored, JPEG < 1 MB) and J:\warhammer fantasy roleplay\scene-maker-shots (originals).

**Why:** Dustin wants the DM to put maps, foes, journeys and towns on the table during play.
**How to apply:**
- Racooze's Free Battlemaps ON in Malus since 2026-11-18 05:13 UTC (Dustin's own typed yes; a relayed yes was refused by the permission check). Its pack stores tile x/y as top-left though stamped 14.370; `open` now shifts each tile by half its size for packages in TOP_LEFT_TILE_PACKAGES and hides the racooze-sign tile.
- All 61 battle maps have a checked way in (39 given ways_in/spots by eye in round 2; 22 fine with the macro's guess). New maps added to the catalogue need the same look (shots with marks: the sweep-shots/wayin-marks scripts pattern).
- Outdoor copies: globalLight on with darkness max 0.25 (day only); dawn/dusk/night stay dark. Checked from the player login.
- Pin labels are map-kit banners; built roofs stretch each row by the texture's transparent bottom margin (tile 69, slate/moss 45, thatch 2 of 800 px).
- v14: only tokens have `level`; tiles/drawings/notes/lights/walls have `levels` (set), so `level` there is dropped silently.
- execute-macro args become variables: `break` (reserved word) can never be passed; build uses `in_break`. `mood: null` = no sound.
- Scene soundscapes play on the Gamemaster window (sound unlocked): activating a scene with a bound mood restarts it; at night use mood: null and stop it after (journey show binds "road").
- Ninjo bridge was connected through the Gamemaster window (get-scene-image canvas mode needs that window to view the scene); headless Claude canvas extract returns blank, CDP screenshots of the Claude page work.
- warhammer-lib logs "Error setting keepId" on each bestiary import (harmless; don't pass options to fromCompendium or it forces keepId).
- Nothing from the tests is left in the world; the macro and files stay installed.
See [[foundry-bridge-quirks]], [[video-drop-install]], [[github-repo]].
