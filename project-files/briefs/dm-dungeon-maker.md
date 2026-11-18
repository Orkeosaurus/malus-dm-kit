# Build brief: dungeons, caves and themed places made from scratch

Design thread: "Let the DM make maps on the fly" (2026-11-18, Fable, high effort).
Build model: Opus. Status: **READY TO BUILD** (Build 1 can start in the cloud at once).
Extends the Scene Maker of `briefs/dm-map-maker.md`. Read that brief's "Standing rules" first;
all of them still hold. The code to extend is the LIVE copy on the PC
(`Malus DM\foundry\scene-maker.js`, also `build-test\scene-maker-drop\new\`), which is newer than
`/mnt/project-files/builds/scene-maker/new/`. Bring the cloud copy up to date before you change it.

## Goal

Dustin (2026-11-18), in his words:

- "can it make maps that arent premade?", "what about dungeons", "random encounters", "etc"
- "work on being able to make dungeons from scratch. caves, etc"
- "it should also adhere to the theme of where the place is. so like a skaven tunnel would be
  different from a dwarf tunnel."
- "a town in kislev would have snow covering the ground and be more slavic style"

Today the Scene Maker copies ready maps and can piece-build a row of rooms or a yard in a break.
It cannot make a cave, a tunnel, a branching dungeon, a sewer or a mine, and nothing it makes
knows where in the world it is. After this build the DM can say, in play, "a Skaven burrow under
the mill: way in, a gnawing pit, a nest" and have a fitting, dark, walled map on the table in a
few seconds, and a place in Kislev looks like Kislev.

## Decisions made (Dustin answered "recommended" to all five, 2026-11-18 06:16 UTC)

1. **How it is made.** Code draws each cave or dungeon as ONE picture from the rock and floor
   art already on the PC, with rough cave edges and shadows. Nothing is AI-painted.
2. **When.** Allowed DURING play, because it takes seconds. (Piece-built rooms and yards from
   the old `build` stay break-only until they are folded into this.)
3. **Layout.** The DM names the rooms the story needs; the tool lays them out with random
   twists. The same name always gives the same map.
4. **Exploring.** Dark. Players see only what their own light shows, and rooms appear as they go.
5. **Kinds first.** Caves, stone dungeons and crypts, sewers, mines. Outdoor ground after.

Added by Dustin after the five (06:16 and 06:17 UTC), and told "yes":

6. **Theme.** Every place carries a theme: **the land it is in** and **who made it**. The theme
   changes the look, not only a label: shape and width of tunnels, stonework, colours, light,
   what lies around; snow on the ground and roofs; the building style of the land.

Random encounters were asked about and answered, no build: the DM picks foes by feel (fight-size
rule), a journey uses the Enemy in Shadows travel rules, and this tool never suggests or stocks
foes or loot.

## Dustin's verdict on the first previews (2026-11-18 06:43 to 06:45 UTC), in his words

"they look kind of mid", "theyre too linear", "no the textures are fine", "they dont feel lived
in", "think about the functionality, what are they servicing?"

So: keep the textures. The layout and the contents were wrong because they started from a list of
rooms. **Every place now starts from what it is FOR and who uses it** (section "Function first").
The first engine (`builds/dungeon-maker/src/`) keeps its mask, outline, wall and picture code; its
planner and its dressing are replaced.

## Standing rules this build must keep (on top of the first brief's)

- No AI art. Every pixel comes from art on the PC (textures, pieces) or from plain shapes,
  strokes, tints and shadows drawn by code. Never draw real runes, glyphs, heraldry or text
  from a book into a picture; use plain geometric bands.
- Only owned books for anything the DM is told to SAY about a theme. The theme table holds
  look settings (numbers, texture names, colours), which are art direction and may cover any
  land or people. It holds no lore. Owned and useful: Skaven (The Horned Rat Companion),
  Dwarfs (Dwarf Bundle module), greenskins (`wfrp4e-greenskins-lore-digest.md`), Middenheim
  undercity (Middenheim book). **No Kislev book is owned**: a Kislev place gets the look (snow,
  timber) and nothing invented about Kislev.
- No book text in the code, the theme table or the repo.
- Generic. A theme is data in a JSON file, not code. Nothing knows about one campaign.
- Never replace or delete a place that exists. The same name reopens the place as it was left.
- One map square = 2 yards, 100 px per square for made maps, gridless.
- The tool never chooses foes, numbers, traps or treasure.
- Light distances are the book's (Core p. 308): candle 10 yards, lantern 20, storm lantern 20
  (30 when aimed, 90 degree arc). Core 4e lists no torch; my call, Dustin may overrule: a torch
  counts as a lantern (20 yards). Night Vision is left exactly as the WFRP4e system sets token
  sight; do not override it.

## What is on the PC (art survey and probes, 2026-11-18)

Full lists: `build-test\scene-maker-drop\results\dungeon-survey\survey.md`, `survey.json`,
`probe-results.json`; contact sheets and probe pictures in `shots\dungeon-survey\`.

**There is:**
- Floor textures that tile (FA free, `Data\assets\fa-free\!Core_Settlements\Textures`): cobblestone,
  cobblestone with dirt, flat stone, flat stone with dirt, two plank floors, hay. Foundry's own
  `fire.jpg` tiles (lava), plus vines and ice. Monk's Enhanced Journal has tiling granite and
  marble backgrounds.
- Doors: Foundry ships 30 FA door pieces in `canvas/doors`, with stone doors and two portcullises.
- Monk's Bloodsplats: 17 bone and skull piles, 11 corpses, 16 scorch marks.
- JB2A (animated): braziers 1x1 to 2x2, campfires, flames, fog, smoke, darkness, webs, spike
  traps, falling rocks, lava spouts.
- FA pieces: stone stairs, a cell with bars, a floor grate, a well, rubble, candles, a lantern,
  cellar clutter (the prop library).
- The catalogue already has 8 ready underground maps (crypt, sewers, cult temple, 5 caves or
  lairs). `find` still comes before `make`.

**There is not:** any cave floor, rock, dirt, mud, sand, grass, snow or water texture; cave
walls, stone wall pieces, pillars, stalagmites; coffins, altars, statues, mushrooms, crystals,
mine rails, carts, timber supports, ladders, bridges, wall torches; log walls or any building
style but plaster-and-wood. No installed module makes dungeons (FA Nexus's building and
painting tools need FA's paid tier).

**So the picture code must not depend on art that is missing.** Two sources, in this order:
1. Art on the PC, named per theme row in the themes file.
2. **Textures made by code** (seeded value noise, tinted and shaded: rock, packed earth, mud,
   snow, grass, water, dressed-stone blocks, brick courses, log walls, plank and shingle roofs,
   snow cover). These always exist, so every theme works on day one. Pieces that are missing
   (pillars, stalagmites, sarcophagi, rails, timber props, bridges, ladders, fungus) are drawn
   as plain shaded shapes with a soft drop shadow.
Dustin was asked (decision card, 2026-11-18) whether to fetch Forgotten Adventures' FREE cave
and nature art with the route that fetched the 71 files (`Malus DM\foundry\fa-fetch-tutorial.py`).
If yes, those files become source 1 for the rows they fit; the code-made textures stay as the
fallback. Do not fetch anything without his yes.

**Probe results (v14.370):**
- A 4000 x 3000 cave picture made by code works: OffscreenCanvas, Path2D clip, `createPattern`
  (scaled 0.5 for FA textures), `convertToBlob` as webp, then
  `foundry.applications.apps.FilePicker.implementation.upload`. 1.2 s in all: about 1.0 s is the
  webp encode, the upload 12 ms. File 415 KB.
- **The bridge's `execute-macro` runs in Dustin's Gamemaster window**, not the Claude login. The
  export works there too (1.1 s). So the encode blocks his window for about a second: keep the
  picture at or under 4800 x 3600 for play, and do the encode once.
- Walls traced from the same outline: 222 segments, sitting on the drawn edge. 300 walls in one
  `createEmbeddedDocuments` call take 260 ms; 60 tiles 168 ms.
- In v14 the background goes on the scene's level (`levels[0].background`), and
  `Scene.create`'s `backgroundColor` is ignored: set the level's colour.
- Darkness 1 with a torch-sized light on a token: the player sees only the lit chamber, cut off
  by the walls. Exploring in the dark works as designed.
- A polygon Drawing with a texture fill shows for players under tokens, but its texture cannot
  be scaled. Not used; the one-picture route is better.
- Left on the PC from the probe (harmless, the tests' own): `worlds/malus/scene-maker/probe/`
  with two probe pictures, and one unused scene thumbnail.

## The design

### One pipeline for every made place

    request -> theme -> plan -> mask -> walls and doors -> picture -> scene -> checks -> answer

Each step is a pure function of the step before, so every step except "picture" and "scene"
runs and is tested outside Foundry.

1. **Theme.** `themeOf(kind, by, land, state)` reads `scene-maker-themes.json` and returns one
   flat settings object. Unknown words fall back (`by` to "natural", `land` to the world's
   default land) and the answer says so in one line.
2. **Plan.** A seeded generator (seed = hash of the place name unless `seed` is given) turns the
   named rooms into a graph on a coarse cell grid:
   - Rooms in the order given are the spine, the order the party most likely meets them. The
     theme's `branching` decides how often a room hangs off an earlier room instead, `loops`
     adds a second link between rooms that end up neighbours, `dead_ends` adds short blind
     side passages.
   - Each room takes a free cell next to its parent (random walk, away from the way in first,
     backtracking when boxed in). Cell size comes from the largest room. Corridors only join
     neighbouring cells, so they never cross.
   - A room is `{name, type, size, links?, lit?, locked?, secret?}`; a bare string is a name.
     `type` is guessed from the name by keyword (pool, nest, cell, shrine, tomb, store, hall,
     shaft, junction, lair, guard); an unknown word is a plain room with that name. Never fail
     on a name.
   - Limits: 1 to 12 rooms, picture at most 48 x 36 squares (4800 x 3600 px). Over the limit the tool refuses in
     one plain line and makes nothing.
3. **Mask.** The plan is rasterised to a floor grid at 4 cells per square. Rectangles, circles
   and chamfered rectangles for built places; noise blobs and thick wobbling lines for dug and
   natural ones. The theme sets the mix: `straightness`, `corridor_width` (min and max, in
   squares), `room_shape`, `roughness`, `symmetry`. Features cut or add to the mask (pillars,
   a chasm, a water channel, cells).
4. **Walls and doors.** Marching squares on the mask gives closed outlines, simplified
   (Douglas-Peucker) to at most 450 wall segments. Walls sit a quarter square inside the drawn
   rock so tokens never overlap it. Doors go across corridor mouths where the theme has doors:
   closed by default, `locked` and `secret` per room. A chasm or a channel edge blocks movement
   but not sight; bars and a portcullis the same.
5. **Picture.** Drawn on an offscreen canvas in the GM's browser from the SAME outlines, so art
   and walls always agree: solid rock, floor texture clipped to the floor, an inner shadow along
   the walls, a wall rim (dressed stone band, brick, or ragged rock), features, baked dressing
   (rubble, bones, fungus, timber props, rails), a theme tint, and for outdoor places snow.
   Exported as webp and uploaded to `worlds/<world>/scene-maker/made/<slug>.webp`. If a texture
   fails to load the picture falls back to flat theme colours and the answer says "plain look".
6. **Scene.** In the "Places" folder, gridless, token vision on, darkness 1 and no global light
   for underground kinds, fog exploration on. Lights only where the theme and `state` put them,
   in the theme's colour. Fires use the JB2A loops as now. The plan (rooms with centres, ways in,
   doors, theme, seed) is stored in the scene flag, so `where`, `cast {at: "nest"}` and
   `dress {at: "pool"}` work by room name.
7. **Checks, before anyone sees it.** Every room is reachable from the way in (flood fill on the
   mask); the way in has room for the whole party clear of walls; wall count under the cap; the
   uploaded picture answers a HEAD request. A failed check retries once with the next seed, then
   refuses with "play it in words". The scene is created only after every check has passed, so
   a refusal leaves nothing behind.
8. **Answer.** A few plain lines the DM can read out from, and nothing else:

       Made "Burrow under the mill" (tunnel, by skaven, in use). 5 rooms, 44 x 31 squares, 2.6 s.
       Way in: cellar hole (south). Rooms: gnawing pit (north-west), nest (centre, green glow),
       store (east, dead end).
       Looks: crooked earth tunnels one to two squares wide, gnawed edges, bones and scrap.
       Dark. Ask who carries a light, then `light`.

### Function first (replaces step 2 "Plan", and the dressing in step 5)

A place is a **programme**, the way an architect means it: who is here, what they do, what they
need to do it, and which rooms must sit together. Rooms, routes and furniture all follow from it.

**1. Purpose.** `purpose` is a row of the themes file. Start with: `hold` (home and workplace),
`outpost` (a guarded post), `burrow` (breeding, hoarding, raiding), `lair` (a beast's or a band's
den in a cave), `hideout` (smugglers, bandits, a cult: move and hide), `cellars` (storage under a
building), `prison`, `mine`, `tomb`, `sewer`. Each kind and maker has a default (dungeon by dwarf:
hold; tunnel by skaven: burrow; cave by natural: lair; dungeon by human: cellars).

**2. Roles.** A purpose lists roles. A role says: how many (may scale with `folk`), how deep it
sits (0 at the way in, 1 deepest), what it must touch (`next`), what it must keep away from
(`far`), whether it is a **wing** (a main room with its own place on the map) or an **annex** (a
small room that opens straight off its parent through a door or a short neck, no corridor), and
whether it is a hub. Examples, as design not as lore:
- hold: gate (0) with a guard annex; common hall (hub); kitchen annex on the hall with a larder
  annex and water; stores near the gate (goods come in); workshop or forge wing; sleeping wing
  (beds for `folk`); shrine deep; the leader's room deep with a locked strongroom annex; a
  latrine or midden away from water and beds; a postern (second way out).
- burrow: two or three bolt-holes to the surface; a nest core (hub) with brood chambers; a hoard
  annex beside the strongest nest; a gnawing face where it is still being dug; a midden dead
  end; side runs that loop back.
- hideout: one watched way in, a lookout annex; common room with a fire; stores (the goods);
  a hidden room behind the stores (secret door); bunks; an escape tunnel.
- mine: adit; tally room and tool store by the adit; the seam as a branching run of galleries
  with working faces at the ends; spoil heaps; a shaft; a refuge or bunk room.
- prison: gate, guard room (hub), cell block of annex cells off one passage, a question room
  deep, a store, the keeper's room.
- lair: mouth; the den proper deep and dry; a larder or bone pile; water; a bolt squeeze.
- tomb: a straight processional way, antechamber, tomb chamber on the axis, side niches,
  a sealed treasury.

**3. The DM's rooms and the tool's.** The DM gives `purpose` (or lets the default stand), `folk`
(`few`, `band`, `many` or a number) and the rooms the story needs. Each of the DM's rooms takes
the role its name suggests (keyword table; unknown names are plain rooms). The tool then **adds
the needs nobody named** (where they sleep, eat, get water, dump waste, stand guard, a second way
out) up to 14 rooms in all, and says in the answer which ones it added. `only: true` adds
nothing. The first room is still the way in. The order of the list no longer makes a chain.

**4. The graph.** Wings hang off the hub or off the wing their role names, by depth, so the plan
is a hub with arms, not a string. Then: loops (a patrol round, a service passage; many in a
burrow, none in a prison), extra ways out by purpose, and no run of more than three wings
without a branch. The main route (way in to hub) is the widest; service links are narrower.

**5. Layout.** Wings go on the table of cells as now, placed from the hub outward, deeper wings
farther from the way in. Annexes are attached to a free side of their parent inside the same
cell: built places share a wall with a door in it; dug and natural places get a side chamber on
a short neck. Corridor mouths and annexes never take the same side.

**6. Furnished for use, and worn by it.** Each role has a furnishing recipe (a table in the
themes file, with maker overrides): what stands against the walls, what in the middle, what by
the door, what around the fire. Beds match `folk`. Art from the prop library and the fetched FA
pieces where they exist; otherwise plain drawn shapes with a shadow (anvil, forge hearth, altar,
plinth, sarcophagus, nest heap, cage, cooking pot, ore heap, cart, workbench, chest, bunk, high
seat). Furniture is baked into the picture; fires and lights stay live. Then the traces of use:
a worn track along the shortest paths between doors, soot round fires, a wood or coal pile by
each hearth, spills by barrels, scraps by tables, damp by water, muck by the midden.
- `state: "abandoned"`: the same furniture tipped, broken and dusty, webs, a fallen roof block.
- `now: "<maker>"`: someone else lives here now (greenskins in a Dwarf hold). Their bedding,
  fire, loot and barricades are laid over the builders' rooms, and only the rooms they use.

**7. The answer names the use.** Each room line says what it is for and the three or four things
in it, so the DM describes a place that makes sense: "kitchen (off the hall, east): hearth, long
table, hanging pots, door to the larder". Added rooms are marked "(added)".

`make` gains `purpose?`, `folk?`, `now?`, `only?`. Everything else stands.

### The action: `make`

    make {place, kind, by?, land?, state?, rooms?: [...], size?: "small"|"medium"|"large",
          ways_in?: [...], features?: [...], lit?: "none"|"some"|"all"|[room names],
          seed?, go?, without?, with?}

- Underground kinds: `cave`, `tunnel`, `dungeon`, `crypt`, `sewer`, `mine`.
- Outdoor kinds (Build 3): `village`, `street`, `farm`, `camp`, `road`, `clearing`, `riverbank`,
  `ruin`.
- `by`: `natural`, `human`, `dwarf`, `skaven`, `greenskin`, `undead`. More makers are new rows
  in the theme file, never new code.
- `land`: a row of the theme file (`reikland` is the default; `kislev`, `mountains`, `marsh`,
  `forest`, `south` to start). `theme {land: "kislev"}` sets the WORLD's current land once, when
  the party crosses a border; every later `make`, `find` and `open` uses it until changed.
- `state`: `in use` (lit where the makers would light it, tidy) or `abandoned` (dark, rubble,
  webs, a collapsed passage). Default `abandoned` for natural, else `in use`.
- With no `rooms`, `size` picks a count and the theme names them plainly (cave 1, cave 2).
- Arrival, `go`, `without`, `with`, title card and soundscape work exactly as in `open`.
- Allowed during play. `go: false` prepares it quietly ahead of time.
- The old `build` (rooms, yards) is unchanged in this brief.

### The action: `light`

    light {who: "<PC or token name>", source: "candle"|"lantern"|"storm lantern"|"torch"|"none"}

Sets that token's light on the current place to the book distance (dim = the distance, bright =
half; my call). It records what a player said their character does; the DM calls it only after
the player has said who lights what. Works on any place, so night scenes gain it too.

### The theme file: `Malus DM\foundry\scene-maker-themes.json`

Two tables, each row a flat set of look settings. The starting rows, as art direction:

| Maker | Shape | Surfaces | Light and dressing |
|---|---|---|---|
| natural | blobs, uneven tunnels 1 to 3 squares, no doors | bare rock, damp patches, pools | none; rubble, stalagmites if the art has them |
| human | right angles, corridors 2 squares, wooden doors | brick or flagstones, vaulted rim | wall torches when in use; crates, barrels |
| dwarf | straight, square-cut, corridors 3 squares, symmetric halls with pillar rows, chamfered corners, stone doors | dressed stone, thick wall band with a plain geometric border | warm braziers when in use; tidy |
| skaven | crooked, 1 to 2 squares, many side burrows, loops and dead ends, round nests, no doors | packed earth, gnawed ragged edges | few, sickly green; filth, bones, scrap |
| greenskin | natural caves crudely widened, no doors | rock and trampled earth | pale fungus glow; bone heaps, crude totems |
| undead | symmetric, niches along the walls, heavy doors | old flagstones, cracked | none or cold and dim; sarcophagi, dust, webs |

| Land | Ground and season | Buildings (Build 3) | Ready maps |
|---|---|---|---|
| reikland | grass, mud, cobbles; season as given | plaster and timber, tile or thatch roofs | as now |
| kislev | snow by default (unless `season: "summer"`), frozen mud paths | log walls, steep snow-laden roofs, carved-free plain gables, palisades | `find` and `open` prefer winter versions |
| mountains | rock, scree, snow patches | stone, slate | winter above the snow line if the DM says so |
| marsh | dark mud, standing water, reeds | timber on stilts, thatch | as now |
| forest | leaf litter, roots, moss | timber, moss on roofs | as now |
| south | dry earth, pale stone | pale stone, red tile | as now |

Each row also carries three or four plain "looks" words for the answer line. Kind and maker
combine freely (a Dwarf-built sewer, a human mine the Skaven moved into: `by: "human"` with
`features: ["skaven burrow"]` is Build 2).

### How the DM uses it (text for the DM kit, about 1.5 KB, written in Build 3)

- Order of choice becomes: the book's own scene; a ready map that fits (`find`); else `make`;
  else words. A map still goes up only when positions matter.
- Say the beat and ask one question to a named PC first. Going underground, the question is
  who carries a light. Then `make`, then `light` for each PC who said so.
- Describe only what the answer lists. The "Looks" line is all the DM knows of the place's
  appearance; anything about the makers themselves comes from the owned books or is left unsaid.
- Name the rooms the story needs, in the order the party would meet them. Give `by` and `state`
  from the story. Never ask the tool for foes or loot.
- Set the land once with `theme {land}` when the party's travels take them into another land.

## The three builds

1. **Engine, caves and dungeons.** Themes file with natural, human, dwarf, skaven. Plan, mask,
   walls, doors, picture, scene, checks, answer. Kinds `cave`, `tunnel`, `dungeon`. `make`,
   `light`, `theme`. Room names as spots for `where`, `cast`, `dress`.
2. **More underground.** Kinds `crypt`, `sewer`, `mine`. Makers greenskin, undead. Features:
   pool, stream, chasm with a bridge, pillars, cells and bars, portcullis, water channel with
   walkways, shaft and ladder, collapsed passage, a second maker's burrow breaking in. Locked
   and secret doors. `state`.
3. **Lands and outdoor places.** Land rows applied to `find` and `open` (season and winter
   versions) and to the old `build`. Outdoor kinds from the same pipeline: ground, paths, snow,
   buildings as roofed footprints with walls and doors (interiors stay `build` or words), trees,
   palisade, water. DM kit text, rehearsal as the DM, repo.

Each build ends tested in Foundry and usable on its own.

## Preview harness (cloud, before the PC)

The cloud container has headless Chromium (Playwright). Build `tests/preview.html` that runs
the real plan, mask and picture code with stand-in textures and saves one PNG per kind and
maker, walls drawn in red on top. Look at every one. Send Dustin four of them early (a Dwarf
hall, a Skaven burrow, a natural cave, a human cellar dungeon) so he can say whether the looks
are right before the Foundry work.

## What it touches

- `Malus DM\foundry\scene-maker.js` (new actions `make`, `light`, `theme`; no change to the
  behaviour of the existing actions in Builds 1 and 2), new `scene-maker-themes.json`, the copies
  under `Data\worlds\malus\dm-helper\`, `prop-library.json` (new pieces from the survey).
- New folder `Data\worlds\malus\scene-maker\made\` for the pictures. They are made from module
  art: keep them OUT of the repo (add the folder to the sync's ignore list).
- The DM kit `CLAUDE.md`, section "Places on the fly", in Build 3 only.
- One world setting or flag for the current land.

## Out of scope

- Random stocking, encounter tables, traps and treasure.
- Several levels in one scene. A lower level is a second place.
- Town overview maps for towns no owned book maps: words, plus a made street when positions matter.
- AI-generated art, downloads of new art packs (ask Dustin first if the survey shows a real gap).
- Deleting made places or their pictures. `places {older: N}` lists them for Dustin as now.

## Before you start

- Back up the world (`Backups\pre-dungeon-maker-<date>`) and the files above (`.pre-dungeon.bak`).
- No players on while driving Foundry (DM Helper `status`). Claude login only; never reload
  Dustin's Gamemaster window.
- Check with the bridge which GM client runs `execute-macro`, and that the canvas export and
  upload work there (done by the probe: it runs in Dustin's Gamemaster window).
- Check what the WFRP4e system does to token sight for Night Vision, and leave it alone.
- The sync stalled once on a large screenshot: keep pictures out of the repo and under 1 MB.
- Repo (coordinator, 2026-11-18 06:19 UTC): the clone's `dm-kit\` and `rules-clerk\` are now
  junctions to the LIVE `Malus DM` and `Malus Rules` folders. A 15-minute job commits kit edits,
  or commit by hand in `C:\Users\daldr\repos\malus-dm-kit` with a message naming this build.
  NEVER run `robocopy /MIR` into the clone, a recursive delete of the clone's `dm-kit`, or
  `git clean`, `stash -u`, `reset --hard`, `checkout <branch>` or `checkout -- <file>` there:
  through the links they act on the live kit. `Data\worlds\malus\dm-helper` and the narrator
  module are still hand copies, so keep copying. Tell the coordinator before changing the kit's
  `CLAUDE.md`, `start-malus.ps1` or `check_malus.py`. No pushing to main from the cloud.

## How to check it worked (in Foundry, for real)

- Offline: the same name and rooms give the same plan twice; every room reachable; no room
  overlaps; corridor widths within the theme; doors only on corridor mouths; wall count under
  the cap; a 12-room request passes and a 13-room one refuses cleanly; unknown `by` and `land`
  fall back and say so.
- In Foundry, for each kind and each maker: `make` answers in under 5 seconds on Dustin's PC;
  `get-scene-image` shows art and walls agreeing; a test token cannot walk or see through rock;
  doors open; from the PLAYER login the place is black until `light` is set, then shows the
  book distance and remembers explored rooms; hidden foes cast into a room stay hidden.
- A Dwarf tunnel and a Skaven tunnel made from the same three room names are plainly different
  at a glance (put the two pictures side by side in the report).
- A `village` in `kislev` has snow on ground and roofs and log buildings; the same village in
  `reikland` does not.
- Making the same place name twice reopens it; nothing is replaced.
- Rehearsal as the DM: a short delve from the way in to a fight, with the light question asked
  first, and no detail described that the answer did not list.
- Clean up every test place and the test pictures the build made itself, world clock restored.
