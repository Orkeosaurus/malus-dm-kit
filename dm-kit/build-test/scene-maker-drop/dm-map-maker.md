# Build brief: places on the fly (maps, enemies, journeys, towns)

Design thread: "Let the DM make maps on the fly" (2026-11-18, Fable, high effort).
Build model: Opus. Status: **READY TO BUILD** (see "Before you start" for what must wait).

## Goal

Dustin (2026-11-18): "is the dm able to make maps on the fly", "thats pretty important yeah? For
a dm to be able to have us travel and such", "maps and enemies and take us to towns etc etc".

During play the AI DM must be able to put a place on the table in seconds: a fitting map, the
party's tokens on it, creatures from the owned bestiaries, the right light, weather and sound.
It must be able to show a journey on a region map and a town on its map. All of it generic:
nothing in the code or the catalogue knows about any one campaign.

Today the DM can only switch between scenes built ahead of time by other threads. The bridge
already has the raw tools (create and copy scenes, walls, lights, tiles, tokens), but using them
one call at a time is far too slow for a live table, and the DM has no list of what maps exist.

## Decisions made (Dustin answered "recommended" to all seven, 2026-11-18)

1. **When a map goes up:** only when positions matter (a fight, a chase, sneaking, a place to
   explore). Everything else is played on the journey map or in words.
2. **Where maps come from, in this order:** the book's own map when the party is at that real
   place; otherwise the closest ready map from the installed packs, **copied and renamed** (a
   coaching inn map becomes "The Red Moon"); otherwise a plain one assembled from Forgotten
   Adventures pieces. **No AI-painted maps.**
3. **Waiting time:** a ready map may go up mid-play (seconds, behind a title card while the DM
   narrates). A piece-built map is made only in a break or ahead of time for likely next stops.
   Anything else is played in words. This relaxes the "No dead air" bullet of
   `briefs/video-findings.md` section (j); see "Coordination".
