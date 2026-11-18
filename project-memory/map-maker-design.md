---
name: map-maker-design
description: "Let the DM make maps on the fly" (2026-11-18): Dustin's seven answers, the Scene Maker design, brief location, what the PC already has for maps, build status
metadata:
  type: project
  modified: 2026-11-18T04:13:23.869Z
---

Thread "Let the DM make maps on the fly" (2026-11-18; design on Fable, build on Opus). Dustin:
"maps and enemies and take us to towns etc etc". Brief READY:
**/mnt/project-files/briefs/dm-map-maker.md** (copy in the repo folder on the PC).

**Dustin answered "recommended" to all seven (2026-11-18 04:08 UTC). Don't re-ask:**
1. A map goes up only when positions matter; the rest is words or the journey map.
2. Sources in order: the book's own map at that real place; the closest ready map COPIED and
   renamed; a plain one from Forgotten Adventures pieces. No AI-painted maps.
3. A ready map may go up mid-play (seconds); piece-built maps only in a break or ahead of time.
   This relaxes "No dead air" in briefs/video-findings.md (j); that thread was told.
4. One Journey scene: the owned region map plus a single party marker moved each Stage.
5. Towns: the book's town map with pins only for known places; else a ready street map.
6. Foes unchanged from the bestiaries, placed hidden; fight rule as in [[fight-sizing-design]];
   PC tokens arrive at the way in, players move themselves.
7. DM-made places kept in their own folder and reused; nothing deleted without his OK.

**Design:** a new GM macro "Scene Maker" (`Malus DM\foundry\scene-maker.js`, separate from the
DM Helper; NO delete action) with find / open / cast / reveal / journey / town / dress / build /
places / catalogue, plus `map-catalogue.json` written by looking at every ready map. Three
builds: 1 ready maps and foes; 2 journeys and towns; 3 props and piece-built rooms and yards.

**On the PC:** EiS fan maps, Racooze free scenes (summer + winter), Core region maps, 349
creatures in seven packs, FA free pack at Data\assets\fa-free.

**Status (2026-11-18 ~06:00 UTC): LIVE and tested on the PC, repo pushed.** Racooze module
(racoozes-free-battlemaps) switched ON in Malus on Dustin's typed yes (05:13). All 61 ready maps
open; open ~0.2-2 s, journey 3.8 s. Round-2 fixes: Racooze overlay tiles shifted by half size
(v14 centre origin) + RACOOZE sign tile hidden; global light on for outdoor maps by day; ways_in
and spots hand-marked in map-catalogue.json for 39 maps; dark pin banner; roof seams; build takes
`in_break: true` (`break` is reserved); `mood: null` = no sound. DM kit got two bullets (never
describe a map before find/open answers; generic foes = Core "Human" with a label). Backups:
Backups\pre-scene-maker(-fixes2)-2026-11-18, CLAUDE.md.pre-scenemaker(2).bak.
Drop with final files, fixes.diff, fixes2.diff, reports and pictures: J:\warhammer fantasy
roleplay\Malus DM\build-test\scene-maker-drop (shots are git-ignored). The PC copy is newer
than /mnt/project-files/builds/scene-maker/new/. Thread NOT resolved: ask Dustin.

**Rule (Dustin, 2026-11-18 11:06 UTC): "dont put npcs in maps unless its established by the dm".** Checked: `open` clears a copied map's tokens and places only the PCs (+ `with`); `make` places no tokens; `cast` only on the DM's call; squatters (`now:`) are traces only (bedding, fires), never tokens.

**Next phase (dungeons, caves, themes): see [[dungeon-maker-design]].**

Related: [[video-findings-design]], [[dm-doors-lights-tokens]], [[night-of-blood]]
