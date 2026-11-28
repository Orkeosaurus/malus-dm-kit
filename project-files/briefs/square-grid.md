# Brief: square grids back on the maps

Status: READY TO BUILD. Dustin answered "recc" to all seven round 1 questions (2026-11-28, 2:13 AM ET), so
every answer under "Decisions" is his decision: do not re-ask. Spec issue: #83.
Thread: "Put square grids back on maps" (design, Fable at high effort, 2026-11-28).
Asked by Dustin 2026-11-28, 1:59 AM ET: "turn the map back into squares". Asked whether he meant every map
or one, he answered "grid".
Build: an Opus cloud thread at medium effort, then the PC step (workflow rules 1, 5, 8 and 9: the build
follows the mattpocock-skills "implement" skill's steps).
It changes a standing rule: "Maps are gridless, at 2 yards per 100 px" (Dustin, 2026-11-12) is replaced by
"Maps have a square grid, 2 yards a square; journey maps, town maps and the GM screen have none" (Dustin,
2026-11-28). Project memory holds the new rule; the coordinator changes the project instructions.
Queue: next in line after the builds already in flight, ahead of world timeline Build 2 (decision 7). It
changes `scene-maker.js`, `dm-helper.js` and `dm-kit/CLAUDE.md`, which only one build at a time may hold.

## Goal

Every map that tokens stand and fight on shows squares again and tokens sit in them: one square is 2
yards, a token fills one square, a player drags from square to square and Foundry's ruler counts squares.
What the DM places and moves lands on squares too. Maps measured in miles, town maps and the GM screen
stay as they are.

## What is already there (read 2026-11-28)

- **The WFRP4e system wants squares.** `systems/wfrp4e/system.json` (10.1.2, on the PC):
  `"grid": { "distance": 2, "units": "yd", "type": 1, "diagonals": 4 }`. Type 1 is square; diagonals 4 is
  Foundry's ALTERNATING_1 (the first diagonal step costs one square, the second two, and so on). The world
  setting is `core.gridDiagonals`; Foundry reads it for every square scene
  (`client/documents/scene.mjs`, about line 430). Nobody has looked at what the Malus world holds there:
  on a gridless map it does nothing.
- **Switching the type moves nothing.** Foundry 14.370 works out a scene's padding the same way on a
  gridless and a square grid (`common/grid/gridless.mjs` line 21 and `common/grid/square.mjs` line 1352:
  both round the padding up to a whole square). So the picture, walls, lights, tiles and tokens keep
  their places when `grid.type` changes. Squares start at the canvas corner; the scene's corner is a whole
  number of squares in.
- **Ready maps kept their maker's squares.** Scene Maker's `open` copies a pack scene and changes only
  `grid.type` to gridless, `units` to yd and `distance` to 2 (`dm-kit/foundry/scene-maker.js`, about line
  1564). The pack's square size in pixels (50 to 256) and its line colour, strength and thickness are
  still on every copy. The 71 Enemy in Shadows fan maps in the world were set gridless the same way
  (2026-11-17). Switching the type back puts the maker's own squares back on the art.
- **Where gridless is set in code.** `scene-maker.js`: built rooms and yards (about 1088), dungeons,
  caves, villages and other made places (about 1247), the ready map copy (about 1564), a map put back
  from its pack (about 1348, which keeps the scene's own grid), and journey and town maps (about 563,
  which stay gridless). `malus-narrator/travel.js` (about 256, 272, 284): maps in miles, stay gridless.
- **Tokens go in by pixels.** `placeTokens` sets a token's corner from a centre point; `putToken` and
  `walkToken` use `TokenDocument#move` with waypoints in pixels. The placement engine
  (`dm-kit/foundry/placement.js`) is pure, works in scene pixels on a quarter-square mesh and returns
  centres; nothing in it knows a square from a free point. Foundry has `TokenDocument#getSnappedPosition`
  and a waypoint field `snapped` (`client/documents/token.mjs`, about lines 1109 and 2311).
- **Yards from pixels.** `npc.js` reads each scene's own scale (`grid.distance / grid.size`). Four places
  assume 100 px is 2 yards whatever the scene: `watch.js` and `log.js` (`YARDS_PER_PX`), `npc-rules.js`
  (`PX_PER_YARD = 50`, a default its callers override) and `dm-helper.js` (`YD`). Ready maps run 50 to 256
  px a square, so on those the first two and the last already give wrong yards.
- **What counts as a place map.** `isMapScene(scene)` in `scene-maker.js` is true for journey and town
  maps. The GM screen is the scene "GM Screen (player side)" with its own flag (`gm-screen.js`). The
  catalogue has 61 battle, 12 region and 4 town maps.
- **Weapon ranges (#81, queued, not built)** was written for gridless maps. Its brief already carries a
  "Recheck before building" note that points here. None of Dustin's nine answers there depends on the grid.
- **Reach and Engaged** (`npc-rules.js`, `inReach`: the gap between token edges is at most `REACH_YARDS`
  (2) + 0.05). A foe in a neighbouring square, a diagonal one too, has no gap, so it is in reach as now.
  But with 2-yard squares a foe with ONE EMPTY SQUARE between has a gap of exactly 2 yards and counts as
  in reach too: on a grid that makes reach two squares, which nobody meant (the code's own comment says
  "one square"). Found by the "Automate the Engaged status in melee" design thread, 2026-11-28. Everything
  that asks `inReach` or `MalusNPC.engagedWith` leans on it: who is still Engaged after one step back,
  when a Disengage or Flee is demanded, the "left a foe's reach" fact, the turn sheet's reach words,
  Deathblow's "another foe in reach", Shooting into Melee's list. Part G fixes it in this build.

## Decisions (Dustin, 2026-11-28, "recc" to all seven)

1. **Which maps.** Every map tokens stand and fight on: ready battle maps, rooms and yards the DM builds,
   dungeons, caves, villages and other made places, the sandbox's maps, adventure maps (Night of Blood).
   Journey maps in miles, town maps and the GM screen stay without squares.
2. **Square size.** 2 yards, the scale the maps already have. Nothing is rescaled. A token fills one
   square; Move 4 walks 4 squares and runs 8 (Core p. 165: Walk 2 x M yards, Run 4 x M).
3. **Diagonals.** The system's default, ALTERNATING_1: every second diagonal step costs two squares.
4. **The lines.** A ready map takes back its maker's own squares (the size, colour, strength and
   thickness it shipped with). A map the DM builds gets thin, faint dark lines (black, alpha 0.2,
   thickness 1).
5. **Maps already in the world.** All of them in one pass, after a world backup: everything in "Places",
   the 71 fan maps, adventure maps, the sandbox. A token standing on one moves to the centre of its
   nearest free square, a yard at most.
6. **The DM's own moves.** People the DM places, NPCs that walk and hirelings that follow all end on a
   square; Walk and Run are counted in squares. Furniture and props stay where they fit.
7. **Queue.** Next in line, ahead of world timeline Build 2, player tastes (#77), food and water (#80)
   and weapon ranges (#81). (Fallen to Chaos, #82, was queued at the end three minutes earlier, so it is
   behind this build too.)

## How it works

### A. One rule for a map's grid

`scene-maker.js` gets one small function that every scene-making path calls, so the rule lives in one
place: place maps get `type: SQUARE`, `distance: 2`, `units: "yd"` and keep their pixel size; journey and
town maps keep what they have today. The four place-map paths (built, made, ready copy, put back from the
pack) call it. A built or made map also gets decision 4's line look. `travel.js` is not touched.

### B. Maps already in the world

A Scene Maker action (the build names it; `squares` here) with `{dry: true}` and `{undo: true}`:

- Takes every scene that is a place map: grid units in yards, not `isMapScene`, not the GM screen. A scene
  the rule is unsure of (units neither yards nor miles, no Scene Maker flag and not in a module's battle
  map folder) is listed and left alone.
- For each: sets `grid.type` to square and `units`/`distance` as in A, leaving size and line look as they
  are. Then moves every token to its snapped place (`getSnappedPosition`); where that square is taken or
  not free by the placement engine's `free`, the nearest free square. Tokens go by `putToken`, so a wall
  does not stop them.
- `dry` lists each scene, what would change and how far each token would move, and changes nothing.
- Before it changes a scene it writes the old grid and every token's old place into a flag on that scene;
  `undo` puts them back. That is the way back if Dustin does not like the look.
- The PC step runs it once through the hidden Claude login, after a world backup, with no player in the
  game. It is code, not a world change file, because it needs the placement engine and Foundry's own
  snapping; the script's header says so (CLAUDE.md, "Changing the world").
- The sandbox keeps a start snapshot of its scenes (`sandbox.js`, `snapScene`). The pass refreshes it, or
  the next reset would put tokens back off their squares.

### C. New tokens and moves land on squares

- The placement engine learns the square mesh from its map data (`size` is there already; add the mesh's
  origin). On a square map every point `place`, `nearestFree`, `unseen` and a route's last point return is
  the centre of a square that `free` passes; on a gridless map nothing changes. A token wider than one
  square snaps the way Foundry snaps it (corner on a crossing). Props are not snapped.
- `placeTokens`, `putToken` and `walkToken` send snapped places, with the waypoint's `snapped` set, so
  Foundry measures the move in squares.
- NPC movement counts yards moved from the straight pixel distance (`npc.js`, about lines 216 and 662). On
  a square map it takes Foundry's own measure of the move (the `moveToken` hook's movement, or
  `measureMovementPath`), so the DM's "moved 8 yd of Walk 8" is the number the player's ruler shows.
  Reach is part G.

### D. The diagonal rule

The PC step reads `core.gridDiagonals`. If it is not 4 it is set to 4 by a short script on the hidden
login (a setting: CLAUDE.md, "Changing the world"), and the old value is written in the build's report.

### E. Yards from the scene

`watch.js`, `log.js` and `dm-helper.js` take yards per pixel from the scene (`grid.distance / grid.size`)
in place of their constants; `npc-rules.js` keeps its default for tests.

### F. The words

`dm-kit/CLAUDE.md` (the two lines that say gridless, about 1098 and 1311) and
`dm-kit/foundry/MAP-CONVENTIONS.md` say squares, 2 yards a square. The DM keeps talking in yards. The
copy of the project instructions in `project-files/workflow-rules/project-instructions.md` changes when
the coordinator has changed the real ones. Old briefs are history and stay as written.

### G. Reach on squares

On a square scene, in reach means a neighbouring square, corners included: the gap between the two
tokens' edges is under half a square. That holds for a token of any size. On a gridless scene reach stays
2 yards between edges, as now. `inReach` takes the scene's grid (type and square size) from its callers
in `npc.js`, which already hand it the scene's scale; `REACH_YARDS` stays for gridless. Nothing else in
the Engaged record changes. The Engaged status design (`briefs/engaged-status.md`, part 1) asks for the
same rule and skips it when it finds it done; Dustin was told this reading in that thread and in this one
("a foe in a neighbouring square is in reach").

## Out of scope

- Journey maps, town maps, the GM screen. Hex grids. Rescaling any map or changing its art.
- Weapon ranges (#81): its own brief and build, after this one.
- The Engaged status itself (its own design and build); only reach on squares (part G) is here.
- Fights, lights, vision and fog: none of them change.
- Snapping furniture, props, tiles, lights or walls.
- Stopping a player from holding Shift to drop a token off the squares: Foundry allows it, and so do we.

## What it touches

- `dm-kit/foundry/scene-maker.js` (shared: one build at a time), `dm-kit/foundry/placement.js`,
  `dm-kit/foundry/sandbox.js` (snapshot only), `dm-kit/foundry/dm-helper.js` (shared).
- `dm-kit/voice/foundry-module/malus-narrator/npc.js`, `npc-rules.js` (reach), `watch.js`, `log.js`.
- `dm-kit/CLAUDE.md` (shared), `dm-kit/foundry/MAP-CONVENTIONS.md`.
- Tests: `tools/test/placement.test.mjs`, `tools/test/scene-maker-place.test.mjs`, a new
  `dm-kit/build-test/square-grid/` for the PC step.
- The world: `grid.type` on every place map, token places, the `core.gridDiagonals` setting. A world
  backup first.
- Project memory (the "Maps are GRIDLESS" line) and the project instructions' Foundry build rule, both
  changed by the design thread and the coordinator, not by the build.

## How to check it worked

**In the cloud, before the push** (`node --test tools/test/*.test.mjs`, `node --check` on each changed
script):

1. Placement engine on a square map: every point from `place`, `nearestFree` and `unseen` is a square's
   centre and passes `free`; a route ends on one; a two-square token lands corner on a crossing; props are
   not moved. On a gridless map the same calls give what they give today.
2. The grid rule: place maps come out square at 2 yd with their pixel size kept; a journey or town map
   comes out as today.
3. The pass, on mock scenes: `dry` changes nothing; a run moves each token to a free square and records
   the old state; `undo` puts grid and tokens back exactly.

3a. Reach (`npc-rules.js` tests): on a square scene a foe in a neighbouring square and in a corner square
   is in reach, a foe with one empty square between is not, for one-square and two-square tokens; on a
   gridless scene 2 yards between edges is in reach and 2.2 is not, as today.

**On the PC, no player in the game, after a world backup:**

4. First, three things read from Foundry before anything is changed: `core.gridDiagonals`; what
   `TokenDocument#move` does with a snapped waypoint on a square scene (does it arrive, what distance it
   reports); `getSnappedPosition` for a one-square and a two-square token.
5. `squares {dry: true}`: the list of scenes is every place map and no journey map, town map or GM screen.
6. The real pass. Then on five ready maps of different makers (an Enemy in Shadows fan map, a Racooze
   map, a Core scene, an Imperial Zoo scene, Night of Blood's inn) a screenshot shows the squares on the
   art, lined up with its painted squares where it has them, and every token inside one square.
7. Scene Maker `open` on a ready map not yet in the world, `build` a room, `make` a dungeon: each is
   square, 2 yd; a cast of five placed by words ("behind the bar") all stand on square centres, none on a
   wall or on each other.
8. An NPC walks a route: it ends on a square, and the yards it reports match Foundry's ruler for the same
   path. Two straight squares and two diagonal ones measure 10 yards (2 + 2 + 2 + 4).
8a. In a sandbox fight an NPC that has attacked a PC is Engaged with it; the PC steps back one square
   (one empty square between them) and `MalusNPC.engagedWith` no longer lists it, and the DM gets the
   "left a foe's reach" fact.
9. A journey map and the GM screen are still gridless.
10. `squares {undo: true}` on one test scene puts its grid and tokens back; run the pass on it again.
11. The sandbox: `reset`, then every sandbox token is still on a square.

The reply to Dustin says what was checked and shows two of the screenshots, so he sees the lines.

## Readings told to Dustin, not asked

- Weapon ranges keeps his nine answers; its brief is gone over for squares before it is built.
- Engaged works the same: a foe in a neighbouring square is in reach (so reach on squares is one square,
  part G).
- The DM still speaks in yards.
