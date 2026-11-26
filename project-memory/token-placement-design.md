---
name: token-placement-design
description: Better token and prop placement on any map (2026-11-19): Dustin's answers, the design, brief location, build status
metadata:
  type: project
  modified: 2026-11-26T10:05:00.000Z
---

Thread "Improve token placement on maps" (design on Fable, 2026-11-19). Dustin: "i can see we still need to
improve token placement". Triggers: sandbox hub (two horses on the hitching rails outside the stable, the notice
board tile across the stable wall, NPCs at guessed pixel coordinates in dm-kit/sandbox/start/start.json) and the DM
putting Nils in the wrong spot in the tutorial.

**Cause found in the code:** scene-maker.js `spots()` checks only walls and other tokens; nothing painted in a map
picture is known; map-catalogue.json has 0 to 3 named spots a map (31 of 70 have none); sandbox.js and the DM's
`manage-actors` / `move-token` use raw coordinates with no check at all. Made maps keep one spot a room and the
names of the furniture, not where it stands.

**Round 1: Dustin answered "recommended" to all seven (2026-11-19 09:23 UTC). Don't re-ask:**
1. One way to place: all placing and moving of NPC tokens goes through the Scene Maker by named spot (DM in play
   and setup scripts); raw coordinates are a last resort.
2. Ready maps are MARKED once by Claude looking at each (areas: bar, behind the bar, tables, hearth, stalls, yard,
   beds, and furniture nobody can stand on), new maps when added; not a picture look every time in play. Maps the
   Scene Maker draws know their own furniture.
3. Roles (barkeep, guard, patron, horse, stablehand, merchant, sleeper) pick a fitting spot; the DM can name a
   spot instead. It decides WHERE only, never WHO: the rule that tools never add NPCs by themselves stays.
4. Map lacks the spot (no bar, stalls full): place on the nearest sensible open floor and tell the DM plainly where.
5. Code checks every placement and answers in words; a picture check (get-scene-image) only in prep, setup
   scripts, tests, and when someone says a token looks wrong. Not after every placement in play.
6. A "check this map" action lists tokens on walls, furniture, each other or off the map and moves NPCs when the
   DM asks; it NEVER moves a player's token.
7. Props get the same checks; wall things (notice board) snap flat against the nearest wall. Same build.

**Round 2: "recommended" to all six (2026-11-19 09:28 UTC). Don't re-ask:** (1) `at: "out of sight"` picks a
spot the PCs can't see; (2) neutral groups spread through the named area, foes stay together; (3) a moved NPC
token walks a route round walls and through open doors, no way through is said plainly, the DM may force it;
(4) the DM can name a spot in play and reuse the name, kept with the place; (5) one check over every scene with
tokens as a REPORT for Dustin, nothing in a book scene moved without his yes; (6) mark the maps in use first (the
sandbox inn, seven-rays-inn), ship, then the other 69 ready maps, book scenes when the campaign nears them.

**Brief READY TO BUILD: project-files/briefs/token-placement.md** (repo; spec issue #2). Design in short: a pure engine
`dm-kit/foundry/placement.js` (free point, rooms by flood fill, route, unseen, wall snap, findings; node tests),
`marks` on a map (rooms, solid, areas, spots with kinds) in map-catalogue.json or written by make/build,
`placement-roles.json`, Scene Maker `cast` with role and richer `at`, new `move`, `spot`, `check`, a fuller
`where`, checked `dress` with wall mounting; the sandbox start placed by names; DM guide: cast and move, raw
tools last resort. Marking job: the PC exports pictures with walls and a pixel grid, Claude marks, the PC draws a
proof sheet, Claude looks again. Build 1 = engine + hub map; Build 2 = other maps + the report.
Painted figures count as taken (Dustin's picture, 2026-11-19 09:43: the inn's pen has horses painted in most
stalls and the two horse tokens stood outside its wall): marks make them solids, only an empty stall is a spot,
else the open ground inside the pen. Mine, not Dustin's: tokens are not turned to face (portraits). Night of Blood is left out (being deleted).
BUILD 1 BUILT 2026-11-26 (cloud, branch claude/project-thread-ewb5oa), PC step owed: [[token-placement-build]].

Related: [[map-maker-design]], [[map-rebuild-design]], [[sandbox-design]], [[dungeon-maker-design]]
