---
name: map-rebuild-design
description: Scene Maker "rebuild" (2026-11-18/19): the DM can put ANY map back as it started; where starts live, the decisions, and Dustin's "words and map agree" rule
metadata:
  type: project
  modified: 2026-11-19T06:18:23.706Z
---

**Dustin (2026-11-19):** the DM refused to rebuild the tutorial map; "he should be able to rebuild ANY map". Then, about
a crowd the DM described but never put on the map: "i mean it can add in tokens and descriptions it wants", "its not
black and white", "it should be roleplaying". The trouble is words and map disagreeing, not improvising.

**Built in the repo** (threads "Fix the DM's tutorial map rebuild", then "Finish the map rebuild in the repo"; commits
47c5d53, 32f1c70, 8c25074; handoff and PC step in project-files/briefs/handoff-map-rebuild.md). LIVE and TESTED in
Foundry 2026-11-19 on 96d68b4 (`dm-kit/build-test/map-rebuild/test-rebuild.mjs`: 24 pass, 0 fail); `seed-starts.mjs`
kept starts for 99 campaign scenes (Night of Blood checked unplayed first). Backup before:
malus-2026-11-19_012051-before-rebuild-test. Dustin OK'd deleting the five "zz Rebuild test" scenes (`--cleanup`).
- `rebuild {scene?, party?: "start", keep?, scenes?, undo?, full?, op?: "list"}` in scene-maker.js; allowed in play,
  refused while a fight runs on the map.
- A map's **start** = JSON copy of the scene at `Data/worlds/malus/scene-starts/<scene id>.json` (world folder, so
  Start Malus backs it up; never in the repo). open, make, build, journey and town keep it by themselves for a NEW map.
  Order: kept start, else the compendium it came from (never for a Scene Maker copy), else its builder macro with
  `full: true` after a yes.
- A rebuild saves the map as it is to `<id>.before.json` (undo), deletes and remakes the scene under the SAME id
  (fog and combats go with it). Stays as now: players' tokens (unless `party: "start"`), name/folder/owners/flags, a
  place's light for the hour, journey/town pins and marker, DM Helper watch areas. Non-player tokens go back to the
  start; ones added since are taken off and listed.
- **Words and map agree** is in the DM kit CLAUDE.md (Scene Maker section) and the sandbox's SANDBOX.md: describing
  people establishes them; when words put people where players could point at them, `cast` them visible in the same
  reply at that spot with a label; read `where` before saying where someone stands; never "only in the description".
  Map TOOLS still never place NPCs by themselves.

Related: [[map-maker-design]], [[sandbox-design]], [[github-repo]]

From the index (2026-11-19): LIVE and TESTED 24/24 on 96d68b4, 99 scene starts seeded. DM IMPROV (Dustin, 2026-11-18): the DM MAY add tokens and descriptions as it roleplays ("its not black and white", "it should be roleplaying"); story and map must agree; map TOOLS still never auto-place NPCs.