4. **Journeys:** one Journey scene with the region map Dustin owns for where the party is (the
   Core book's Reikland map first) and a single party marker the DM moves each Stage. A battle
   map appears only when something happens on the road.
5. **Towns:** arriving shows the book's own town map when Dustin owns one, with pins only for
   places the party knows. A village or town with no owned map gets a ready street or market map
   when positions matter. Going indoors gets a map only when positions matter.
6. **Enemies:** creatures come unchanged from the owned bestiaries, placed hidden until the
   party could see them. Numbers follow the fight rule already in the DM kit (book fights at the
   book's numbers; made-up fights by feel). The PCs' tokens arrive together at the entrance and
   the players move themselves.
7. **Afterwards:** places the DM makes are kept in their own folder and reused when the party
   comes back. Nothing is deleted without Dustin's OK.

Design calls made in this thread (not asked; Dustin may overrule any of them):

- **Free sources only.** The Racooze Map Library downloader and FA Nexus have paid tiers and
  accounts. This build uses only what is already on the PC plus free Forgotten Adventures
  pieces. If Dustin has a paid account he can say so and the catalogue grows later.
- **No spoiler pins.** A book's town or region map is shown as a copy with the module's own
  pins removed; the tool adds pins only for places the party knows.
- **One new macro, "Scene Maker",** kept apart from the DM Helper so this build does not touch
  `dm-helper.js` while other threads are editing it.
- **Three builds** (below), each tested in Foundry before the next starts.

## Standing rules this build must keep

- Art rule: Foundry's own assets and installed module art first. No generated art here at all.
- Gridless scenes. **One map square = 2 yards.** Keep each map's own grid size in pixels so
  tokens fit the art (the installed packs use 50 to 256 px squares), set grid type gridless,
  distance 2, units "yd". Region maps are in miles.
- `Malus DM\foundry\MAP-CONVENTIONS.md` and `map-kit.js` for anything piece-built (real art as
  tiles, furnished interiors under fading roofs, nameplates and pins from footprints).
- Generic for any campaign. The catalogue describes maps, never plots. Place names made in play
  live in Foundry (scene names, flags), not in code.
- The DM never moves, speaks or chooses for a PC. Placing the PCs' tokens at the way in is
  table logistics; after that the players move themselves.
- Only owned books and modules. Stat blocks are never changed. The tool takes the number of
  foes the DM gives it and never suggests or scales a number (Dustin, 2026-11-17: no formula, no
  helper tool for fight size).
- Nothing is deleted without Dustin's OK. A macro can delete even though the bridge cannot, so
  the Scene Maker has **no delete action at all**. The builder may delete only scenes, actors
  and tokens it made itself as tests, in the same build.
- Macros are put into Foundry and run by the builder. Dustin is handed no code.
- Back up before changing anything; stay out of Foundry while players are logged in.

## What is already on the PC (checked 2026-11-18)

- **Bridge (Ninjo's Foundry MCP 14.2611.1):** `import-from-compendium` (scenes too),
  `create-canvas-elements` (walls, lights, tiles, drawings, notes; 200 a call),
  `get-scene-image` (the DM or builder can look at a scene), `list-creatures-by-criteria`,
  `create-actor-from-compendium`, `manage-actors` (place), `check-wall-collision`, `find-path`,
  `execute-macro` (macro execution is set to "all").
- **Ready maps:**
  - `wfrp4e-eis-maps`: 71 fan maps, already imported into the world folder "Enemy in Shadows -
    Fan Maps". Inns on one to three floors (Coach and Horses, Trumpet, Golden Trout, Crossed
    Pikes, Seven Rays, a coaching inn), roads and an ambush, a toll house, a house with a
    bridge, a ruined manor, an old monastery, docks, warehouses, offices, sewers, a hidden
    temple, a fair and tourney field, a river barge inside and out, plus overview maps of
    Bögenhafen and Weissbruck. Grid sizes run from 50 to 256 px, all at 2 yd a square. About a
    third have **no walls**; several have day and night versions.
  - `racoozes-free-battlemaps`: a Scene compendium of about 60 scenes, not yet in the world.
    Mostly wilderness, each in summer and winter: clearings (one in sizes for 1 to 6 players),
    a rift, a fen, a grove, a stone circle, a vale, a bog bridge, a field, a thicket, a pond,
    lairs and dens, an animal trap, a hut, plus three inns and shops. A roof tile with the
    maker's sign sits on each; it may be hidden, never the art altered.
  - `wfrp4e-core` scenes pack: region maps (`maps/reikland.webp`, `maps/barony-of-bohrn.webp`).
    Scenes from the Enemy in Shadows and Middenheim modules are in the world (premium content
    was made player-viewable on 2026-11-17).
  - Night of Blood and tutorial scenes are their own places and stay out of the catalogue.
- **Pieces:** FA Nexus 0.6.2 (free Forgotten Adventures catalogue); local copies in
  `Data\assets\fa-free\!Core_Settlements` (floors, roofs, walls, furniture, barrels, crates,
  carts, fences, a well, bedrolls, candles, a fireplace). `Malus DM\foundry\fa-fetch-tutorial.py`
  shows how free pieces are downloaded by path.
- **Creatures:** 349 in seven owned packs (Core 62, Enemy in Shadows 154, Middenheim 40, Tribes
  and Tribulations 49, Dwarf Bundle 38, Winds of Magic 21, Up in Arms 9), indexed in
  `worlds\malus\ninjos-foundry-mcp-creature-index.json`.
- **Things to reuse, not rebuild:** "DM Tools" macro (`card` title card, `fx` weather, `date`,
  `weather`), DM Helper `soundscape` (18 moods, bound per scene), `status` (who is at the
  table), watches and Regions, the loader pattern of `dm-helper.js` (the Foundry macro is only a
  loader for the copy in `Data\worlds\malus\dm-helper\`).
- **Known traps:** creating some WFRP4e actors pops an "Add Basic Skills?" dialog that stalls a
  script; traits that need a value pop a dialog; Foundry can serve a stale copy of an
  overwritten script file; in v14 a Tile's x/y is its centre; token positions must allow for
  scene padding.

## The design

### The catalogue: `Malus DM\foundry\map-catalogue.json`

One entry per ready map. The running copy sits beside the script in the world folder.

```
{ id, title, source: {scene: "<world scene id>"} | {pack, id},
  kind: "battle" | "town" | "region",
  indoor: true|false, tags: ["inn", "taproom", "stables", "road", "forest", "river", ...],
  says: "one line on what is on it and how it is laid out",
  squares: [w, h], yards: [w, h], walls: n, lights: n,
  variants: {season: {summer: id, winter: id}, time: {day: id, night: id}},
  floors: [{name: "ground", id}, {name: "upper", id}, {name: "cellar", id}],
  ways_in: [{name: "road west", at: [x, y]}, {name: "front door", at: [x, y]}],
  spots: [{name: "bar", at: [x, y]}, {name: "treeline north", at: [x, y]}],
  mood: "<soundscape mood>", belongs_to: "<book and place, when it is a published location>" }
```

- Built by **looking at every map** (stage the image, read it) and writing `says`, `tags`,
  `ways_in` and `spots` by eye, then checking each point in Foundry: not inside a wall, not off
  the map, and that a token placed there can move. Points are in scene pixels of the source.
- `belongs_to` marks a published location. When the party is really at that place in its own
  adventure, the DM uses the original scene. A copy under another name is fine anywhere else.
- A map with `walls: 0` is listed as "open: everyone sees everything".
- `catalogue {op: "scan"}` lists scenes and scene packs that have no entry yet, so maps added
  later are noticed. An uncatalogued scene can still be opened by name.
- Racooze scenes are imported once into a world folder "Ready maps: Racooze" so copies are fast.

### The macro: "Scene Maker" (`Malus DM\foundry\scene-maker.js`)

GM-only script macro in the DM Tools folder, a loader for
`Data\worlds\malus\dm-helper\scene-maker.js`, run with
`execute-macro {macroId: "Scene Maker", args: {action: ...}}`. Every answer is a few plain
lines. Every scene, token, tile and note it makes carries a flag (`world.sceneMaker`) saying so.

| Action | What it does |
|---|---|
| `find {want: "roadside inn at night", indoor?, tags?}` | Up to five catalogue matches, best first: id, title, the `says` line, size in yards, ways in, walls or open, and whether a place already uses it. Matching is by words in tags, title and `says`. An empty answer says plainly that nothing fits (the DM then plays in words). |
| `open {place: "The Red Moon", map: "<id>", way_in?, time?, season?, weather?, mood?, without?: ["<PC>"], with?: ["<actor>"], go?: true}` | If a place of that name exists, it is reused as it was left. Otherwise the map is copied into the scene folder "Places", renamed, set gridless at 2 yd a square with token vision on, and dressed: darkness from the hour of the world clock (a night-art variant is used when there is one), the winter variant when the calendar or the weather says snow, weather effects on outdoor maps through DM Tools `fx`, and the soundscape mood through the DM Helper. The PCs of the players (plus `with`, minus `without`) get their own tokens in a cluster at the way in, each checked against walls. With `go` (the default) it shows a title card and activates the scene for everyone. `go: false` prepares it quietly for later. Answers with the scene id, the ways in and spots by name, door and light counts, and anything it could not do. |
| `cast {place?, who: [{name, pack?, count?: 1, at: "<spot or way in>" \| [x, y] yards \| {near: "<token or spot>"}, hidden?: true, side?: "hostile" \| "neutral" \| "friendly"}]}` | Finds each creature by exact name in the world actors, then the owned bestiary packs (an unclear name returns the choices instead of guessing). Imports it once, unchanged, into the actor folder "Places: cast", and places unlinked tokens numbered "Bandit 1", "Bandit 2", hidden unless told otherwise, spread around the point and checked against walls. Answers with token names and ids. It never picks or changes a number. |
| `reveal {who: "Bandit" \| [ids], hidden?: false}` | Shows or hides tokens by name prefix or id. |
| `journey {op: "show", map?, at?}`, `{op: "move", to: "<pin name>" \| [x, y] \| {between: ["A", "B"], part: 0.5}}`, `{op: "pin", name, at, note?}`, `{op: "where"}` | The Journey scene: a copy of the owned region map without the module's pins, scaled in miles, with one party marker. `move` slides the marker and answers with the miles covered along the way. `pin` adds a place the party knows. The marker is a tile, not an actor (no dialogs, nobody owns it). With no owned region map for the area it says so. |
| `town {place, map: "<id>"}`, `{op: "pin", place, name, at, note?}` | Opens a town map (kind "town") as a copy without the module's pins, with the party marker. Pins link to pages of a player-visible journal "Places you've been" made by the tool, holding only the one line the DM gives. |
| `dress {place?, props: [{kind: "campfire" \| "cart" \| "bedrolls" \| "stall" \| "barricade" \| "crates" \| ..., at, lit?: true}]}` | Drops props from a small library of Forgotten Adventures pieces onto any place (a camp on a clearing, a cart across a road, stalls on a street). A lit prop gets a light. Fast enough for mid-play. |
| `build {place, kind: "room" \| "yard", ...}` | Piece-built maps for when nothing ready fits: `room` (one to four joined rooms from a short furniture list: taproom, shop, bedroom, cellar, shrine, storeroom) and `yard` (cobbles or dirt, building footprints under fading roofs, a well, a cart, fences). Built to MAP-CONVENTIONS with `map-kit.js`, walls and doors included. **Not for mid-play** (decision 3). |
| `places {}` | Every place made: name, source map, date made, last used, tokens left on it. `{older: N}` lists those unused for N days as a tidy-up list for Dustin. It deletes nothing. |
| `catalogue {op: "scan" \| "show", id?}` | See above. |

Rules inside the macro:

- A place name is the key. `open`, `cast`, `dress` and `reveal` default to the scene the
  players are on.
- "The party" is every non-GM user's assigned character. Tutorial copies are never included.
- A token is placed from the actor's own prototype token, so vision (Night Vision and so on)
  comes with it. PC tokens already on that scene are left where they are.
- A copy shares the image files of its source, so a place costs a few kilobytes.
- Every action is safe to run twice.
- Anything that fails is reported in the answer in one line; the macro never throws half-way
  and never opens a dialog.

### How the DM uses it (text for the DM kit, about 2 KB)

New section "Places on the fly (Scene Maker)" in `CLAUDE.md`, after "Using Foundry", with the
action table and these rules:

- Put a map up only when positions matter. Arriving somewhere, a talk, a shop, an uneventful
  road: words, or the Journey scene.
- Order of choice: the book's own scene for a published place; else `find` and `open` the best
  ready map under the place's name; else words. Never `build` during play.
- Write the story beat and one question to a named PC first, then call `open`. Never describe a
  map before `open` has answered, and describe what is really on it (the `says` line, ways in).
- Foes: choose who and how many by the fight rule, then `cast` them hidden; `reveal` when a PC
  could see them; then `> Combat:` lines as now. A published encounter uses the book's numbers.
- Coming back to a place: `open` with the same name. What was left there is still there.
- A journey played by Stages: `journey show` at the start, `journey move` each Stage.
- A named town from a book: only what the owned books say about it. A place from Dustin's own
  campaign plan has no book map: play it in words and open a street or market map when
  positions matter.
- Before the session, while refreshing "Next up": for each likely scene mark `map ready` (a
  place is prepared: `open ... go: false`), `map on arrival` (a catalogue id is noted) or
  `words only`. This is the time for `build`.

Edits to existing text, each as small as possible:

- "Using Foundry", first bullet: add "For a place with no scene yet, see Places on the fly."
- "Think ahead", the "No dead air" bullet (if the video findings build has landed it): replace
  "Never build or dress a map during play: a place with no map is played in words, with a title
  card." with "Never piece-build a map during play. A ready map may go up with the Scene Maker
  (`open`), which takes seconds; a place with no fitting map is played in words, with a title
  card."
- `campaign-log.md`, "Likely scenes (map ready / words only)": becomes "(map ready / map on
  arrival / words only)".
- "Skip dead time": add one clause pointing a journey played by Stages at `journey`.

## The three builds

**Build 1: ready maps and foes.** Catalogue (all ready battle maps, looked at one by one),
`find`, `open`, `cast`, `reveal`, `places`, `catalogue`. This alone answers Dustin's question.

**Build 2: journeys and towns.** Region and town entries in the catalogue, `journey`, `town`,
pins, the "Places you've been" journal. Measure each region map's miles per pixel from its
printed scale bar.

**Build 3: dressing and piece-built maps.** Prop library (download the free FA pieces needed),
`dress`, `build room`, `build yard`.

## What it touches

- New: `Malus DM\foundry\scene-maker.js`, `map-catalogue.json`, `prop-library.json`; running
  copies in `Data\worlds\malus\dm-helper\`; free FA pieces under `Data\assets\fa-free\`.
- World: macro "Scene Maker" (DM Tools folder); scene folders "Places", "Ready maps: Racooze"
  and (builds 2) "Journeys and towns"; actor folder "Places: cast"; journal "Places you've
  been". Existing scenes, actors and journals are read and copied, never changed.
- DM kit: `CLAUDE.md` (one new section, four small edits), `campaign-log.md` (one line).
- Repo: `tools\sync-to-repo.ps1`, then commit and push. Catalogue and code go in; no map
  images, no premium content.
- Not touched: `dm-helper.js`, `bridge.py`, `panel.js`, `narrator.js`, module files, the
  original map scenes, any stat block.

## Out of scope

AI-painted maps; paid Racooze or FA content; deleting anything; choosing or scaling the number
of foes; shops and merchants; adding walls to wall-less ready maps (a later job for favourites);
multi-floor scenes beyond linking floors in the catalogue; changes to the travel rules
themselves (those belong to `briefs/video-findings.md` Build 3).

## Before you start

- Thread "Implement the video series findings" is building now and edits `CLAUDE.md`,
  `campaign-log.md`, `dm-helper.js` and uses Foundry. Thread "Add five new DM and table tools"
  is waiting on Dustin. **Do not write `CLAUDE.md` or `campaign-log.md`, and do not drive
  Foundry, until the video findings thread says it is clear.** Work that can go ahead at once:
  the catalogue (reading images), `scene-maker.js`, and its tests outside Foundry.
- Back up first: the world (`Backups\pre-scene-maker-<date>`), `CLAUDE.md` and
  `campaign-log.md` (`.pre-scenemaker.bak`).
- Check nobody but the GM is logged in (DM Helper `status`) before driving Foundry.

## Coordination

- Dustin's answer to question 3 changes one bullet of `briefs/video-findings.md` section (j).
  That thread has been told (2026-11-18) and asked to say when it is done with the DM kit files.
- `geo` ("Places you know", video findings Build 1) is a list of places and travel days. The
  Journey scene's pins are the same places on a map. They stay separate tools; the DM adds a
  place to both when the party learns of it.

## How to check it worked (in Foundry, for real)

Build 1:
1. `find {want: "roadside inn"}` and `find {want: "forest clearing"}` each return sensible
   maps, best first. `find {want: "dwarf hold throne room"}` says nothing fits.
2. `open` a clearing as "Test clearing": a new scene in "Places", gridless, 2 yd a square,
   darkness matching the world hour, each PC token at the way in, none inside a wall, each with
   its own vision. Time from call to answer under 10 seconds. Look at it with `get-scene-image`.
3. `open` the same name again: the same scene, no second copy, tokens not doubled.
4. Set the world date to winter and `open` a second place from a map with a winter variant: the
   winter art is used. Set the hour to night on a map with night art: that variant is used. Put
   the date and hour back.
5. `cast` three of a Core creature hidden at a named spot: no dialog appears, the tokens are
   numbered and hidden, and the imported actor's system data is identical to the compendium
   entry (compare the JSON). `cast` an unclear name: it lists the choices and places nothing.
6. `reveal` one; start a fight with a `> Combat:` line through the panel; the tokens join.
7. From the "Dustin (Player)" login: the scene shows, his token moves, fog works on a walled
   map, hidden foes cannot be seen, and no module pin or GM note is visible.
8. Every ready map in the catalogue: open each once with `go: false` in a loop and report any
   whose way in fails the wall check. Delete those test copies afterwards.

Build 2: `journey show` on the Reikland map shows no module pins; `move` between two pins
reports a believable distance in miles against the printed scale; a pin made with `pin` opens
only its one-line page for a player. `town` the same.

Build 3: `dress` a campfire on the test clearing (tile plus light, visible to the player
login); `build room` a taproom and `build yard`, then check each picture against
MAP-CONVENTIONS (no label in a street, roofs fade, doors open).

Last, a rehearsal through the DM kit with no players on: "we leave town by the north road, are
set upon at dusk, and reach a village inn". Check that the DM writes the beat before the tool
call, picks maps by `find`, casts foes hidden, never moves a PC, and that no reply waits more
than about 30 seconds on tools.

A build is finished when these have been run and the reply says what was checked. Then: memory
(`map-maker-design.md`), the DM kit, and the repo.

## Build notes (2026-11-18, written while building; the code is the reference)

- Code, catalogue, prop library, tests and the DM-kit text: `builds/scene-maker/` in project files
  (`new/scene-maker.js`, `new/map-catalogue.json`, `new/prop-library.json`, `dm-kit-section.md`,
  `patch_kit.py`, `test/*.test.mjs` offline, `tests/*.js` in Foundry). 22 offline tests pass.
- Journeys: one Journey scene per owned region map, named "Journey: <map title>", in the folder
  "Journeys and towns"; `journey` without `map` uses the last one. The module's own pins are dropped,
  but their names (and hidden GM labels) are kept privately as a gazetteer, so `move {to: "Bögenhafen"}`
  works; `where` marks those as "not pinned". Pins are a Note (opens the one-line page; players see it
  with map notes on) plus an always-visible text label.
- Scales, checked: Reikland 2.5 mi / 50 px (the map has no printed bar; Weissbruck to Altdorf comes
  out 51 miles in a straight line against the book's 60-mile canal); Altdorf to Bögenhafen and
  Saponatheim match their printed bars; Middenland is within 2%. Böhrn and the EiS town maps have no
  scale, so no distances are given. The maps disagree with each other (Altdorf to Bögenhafen is 105
  miles on the Core map, about 139 on the EiS map), so each answer says "by this map's scale".
- The EiS "Altdorf to Bögenhafen" map shows the published adventure's route as red dots (all premium
  content is player-viewable by Dustin's choice); the Core Reikland map is the default.
- Props come only from files already on the PC: FA free pieces in `Data/assets/fa-free` (from
  `fa-fetch-tutorial.py`) and the JB2A free module's animated campfire, bonfire and brazier.
  The FA download host is blocked from the cloud; more pieces would be fetched on the PC.
- `build` refuses while any player is logged in unless `break: true`; it never replaces a scene.
- v14: tiles, drawings, notes, lights, walls and tokens are given the scene's first level, as the
  tutorial builder does.
