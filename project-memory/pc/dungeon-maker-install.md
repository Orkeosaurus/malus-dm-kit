---
name: dungeon-maker-install
description: "Scene Maker make/light/theme (dungeon maker) built, tested and pushed 2026-11-18 (27f0257); test results, oddities, CLAUDE.md text NOT applied (permission check refused)"
metadata:
  node_type: memory
  type: project
  originSessionId: e3bce603-7174-4d1d-8c3c-f3cce13e8e6f
  modified: 2026-11-18T07:38:52.807Z
---

2026-11-18 ~02:20-02:45 local, coordinator brief project-files/briefs/dm-dungeon-maker.md (branch cloud/dungeon-maker).
Live kit: dm-kit\foundry\scene-maker.js patched by apply_make.py (backup scene-maker.js.pre-make.bak), plus
scene-maker-dungeon.js and scene-maker-themes.json, both in tools\deploy-map.json and deployed to Data\worlds\malus\dm-helper.
Commit 27f0257 on main, pushed. Shots: Malus DM\build-test\dungeon-maker-shots\ (git-ignored, added to .gitignore).

- FA art fix: themes named Rock/Rock_A_Dark.jpg and Cave/Cave_Floor_A.jpg under !Core_Settlements, which don't exist; replaced
  with Mountain/!Wilderness/Textures/Rock/Rock_Texture_E_01.jpg and .../Cave_Floor_01_A.jpg (both copies of the json).
- Tests (all from the Claude login via CDP 9333): dwarf hold large 2.5 s 1170 KB, skaven burrow 2.5 s 345 KB, vampire crypt
  2.3 s 423 KB, improvised cave 1.9 s 2083 KB (FA art). Longest main-thread freeze 0.26-0.58 s. Walls/doors match the
  pictures; darkness 1, no global light, vision on, grid = px per square. Arrival at way in OK; lantern 20 yd; player view dark except lantern.
- Oddities: drawn "braziers" in rooms not marked brazier-lit glow in the picture but get no light (hold gate, one in the hall);
  a room given no `use` ("bone niche") gets store dressing (sacks, barrels, shelves); answer wording "cave by natural";
  `cast {at: room}` not tested.
- CLAUDE.md: the coordinator's later addition (rows + bullets from project-files/builds/dungeon-maker/dm-kit-make-section.md)
  was REFUSED by the permission check; CLAUDE.md untouched, left for Dustin. "No dead air" bullet still says no map = words.

- Round 2 (~02:50 local, commit ea24465, branch 745c586, update_make_section.py): lights on every fire, cold fires in unlit
  places, longest word picks furniture (bone niche -> coffins, urns), "dungeon made by dwarf"/"natural cave", cave rockDarken 0.6
  (rock brightness 58 -> 35), 24-hour login message. cast {at: "forge"} put 2 hidden Goblins in the room. Left in the world:
  actor "Goblin" (geJS842dliM4uwXM) and new Actor folder "Places: cast", made by that cast (not on the may-delete list).
  Still open: candle stands are drawn lit but are not fire pieces (PIECES.candles has no fire: true), so no light of their own.

**Why:** Dustin wants the DM to draw caves, burrows and crypts on the fly.
**How to apply:** see [[foundry-bridge-quirks]] for the 24-hour session limit that breaks make's upload; [[map-maker-design]].
