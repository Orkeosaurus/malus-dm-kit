# Build brief: token and prop placement on any map

Design thread: "Improve token placement on maps", 2026-11-19 (Fable, high effort). Build on Opus,
in the repo (workflow rule 8), then the PC step.
Status: Build 1 **PASSED and LIVE** 2026-11-26 (b3bee11). Build 2 pushed 2026-11-28 (ee20102); its first
PC step passed everything but the keep: the keep's pack scene has no walls, so its two horses stood across the
stone walls painted on the art. Fixed in the cloud the same day (painted walls marked as solids with `wall: true`
on the keep and the barge's deckhouse; a token bigger than a square keeps its body inside its area). Build 2
**PASSED and LIVE** at cc667d2 (second PC step, 2026-11-28: every check, the keep, the barge and the hub looked at).
Small things seen there, not faults: a 2-square horse in the keep lies across two one-square stalls and its cast
note says both "in west stall 2" and "none big enough"; the sandbox build's lines say "put at at". Spec issue: #2.

**Changed 2026-11-20** (Dustin, design thread "Give NPCs a state and real movement", brief
`npc-state-movement.md`, which is built on top of this one):

- How far a foe may move in a Round is no longer left to the DM. In a fight code holds NPC
  moves to the book (Core p. 165). That is the later build's work: build no limit here, and do
  not write "the DM's rules call" into the guide.
- A walking NPC opens an unlocked door on its way and leaves it open. Also the later build's
  work. To save it a rewrite, have `route` return the path's length in yards and the doors it
  passes, and take an option that lets it pass a closed, unlocked door (off in this build, so
  `move` here still answers "the door is closed").

## Goal

Dustin, 2026-11-19: "i can see we still need to improve token placement".

Tokens and props land where the story and the picture say they are, on any map, for any
campaign: the innkeeper behind the bar, horses in the stalls, a guard beside the door, a notice
board flat on a wall. Nothing stands on a wall, on furniture, on another token or off the map,
and the DM's words about where someone stands match the map ("Words and map agree").

What set it off: in the new sandbox hub two horses stood on the hitching rails outside the
stable, the notice board tile lay across the stable wall, and the hub's people were put at
guessed pixel coordinates. Earlier the same night the DM put Nils in the wrong spot in the
tutorial.

## What is wrong today (read from the code, main 2180ed6)

- `dm-kit/foundry/scene-maker.js` `spots()` is the only placement check. It knows walls (closed
  doors count) and other tokens. It knows nothing that is painted into a map picture (a bar,
  tables, stalls, rails, water, roofs) and nothing about prop tiles that have no wall.
- `namedPoint()` knows a way in, a catalogue spot, a made map's room, a token (`near`), an edge,
  the centre, or raw yards. `map-catalogue.json` has 70 maps: 31 have no spot at all, the rest
  one to three (a whole room each, such as "taproom").
- A map made by `make` keeps one spot a room and the NAMES of its furniture
  (`flags.world.<FLAG>.make.rooms[].things`). The engine knows where every piece stands
  (`things` in `scene-maker-dungeon.js`) but that is thrown away.
- `dress` puts props at an anchor with no check: a prop can lie across a wall or under a token.
- `dm-kit/foundry/sandbox.js` `token()` writes tokens at `img` pixel pairs from
  `dm-kit/sandbox/start/start.json` with no check.
- The DM guide (`dm-kit/CLAUDE.md`, "Using Foundry") still says to place with `manage-actors` and
  move with `move-token`: raw coordinates, no check.
- Nobody has a way to ask "is anything standing in a wrong place on this map?".

## Decisions (Dustin, 2026-11-19; do not re-ask)

Round 1, "recommended" to all seven (09:23 UTC):

- **Q1 One way to place.** All placing and moving of NPC tokens goes through the Scene Maker by
  named spot ("behind the bar", "by the stable door", "near Nils"): the DM in play and setup
  scripts such as the sandbox. Raw coordinates are a last resort.
- **Q2 How the tool knows a ready map.** Each ready map is MARKED once, by Claude looking at it:
  the bar and behind it, tables, hearth, stalls, yard, beds, and the furniture nobody can stand
  on. A map added later is marked when it is added. The DM does not look at a picture every time
  in play. Maps the Scene Maker draws itself know their own furniture.
- **Q3 Roles.** A role (barkeep, guard, patron, horse, stablehand, merchant, sleeper) picks the
  fitting spot; the DM can always name a spot instead. A role decides WHERE someone stands, never
  WHO is on the map. The standing rule stays: map tools never add NPCs by themselves.
- **Q4 The map lacks the spot** (no bar, stalls full): place on the nearest sensible open floor
  and tell the DM plainly where they ended up, so its words follow the map.
- **Q5 Checking by picture.** Code checks every placement and answers in words. A picture check
  (`get-scene-image`) happens only in prep, in setup scripts and tests, and when someone says a
  token looks wrong. Not after every placement in play.
- **Q6 Tokens already wrong.** A "check this map" action lists tokens on walls, furniture, each
  other or off the map, and moves NPCs to the nearest good spot when the DM asks. It never moves
  a player's token.
- **Q7 Props too.** Props get the same checks, and wall things (a notice board) snap flat against
  the nearest wall. Same build.

Round 2, "recommended" to all six (09:28 UTC):

- **R2-1 Out of sight.** The DM can ask for "out of sight": the tool picks a spot the PCs cannot
  see from where they stand (round a corner, behind a wall).
- **R2-2 Groups.** Several patrons or a crowd spread through the named area (some at the tables,
  some by the hearth); foes cast as a group stay together unless the DM says otherwise.
- **R2-3 Walking.** A moved NPC's token walks a route round walls and through open doors, so
  players see it go. No way through (a locked door): the tool says so, and the DM may force it
  when the story allows (the NPC has the key).
- **R2-4 Spots made by the story.** The DM can name a spot in play ("the overturned cart", "where
  the body lies") and use the name afterwards; it is kept with that place.
- **R2-5 Maps that already have tokens.** One check over every scene with tokens, as a report for
  Dustin. Nothing in a book scene is moved without his yes, since the book put those tokens there.
- **R2-6 Order of marking.** The maps in use first (the sandbox inn), ship, then the other ready
  maps in a second pass, and book scenes when the campaign gets near them.

Rules that already stand and bind this build:

- Map tools never place NPCs or creatures by themselves; only the PCs at the way in, plus people
  the story has established (`cast`, `with`). (Dustin, 2026-11-18)
- The DM never moves, speaks or chooses for a player character; players move their own tokens.
- Words and map agree (DM kit, Scene Maker section).
- Generic: nothing here may know about one campaign, adventure or map.
- Gridless maps, 2 yards per 100 px.
- Pre-made art before code drawing. This build draws nothing new.
- Night of Blood is being deleted (Dustin, 2026-11-19 08:32 UTC): plan no marking, checks or
  tests around its scenes.

## Out of scope

- Turning tokens to face a way. The table's tokens are portraits; rotation stays as it is.
- Seeing furniture in a picture by code at play time. Marks are made ahead of time by looking.
- Marking book scenes now (Enemy in Shadows and later modules). They are marked in prep when the
  campaign gets near them. Their marks are coordinates only, never the module's text or art.
- Any change to who is on a map, fight size, or stat blocks.
- Moving a player's token, in any action, for any reason.
- Deleting anything. `check` moves; it never removes a token or a prop.
- A warning about misplaced tokens in the DM Helper's table digest. Worth doing later as a small
  follow-up; `dm-helper.js` is being changed by other builds now.

## Design

### 1. The placement engine (new, pure code)

A new file `dm-kit/foundry/placement.js`, loaded by `scene-maker.js` the way it loads
`scene-maker-dungeon.js`, and added to the `dm-kit/foundry` entry of `tools/deploy-map.json`. It
takes plain data and returns plain data, so `node --test` can prove it with no Foundry:

    input   bounds, square size, walls [{c, move, sight, door, ds}], solids, tokens [{id, x, y, w, h, pc}],
            marks {rooms, areas, spots}
    output  points, room names, routes, findings

What it must answer:

- **free(p, size)**: a token of that size centred at p touches no move-blocking wall (a closed or
  locked door counts, an open one does not), no solid, no other token, and lies inside the map.
- **room(p)**: which enclosed space p is in, by flood fill over a coarse grid (a quarter square)
  bounded by walls and closed doors. Marks give a room its name by one point inside it; a room
  with no name answers as "the room north of the taproom" style words from its neighbours, or
  "outside".
- **nearestFree(anchor, n, size, opts)**: n free points near an anchor, nearest first, in the
  anchor's room first; `spread: true` samples the whole named area with at least a square and a
  half between people instead of ringing one point.
- **unseen(from[], area)**: free points with no clear line to any `from` point through
  sight-blocking walls and closed doors.
- **route(a, b, size)**: a walked path (A* on the same coarse grid, smoothed to a few waypoints),
  or the reason there is none (which door is closed or locked, or "walled off").
- **wallSnap(p, w, depth)**: the nearest wall within three yards of p, a place flat against it on
  p's side with the long edge along the wall, not crossing a corner, a door or another wall.
- **findings(tokens)**: every token that fails `free`, with why (on a wall, on furniture, on
  another token, off the map, walled in).

Solids come from three places: a map's marks; the furniture of a made or built map; and Scene
Maker prop tiles on the scene (a prop is solid unless its `prop-library.json` piece says
`"walk": true`, for things like bedrolls, rugs, awnings and hay on the ground).

### 2. Marks: what a map tells the engine

Kept in image pixels of the map picture, like `ways_in` and `spots` today.

    "marks": {
      "rooms":  [{ "name": "taproom", "at": [x, y] }],            one point inside each room worth naming
      "solid":  [[x, y, w, h], { "poly": [[x, y], ...] }],        furniture, counters, rails, water, roofs
      "areas":  [{ "name": "stable yard", "poly": [...] }],        open ground with a name, where walls don't enclose it
      "spots":  [{ "name": "behind the bar", "at": [x, y], "kind": "bar-back", "cap": 2 },
                 { "name": "stall 1", "at": [x, y], "kind": "stall", "size": 2 },
                 { "name": "long table", "at": [x, y], "kind": "seat", "seats": [[x, y], ...] }]
    }

- Ready maps: `marks` on the map's entry in `dm-kit/foundry/map-catalogue.json`. The old
  `spots` keep working (a spot with no `kind` is just a named point).
- A wall painted on a map whose scene has no wall there (the keep, the barge's deckhouse) is a solid
  with `"wall": true` (added 2026-11-28, Build 2's PC step): kept clear as a wall is, a seat or a bed
  beside it too, and `check` calls a token on it "on a wall". It makes no room: rooms still come
  from the scene's walls, and a way through the painted wall is a gap left in the solids.
- Made maps (`make`) and built maps (`build`): the Scene Maker writes `marks` itself into the
  scene's own record (`flags.world.<FLAG>.rec`): every furniture piece as a solid, every room
  named, and stand spots by a small table from piece kind to spot kind (bar or counter gives
  "behind the bar" on the side away from the room's door; a table gives seats round it; a bed
  gives "bed"; a stall, pen or trough gives "stall"; a forge gives "forge"; an altar gives
  "altar"). Existing made places get theirs the next time they are opened, from the same seed.
- **Painted figures count as taken** (Dustin's picture of the sandbox inn's pen, 2026-11-19: most
  of its stalls already have a horse painted in them). A person or animal painted into the map
  is marked as a solid, and a stall, bed or seat that is painted occupied gets no spot. Only a
  visibly empty stall is a "stall" spot. The open ground inside a pen or stable is an area
  ("pen", "stable yard") and is what a horse gets when no stall is empty.
- Doors need no marks: "by the door" spots are worked out from the door walls, one square to
  either side, inside or outside.
- Spots named in play (R2-4): on the scene, `flags.world.<FLAG>.named[]`, in yards.
- A map with no marks still works on walls and tokens alone, as today; every answer about it ends
  "this map is not marked: furniture is not known". Check Malus lists unmarked maps that have
  been opened as places.

### 3. Roles

A new file `dm-kit/foundry/placement-roles.json` (in the deploy map): role, the spot kinds it
wants in order, and the fallback. Generic, added to by editing the file. First set:

| Role | Wants, in order | Else |
|---|---|---|
| barkeep, innkeeper | bar-back, counter-back, hearth | open floor of the taproom or biggest room |
| patron, drinker | seat, hearth | open floor of that room, spread |
| guard, sentry, doorman | door (the one named in `at`, else the way in), gate | beside the way in |
| horse, mule, ox, mount | stall (an empty one), pen (the open ground inside), stable (room), yard | outside by the way in |
| stablehand, groom | stable (room), yard | beside a horse |
| merchant, pedlar | counter-back, stall-front, market area | open ground near the way in |
| smith | forge, smithy (room) | yard |
| cook | kitchen (room), hearth | biggest room |
| priest | altar, shrine (room) | biggest room |
| sleeper | bed | a wall corner of the room |
| prisoner | cell (room) | a wall corner |
| lookout | high ground, gate, window | beside the way in |

A role the file doesn't have: the answer says so and uses `at`, or open floor at the centre.
`at` always wins over `role`. A spot's `cap` and `size` are kept: a third horse with two stalls
goes to the yard and the answer says so.

### 4. Scene Maker actions

| Action | Change |
|---|---|
| `cast {who: [{name, count?, role?, at?, hidden?, side?, label?, together?}]}` | `role` as above. `at` takes a spot, a room, an area, `{near: "<token>"}`, `{door: "<door or way in>"}`, `"out of sight"` (with `of: "<room>"` to stay in one room), or yards as the last resort (still moved to the nearest free point). Neutral and friendly groups spread through the area; hostile groups stay together; `together: true/false` overrides. Every token is placed by the engine. |
| `move {who, to, force?}` (new) | Moves NPC tokens only, to anything `at` takes. Refuses a player's token with "players move their own tokens". The token walks the route; with no route it moves nothing and says why; `force: true` puts it there anyway. It works in a fight too, with the same checks. How far a foe may move in a Round is the later build's work (see "Changed 2026-11-20" at the top). |
| `spot {name, at}` (new), `{op: "forget", name}` | Names a spot on the current place for later `at`. `at` may be `{near: "<token>"}`, another spot with an offset in yards, or yards. |
| `check {place?, fix?, all?}` (new) | Lists every finding in words. `fix: true` or `fix: ["<token>"]` moves NPC tokens the Scene Maker placed to the nearest free point in the same room and says where. A player's token is only listed ("ask the player"). A token the Scene Maker did not place (a book scene's own, one Dustin dragged) is listed and moved only with `fix: ["<name>"]` naming it. `all: true` reports every scene that has tokens and fixes nothing. Props across walls or under tokens are listed too. |
| `where {}` | Adds rooms, areas and spots with what is free, and says each token's place in words: "Marta Holz: behind the bar, taproom", "Horse 2: stable yard, by the trough". Findings are listed at the end. This is what the DM reads before saying where anyone stands. |
| `dress {props: [...]}` | Each prop goes through the engine: not across a wall, not on a token, moved to the nearest free ground with the answer saying so. A piece with `"mount": "wall"` in `prop-library.json` (notice board, wall brazier, sign) uses `wallSnap`; with no wall within three yards it is refused with a plain line. |
| `open`, `rebuild` | The PCs at the way in are placed by the engine, so they never arrive on furniture. Nothing else changes. |

Every answer says where each token or prop ended up in plain words, and when that is not what
was asked: "asked for behind the bar: this map has no bar. Marta Holz is by the hearth in the
taproom. Describe that, or name another spot." The DM's words then follow the answer.

### 5. The DM's instructions

`dm-kit/CLAUDE.md`, sandbox `SANDBOX.md` and the tutorial text where they speak of tokens:

- "Using Foundry": NPCs go on a map with `cast` and move with `move`. `manage-actors` (place) and
  `move-token` are the last resort when the Scene Maker has refused, and are followed by `check`.
- Scene Maker table: the new and changed rows above.
- "Words and map agree": say where someone stands from the `cast`, `move` or `where` answer, never
  from the request. Give a role or a spot with every `cast` of someone the words put somewhere
  particular.
- When a player or Dustin says a token is in the wrong place: `check` first, fix what it lists,
  and for a doubt code can't settle look once with `get-scene-image`.
- Before a session ("Next up"): `check` each map marked `map ready`.
- Kept as they are: nobody on a map the story hasn't put there; never move a PC's token.

### 6. Setup scripts

`dm-kit/sandbox/start/start.json` and `sandbox.js`: the hub's people, horses, hidden creature,
notice board, hire and employed points are given by `role` and `at` names and placed through
`cast` and `dress`, not by `img` pixels. The thread "Finish the test sandbox in the repo" is
fixing those pixel spots now: take its commit in first, then convert, and go through the
coordinator rather than editing the same lines while it is open.

### 7. The marking job

How a ready map gets its marks (cloud and PC together, players out):

1. PC step: a script `dm-kit/build-test/token-placement/export-maps.mjs` saves, for each map
   asked for, the map picture with its walls and doors drawn on and a labelled pixel grid, into a
   git-ignored folder inside the clone, at most six folders deep (the folder tools can't stage
   deeper files).
2. Cloud: Claude looks at each picture and writes the `marks` into `map-catalogue.json`.
3. PC step: the same script draws the marks back over the picture (solids hatched, spots
   labelled, rooms tinted) as a proof sheet. Claude looks again and corrects. A map counts as
   marked when its proof sheet has been looked at.
4. Pictures and proof sheets never go into the repo (map art); the marks do.
5. `node tools/marks/try-marks.mjs` prints a `CUT` line for ground the marks close off and names what does it. Look at
   each: a river's far bank or a yard behind its shut gate is right; a ramp or a flight of steps marked as
   furniture is a wrong mark (#134). A mark that only takes in too much (a bed with the rug before it) prints no line.

## Builds

**Build 1 (ships first):** the engine and its tests; `cast` roles and spots, `move`, `spot`,
`check`, `where`, `dress` checks and wall mounting; marks written by `make` and `build`; the
sandbox inn (`seven-rays-inn`) marked and proofed; the sandbox start placed by names; the DM's
instructions.

**Build 2:** the other 69 ready maps marked and proofed; the one-time `check {all: true}` report
for Dustin (R2-5).

**Boxed in (#134, 2026-12-25):** a bandit beside a painted bed could never leave his corner and was told a wall was in
the way. Now `route` looks for the roomy way first and then for one a person squeezes through (a gap of 0.45
of a square is always wide enough; a horse gives up less); nobody is placed in a nook under 10 squares that furniture closes
off while the room has open floor, unless that spot was named (or is where the role works: a barkeep's bar); a refusal names the door, the person, the furniture
or the water in the way, or says the way is too narrow. Wrong marks put right on the inn, the river barge and the keep.
Bigger closed-off ground (a far bank, a yard behind its gate) is a place like any other.
PC step passed 2026-12-25 at b11e5f4c: `test-boxed-in.mjs` 14 of 14, `test-placement.mjs` 29 of 29 with the sandbox
rebuilt, both pictures looked at. The rebuild first refused: the disease tests had left 13 people flagged as binned but in no
folder; `dm-kit/build-test/disease-and-healing/bin-sick.mjs` puts them in the Build bin.

**Later:** book scenes marked in prep when the campaign nears them; the digest warning.

## What it touches

- New: `dm-kit/foundry/placement.js`, `dm-kit/foundry/placement-roles.json`,
  `tools/test/placement.test.mjs`, `dm-kit/build-test/token-placement/` (export and test scripts).
- Changed: `dm-kit/foundry/scene-maker.js` (cast, where, dress, open, rebuild placing; new move,
  spot, check), `dm-kit/foundry/scene-maker-dungeon.js` (hands its furniture and stand spots
  out), `dm-kit/foundry/map-catalogue.json` (marks), `dm-kit/foundry/prop-library.json` (`walk`,
  `mount`), `dm-kit/foundry/sandbox.js`, `dm-kit/sandbox/start/start.json`, `dm-kit/CLAUDE.md`,
  `dm-kit/sandbox/SANDBOX.md`, `dm-kit/panel/check_malus.py` (unmarked maps line),
  `tools/deploy-map.json`, `.gitignore` (the picture folder).
- In the Foundry world, by the PC step after a world backup: tokens and the notice board on the
  sandbox hub are placed again by the new code; made places get their marks when next opened.
- Other builds in these files: the sandbox thread (`sandbox.js`, `start.json`, `SANDBOX.md`) and
  the music build (`dm-helper.js`, not touched here). Pull first and keep out of lines an open
  build is changing.

## How to check it worked

In the cloud, before the push (`node --test tools/test/*.test.mjs`), on a small made-up inn with
a bar, two tables, two stalls, a yard, a locked store room and three PCs:

- 1,000 random casts of mixed sizes: no token on a wall, a solid, another token or off the map.
- A barkeep lands behind the bar; a second one too (cap 2); a third goes to the fallback and the
  answer says so. A map with no bar gives the "no bar" line and a free point in the taproom.
- Three horses: two in the empty stalls, the third on the open ground of the pen, said so; none
  on a stall marked as painted occupied, none outside the pen wall.
- A guard with `at: {door}` stands beside that door, not in it.
- Six patrons spread: no two within a square and a half, none on a table.
- "out of sight": no clear line from any PC to the point; with nowhere unseen it says so.
- `route` goes round the bar and through the open door; with the store room locked it names that
  door and moves nothing; `force` moves.
- A notice board asked for half across a wall ends flat on one side of it; with no wall near, refused.
- `check` finds a token planted on the bar, one in a wall, two stacked and one off the map;
  `fix` moves the NPCs and leaves the planted PC token exactly where it was.
- A map with no marks still places by walls and says it is not marked.
- `node --check` on each changed script; each changed JSON file parses; the panel tests pass.

In the PC step (docs/agents/pc-step.md; players out, world backup first), a test script in
`dm-kit/build-test/token-placement/`:

- On a scene "zz Placement test" opened from `seven-rays-inn`: cast an innkeeper, a smith, two
  horses, a pedlar and four patrons by role; `where` reads each in the right place; the notice
  board mounts on a wall; `move` walks the innkeeper to the stable door and refuses the locked
  store room; `check` is clean, then finds and fixes planted offenders and leaves a PC copy alone.
- On one made dungeon and one made village: a sleeper lands by a bed, a guard at the way in,
  nobody on furniture.
- `get-scene-image` of the test scene and of the rebuilt sandbox hub, LOOKED AT: both horses
  inside the pen wall and on no painted horse, Marta behind the bar, the notice board flat on a wall, nobody on a wall.
- Timing: a `cast` of six stays under a second; `check` on the hub under two.
- The test scenes are removed by the script's `--cleanup` after Dustin's OK, as in earlier builds.
- Boxed in (#134): `node dm-kit/build-test/token-placement/test-boxed-in.mjs`: on a fresh copy of the inn a bandit walks
  out of three corners round the west bedroom's bed, a smith out of the smithy, three guests out of that bedroom; a horse is
  refused at the doors and told why. The scene is binned when all pass. Then `test-placement.mjs` once more.

Finished (workflow rule 5) when the PC step has passed, it is pushed, the reply says what was
checked, and project memory (`token-placement-design.md`) says it is live.
