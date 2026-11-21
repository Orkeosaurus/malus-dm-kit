# Build brief: region maps for where the party is and for travel

Design thread: "Use region maps for travel and location", 2026-11-20 (Fable, high effort). Build
on Opus, in the repo (workflow rule 8), then the PC step.
Status: **Builds 1 and 2 LIVE.** Build 1 PASSED in Foundry at e56a443 (2026-11-20), Build 2 at 2e27370
(2026-11-21, thread "Build region-map travel"). Later: roads and rivers as a network. Both rounds are
answered by Dustin, 2026-11-20. Spec issue: #20 on the repo.

## Goal

Dustin, 2026-11-20: "new rule: use the region maps to show us where our tokens are in the world
and for travel between regions". Then: "let us drag our tokens", a link to Gitzman's fan map
("would this map be able to be incorporated for everywhere else?") and "could the map also have
tokens for places we've visited".

At any moment the table can see where each player character is in the world, on a real map.
Each player drags their own token to say where they go, the DM plays the road, and a journey
that leaves one map carries on across the next. Places the party has been are marked. It works
for any campaign and any part of the Old World, and with another setting's maps if the
catalogue is swapped.

## What exists today (read from the code, main 34ffbce)

- `dm-kit/foundry/scene-maker.js`, section "maps the party travels on": `journey {show, move,
  pin, where, maps}` and `town {...}`. `journey show` copies one owned region map into a scene
  "Journey: <title>" (folder "Journeys and towns"), with no module pins, no vision, gridless,
  the module's own miles scale, one **party marker that is a tile** (nobody owns it, nobody can
  drag it), pins only for places the party knows (a Note plus a banner Drawing, each opening a
  line in the journal "Places you've been"), and a private gazetteer of the names on the
  module's own pins.
- `dm-kit/foundry/map-catalogue.json` knows five region maps (`reikland`, `barony-bohrn`,
  `altdorf-bogenhafen`, `saponatheim`, `middenland`) and four towns. Nothing says where one map
  sits on another, so there is no position in the world and no crossing from map to map.
- `dm-kit/CLAUDE.md` tells the DM to use the Journey scene only for "a journey played by
  Stages". In practice it is hardly ever on the table. "The table with no map" puts the GM
  screen painting up instead.
- `dm-kit/voice/foundry-module/malus-narrator/watch.js` `onToken` reports every token move to
  the DM's digest in yards with a place label; `dm-kit/panel/watch.py` words the line. Neither
  knows a travel map (miles, town names).
- The DM Helper's `geo` ("Places you know": days between places, in words) and the map pins are
  separate tools (decision of 2026-11-18). That stays.

## Maps Dustin has (looked at on the PC, 2026-11-20)

Files under `%LOCALAPPDATA%\FoundryVTT\Data\modules\<module>\`. Premium art: never in the repo.

| Level | Map | File | Notes |
|---|---|---|---|
| World | Gitzman's "Super Huge, Detailed Map of the Warhammer Old World" | to fetch, see "The world sheet" | fan-made, 29,952 x 22,528 px, year 2522; NOT YET SEEN (the cloud cannot reach the site) |
| World | Karaz Ankor | `wfrp4e-dwarfs/assets/maps/karaz-ankor(-unlabeled).webp` | Empire to the Dark Lands, 7087 x 10004; labelled version marks skaven lairs and fallen holds |
| World | Tribes map | `wfrp4e-tribes/assets/maps/tribes-map.webp` | every greenskin tribe marked, no unlabelled version: the DM's eyes only, never a travel map |
| Empire | The Empire | `wfrp4e-zoo/assets/maps/empire-map.webp` | every province and town named, printed bar 0 to 150 miles, 4232 x 2739 |
| Empire | Sea of Claws chart | `wfrp4e-soc/assets/maps/sea-of-claws(-unlabeled).webp` | north coast, Norsca, the Wasteland, 13867 x 8799 |
| Province | The Reikland | `wfrp4e-core/maps/reikland.webp` | 6800 x 4403; in the catalogue |
| Province | Grand Duchy of Middenheim | `wfrp4e-middenheim/assets/maps/middenheim-surrounds(-unlabeled).webp` | bar 0 to 20 miles; in the catalogue as `middenland` |
| Province | Nordland coast | `wfrp4e-soc/assets/maps/nordland.webp` | L'Anguille to Salkalten, bar 0 to 300 |
| Local | Altdorf to Bögenhafen, Duchy of Saponatheim | `wfrp4e-eis/assets/maps/...(-unlabeled).webp` | in the catalogue |
| Local | Barony of Böhrn | `wfrp4e-core/maps/barony-of-bohrn.webp` | an example barony with no fixed place: stays a stand-alone map, off the chain |
| Local | Imperial Zoo expeditions 1 to 3 | `wfrp4e-zoo/assets/maps/expedition-N.webp` | crops of the Empire map |
| Town | Altdorf, Bögenhafen, Weissbruck, Middenheim | in the catalogue | |

Up in Arms and Winds of Magic have no travel maps. Most provinces (Averland, Stirland,
Talabecland, Ostland and others), Bretonnia, Kislev, Tilea, Estalia and the Border Princes have
no official map of their own.

## Decisions (Dustin, 2026-11-20; do not re-ask)

Round 1, 04:43 UTC: "let us drag our tokens. recommended all else".

- **R1-1 Our tokens.** Each PC has their own token, with their own token picture, on a travel
  map. Together when the party is together, apart when it splits. This replaces the single party
  marker of 2026-11-18. PCs only: hirelings travel with their employer unseen, and nobody else
  appears on a travel map.
- **R1-2 Who moves them.** **The players drag their own tokens.** (He turned down the pick that
  only the DM moves them.)
- **R1-3 When the map is on the table.** Whenever no battle map is up, the table shows the
  closest map that has the party on it: a book town's map in that town, else the region. That
  covers the road, arriving, leaving, and talk in a place with no map. The GM screen painting
  stays for before the recap, breaks and the end of the night. Any player can also open the map
  from the scene bar at any time.
- **R1-4 Travel between regions.** All the maps are linked in one chain so one position shows
  on every map that covers it. A journey is shown on the closest map that holds both ends
  (Reikland to Middenheim steps out to a wider map and back in on arrival). A land with no map
  of its own is played on the wider map.
- **R1-5 The route.** The trail goes through the towns passed and stays on the map as a dotted
  line. Miles read off a map are rough; the book's days and Stages decide how long a journey
  takes. Marking every road and river so tokens follow them is left for later.

Between the rounds, 04:44 to 04:46 UTC:

- **Gitzman's map "for everywhere else": yes.** It is the one continuous sheet every other map
  is tied to, and the map shown wherever Dustin owns no official one. Official maps stay in use
  where he owns one. It stays on the PC, never in the repo.
- **"Tokens for places we've visited": yes.** A place gets its marker by itself when the party
  arrives, and it opens that place's line in "Places you've been". A place only heard of gets a
  fainter marker.

Round 2, 04:48 UTC: "recc" (recommended) to all five.

- **R2-1 What a drop means.** Dropping your token says "I go there". The DM is told where each
  token was dropped and how far that is, then plays the road (days, Stages, weather, events). A
  line shows the leg. The token stays where it was dropped. If something stops the party on the
  way, the DM says where and the token is put back at that point on its own line. That is the
  only time anything but the player's hand moves it.
- **R2-2 Travelling together.** Each player drags their own token; a PC whose token did not
  move has not gone. A player who says in words that they go along has their token brought to
  the others by the DM. A token dropped away from the rest is asked about before it is played
  as the party splitting.
- **R2-3 Town maps.** The same on a book town's map: drag your token to the district or pinned
  place you head for. No travel rules inside a town. Battle maps stay exactly as they are.
- **R2-4 Places of the campaign's own.** Frohnbach is on no book map. The build puts its pin in
  the Reikwald between Altdorf and Bögenhafen (campaign-arc: on the river Frohn, deep in the
  Reikwald, half a day past the Hooded Man ferry), shows Dustin a picture, and he drags the pin
  if it is wrong. Any place of a campaign's own works the same way.
- **R2-5 The fan distance table** ("WFRP Travel Distances Guide", Jackdays, on the same page).
  The DM uses it for miles between towns where the owned books give none; the book wins where
  it speaks. The build reads it first and drops it if it is poor.

After round 2, 04:49 UTC: **"could there be a /map command for players"**: yes. `/map` in the
chat opens the map with the party on it, on that player's screen only, as `/rules` works:
nothing is posted and the DM is not told.

Standing rules this build keeps: pre-made maps first, nothing drawn; maps gridless; nobody on a
map unless the story put them there; tools generic; the DM never moves or chooses for a PC; the
DM uses only owned books for what it SAYS about a place (a name printed on a fan map is a name
and a position, nothing more); a build never deletes from the world.

Mine, not Dustin's (cheap to change, say so if he objects): where an official map has an
unlabelled version and the labelled one shows secrets (the Karaz Ankor skaven lairs, the Enemy
in Shadows route dots, the Middenheim ruins and tombs), players get the unlabelled one; the
Reikland, Empire and Nordland maps keep their printed names. Each PC's leg is drawn in that
player's colour. Tokens are not snapped to towns.

## Out of scope

- Roads and rivers as a network (tokens following them, exact road miles). Later, if wanted.
- Time passing by itself when a token moves. The DM still moves time with `pass`.
- Travel rules. `procedures/travel.md`, the DM Helper's `travel` and Sea of Claws voyages stay
  as they are; this build only shows and reports.
- Fog over unexplored parts of a travel map. Players see the whole map (decision of 2026-11-18).
- Markers for NPCs, pursuers, hirelings or offstage clocks.
- Battle maps and how PCs arrive on them (`open`, `make`, token placement).
- Merging the `geo` page with the pins.
- Putting Gitzman's map, any cut of it, or the distance guide's text in the repo.

## Design

### 1. The world sheet (Gitzman's map)

Page: `http://www.gitzmansgallery.com/shdmotwow.html` ("Download the map as a JPG"; a mirror link
is beside it). No licence is stated on the page; credits there go to Andreas Blicher, Alfred
Nunez Jr. and the Warhammer Maps page. Use: Dustin's private table only.

1. The PC step saves the JPG to `%LOCALAPPDATA%\FoundryVTT\Data\assets\malus-maps\old-world\`
   (outside the clone). If the PC cannot fetch it without a prompt, ask Dustin to save it there.
2. **Look at it before building on it.** A reduced copy (about 4,000 px wide) comes back to the
   build thread. Check: it is one continuous picture, names are readable at full size, no
   watermark or border that breaks the edges, whether it prints a scale. If it fails the look,
   stop and tell Dustin, and build with the fallback below.
3. A new script `tools/cut-world-sheets.py` (run on the PC, Pillow) cuts it by a list in the
   repo, `dm-kit/foundry/world-sheets.json`: one **overview** of the whole sheet reduced to at
   most 8,192 px wide, and **region sheets**, each a named rectangle saved at the best size
   that keeps its long side at or under 8,192 px (webp, quality about 80). At least: Bretonnia,
   Estalia, Tilea, the Border Princes, the Badlands, Kislev and Troll Country, Norsca, and the
   Empire in quarters at full detail (the provinces with no official map). The build chooses
   the rectangles after the look; each list entry holds `id`, `title`, `rect` in sheet pixels.
   8,192 is the cap because a remote player's browser has to hold the picture.
4. World coordinates are the full sheet's pixels (`wx`, `wy`). A cut knows its own rectangle,
   so a sheet's fit to the world is exact arithmetic.
5. Miles per pixel of the sheet: measured by the build from at least three pairs of towns whose
   distance an owned map with a printed bar gives (the Empire map's 150-mile bar, Middenheim's
   20-mile bar, the Enemy in Shadows bar). Write the value and its spread into
   `world-sheets.json`; if the pairs disagree by more than 15%, say so in the catalogue's `says`
   and in the tool's answers ("miles are rough here").

**Fallback if the sheet cannot be used:** the Empire map (Imperial Zoo) is the frame, its
pixels are the world coordinates, and the unlabelled Karaz Ankor map is the widest level. The
rest of this design is unchanged; lands outside both are then words only.

### 2. Tying the official maps to the world (the chain)

Each travel map in the catalogue gets `fit`: either `{sheet: "<world-sheets id>"}` (exact) or
`{ties: [{name, here: [x%, y%], world: [wx, wy]}, ...]}` with at least four places that are on
both the map and the world sheet, spread across the map. The engine fits an affine transform by
least squares and keeps the worst miss.

- Maps to tie: `reikland`, `empire` (new), `altdorf-bogenhafen`, `middenland` in Build 1;
  `sea-of-claws`, `nordland`, `saponatheim`, `zoo-expedition-1..3`, `karaz-ankor` in Build 2.
- A new catalogue entry may point at a picture instead of a pack scene (`source: {img,
  width, height, miles_per_px}`), for a map whose module has no scene, and may name the
  picture players see (`art`: the unlabelled file) when it differs from the scene's own. The PC
  step first lists the scenes in `wfrp4e-zoo.scenes`, `wfrp4e-soc.scenes` and
  `wfrp4e-dwarfs.scenes` (`node tools/world-change.mjs read ...`) so each entry uses the pack
  scene where one exists.
- The tying job, as in the token placement brief's marking job: the PC step exports each map
  reduced with a per cent grid drawn over it; Claude reads the shared towns off both pictures
  and writes the ties; the PC step draws a **proof** (the child map's outline and its tie towns
  drawn on the world sheet) and Claude looks at it. A tie set passes when no tie misses by more
  than 3% of the map's width. Hand-drawn maps bend, so a pass is "towns land on the right
  town", not survey accuracy.
- A town map is tied by one point (`at: [wx, wy]`): everywhere inside it is that point in the
  world. `barony-bohrn` has no `fit` and stays a stand-alone map.

### 3. The engine (new, pure code)

`dm-kit/voice/foundry-module/malus-narrator/travel-geo.js`: no Foundry calls, tested with
`node --test`. It holds: the affine fit and its inverse; map point to world and back; which
maps cover a world point; **the resting map** for a set of points (R1-3); **the leg map** for
two points (R1-4); straight miles and compass direction; the point a given part or miles along
a leg; nearest names from a list of pins and gazetteer entries, with "known" kept apart from
"printed but not known"; whether one point is apart from a group.

Choosing a map: among the maps that hold every point (with a 2% margin), take the one showing
the fewest miles across; an official map beats a world-sheet cut that shows a similar span; a
book town's map wins when every point is at that town. The overview is the last resort.

### 4. PC tokens on travel maps (new module file `travel.js`, same folder)

It runs in the one table GM window, like `watch.js`, and exposes `globalThis.MalusTravel` for
the Scene Maker and the DM Helper.

- A travel scene carries in its flags its map id, its transform to the world and its miles per
  pixel, written by the Scene Maker when the scene is made or first shown after this build.
- **Each PC of the campaign has one real token of their own actor on a travel scene**, so the
  player who owns the actor can drag it. Which actors are "the PCs": the same test `open` uses.
  Token: the actor's own picture, name always shown, no bars, rotation locked, no vision, sized
  to about 1.5% of the map's short side. PCs at the same point are fanned in a small ring when
  the tool places them, so every picture can be seen and grabbed.
- **State** lives in the flags of the "Places you've been" journal of that space (campaign or
  sandbox): each PC's world position with the time it was set, the last 60 legs, and the
  visited list. It is in every world backup and survives `rebuild`.
- **A drag** (`updateToken` with x or y on a travel scene, on a PC's token): work out the world
  point; keep the old point as the leg's start; save the state; move that PC's token on the
  other travel scenes that already hold one (a token whose point is off a map is parked at the
  nearest edge and hidden, never deleted); draw the leg; queue one `travel` event for the DM's
  digest. Nothing else changes: no time passes and no scene switches.
- The move's animation is switched off on travel scenes (a drag across a province must not
  crawl for ten seconds). Check on v14 which option does it.
- The leg line: Foundry drawings may have no dashed stroke. Use a dotted look if there is a
  cheap way on v14 (small dots as one batch, at most 40 a leg); else a thin line at 60%. Legs
  older than the current journey fade to 30%. `journey {op: "trail", clear: true}` hides them.
- `watch.js` `onToken` leaves travel scenes to `travel.js` (no yard line for them).
- The digest line (`watch.py`), one per PC per digest, the last drop winning:
  `- <PC> (<player>) dropped their token on "The Reikland" at Weissbruck (printed on the map,
  not pinned), about 21 miles south-west of where it stood (Altdorf).` Added when true: `The
  others' tokens are still at Altdorf.`; `That is far from the others: ask before playing a
  split.`; `The table is on "<scene>".`; `A fight is running.` A PC played from the GM window
  is worded as that player's, as today.

### 5. Scene Maker `journey` (changed) and `town`

| Op | Does |
|---|---|
| `show {map?, go?}` | With no `map`: the resting map for where the PCs are. Makes the scene if needed, puts each PC's token at its world position, activates it. `map` forces one. |
| `where {}` | Each PC's place in words (nearest pinned name, then nearest printed name marked as not known), who is together, miles between groups, and which maps can show it. |
| `set {who \| "party", at, why}` | Puts tokens where the STORY has put them: the first placement of a campaign, a correction, being carried off. `why` is required. |
| `halt {who?, at}` | A stop on the way (R2-1): `at` is a part (0.4), miles from the start, or a place. Only back along that PC's own last leg, never past its end. |
| `bring {who, to}` | After that player said in words that they go along (R2-2), or for an away PC travelling "with the party" by `procedures/whos-at-the-table.md`. |
| `route {who?, via: [...]}` | Redraws the last leg through the named towns (R1-5) and answers with the longer miles. |
| `pin {name, at?, note?, visited?}` | A place the party knows. `visited: true` is the solid marker; without it the fainter "heard of" one. |
| `arrive {place?, note?}` | Marks where the party stands as visited, under that name. |
| `trail`, `maps` | As above; `maps` lists the chain. |

- `move` (the old party marker) answers that players drag their own tokens and names `set`,
  `halt` and `bring`. On an existing Journey scene the old marker tile is hidden, not deleted.
- **Visited by itself:** `open`, `make` and `town` call `arrive` when the party's world position
  is known. A place name that matches a pin or a printed name within reach becomes visited; a
  new name gets a visited pin at the party's point, unless a visited pin is already within
  about three token widths (an inn in a town the party has already reached adds nothing to the
  wide map).
- Pin looks: visited is today's pin (icon, dark banner with a gold edge). Heard of is smaller,
  60% opaque, with a plain edge. Both open the place's line in "Places you've been". Pins are
  kept as world points, so a place pinned on one map shows on every map that covers it.
- `town` scenes get the PCs' tokens the same way (R2-3). Inside a town the digest line names the
  pin or printed district and gives no miles when the map has no scale.
- A campaign's own place (R2-4): `pin {name: "Frohnbach", at: ...}`. Pins on a travel map are
  not locked for the GM, so Dustin can drag one; `travel.js` reads the new spot back into the
  world state when a pin's note is moved.

### 6. `/map` for players (new module file `map-command.js`)

Wired like `rules.js`: the core `chatMessage` hook and Chat Commander, asked once, never posted.

| Typed | Does, on that player's screen only |
|---|---|
| `/map` | Opens the resting map (the same one `journey show` would pick). |
| `/map out`, `/map in` | The next wider or closer map that holds the party. |
| `/map <name>` | A map by name or id ("empire", "reikland", "old world"); an unclear name lists the choices. |
| `/map back` | Back to the scene the table is on. |

- It views a scene (`scene.view()`); it never activates one, so nobody else's screen changes.
- A travel scene that does not exist yet is made by the table GM window on request (a module
  socket message handled in `travel.js`), with the PCs' tokens in place. With no GM window on,
  it says so in a notification.
- A drag made while looking through `/map` counts like any other drag (R2-1).
- The "Talk to the DM" panel gets a "Map" button that runs `/map`, and a second press runs
  `/map back`.
- It works from the GM window too. Sandbox scenes give the sandbox's maps.

### 7. The DM Helper

`status` gains one line from `MalusTravel`: where each PC is in the world, in words, and who is
together. Nothing else in `dm-helper.js` changes.

### 8. The DM's instructions (`dm-kit/CLAUDE.md`; the sandbox's `SANDBOX.md` where it mirrors them)

- "The table with no map" becomes: when no battle map is up, `journey show` (R1-3). The GM
  screen painting is for before the recap, a break and the end of the night. The rule that a
  scene switch resets the sound stays: play the mood of the place being narrated.
- New paragraph under "DM Helper: eyes on the table": **a token dropped on a travel map is that
  player saying where their PC goes** (R2-1). Answer it: say what the road is and how long (the
  owned book first; else the fan distance table, named as such; else the map's rough miles),
  read `procedures/travel.md`, ask the others by name whether they go too, then play it and
  `pass` the time. A drop far from the others: ask that player before treating it as a split.
  A drop while a scene or a fight is running is a wish to leave, not a departure. Never move a
  PC's token to choose for them: `halt`, `bring` and `set` are the only tools, each for the case
  written beside it.
- The Scene Maker table: the new `journey` row, and "Skip dead time" and the travel bullets
  point at it. The `travel.md` procedure gets one line at Arrival: `journey arrive`.
- A name printed on the world sheet that no owned book covers: the DM may say the name and
  where it lies, and plays what is there by the owned-books rule as it stands.
- Players have `/map` and the panel's Map button: mention it once when the map first goes up,
  and never treat a player looking at a map as an action.
- If R2-5's table is kept: where it is, how to grep it, and that it is a fan table.

## Builds

**Build 1 (ships first): the chain and the drag.** The world sheet fetched, looked at and cut;
the engine and its tests; ties for `reikland`, `empire`, `altdorf-bogenhafen`, `middenland`;
PC tokens, the drag, the digest line; `show`, `where`, `set`, `halt`, `bring`, `pin`, `arrive`;
visited and heard-of pins; `/map` and the panel button; the `status` line; the DM's instructions; Frohnbach's pin and the
picture for Dustin; the party's tokens set at the campaign's present place (on the Reikwald
road short of Frohnbach, by `set` with that `why`).

**Build 2:** the other ties (`sea-of-claws`, `nordland`, `saponatheim`, the Zoo expeditions,
`karaz-ankor`); town maps with tokens (R2-3); `route` and the trail's look; the fan distance
table read, judged and either wired into the DM's instructions or dropped (R2-5); the sandbox
(its own state, its own PC copies, one line on the test card).

**Later:** roads and rivers as a network.

## What it touches

- New: `dm-kit/voice/foundry-module/malus-narrator/travel-geo.js` and `travel.js`,
  `map-command.js` beside them, `tools/test/travel-geo.test.mjs`, `tools/cut-world-sheets.py`,
  `dm-kit/foundry/world-sheets.json`, `dm-kit/build-test/region-travel/` (export, proof and
  test scripts).
- Changed: `dm-kit/foundry/scene-maker.js` (the journey and town section, `open`, `make`,
  `sourceScene`), `dm-kit/foundry/map-catalogue.json` (`fit`, `art`, the new maps),
  `dm-kit/voice/foundry-module/malus-narrator/watch.js` (hands travel scenes over) and the file
  that starts the module's parts, `dm-kit/panel/watch.py` and `test_watch.py` (the `travel`
  line), `panel.js` in the module (the Map button), `dm-kit/foundry/dm-helper.js` (`status` only), `dm-kit/CLAUDE.md`,
  `dm-kit/procedures/travel.md`, `dm-kit/sandbox/SANDBOX.md`, `tools/deploy-map.json`
  (`world-sheets.json`), `.claude/settings.json` only if the cut script needs a new allow-list
  line, and then only on Dustin's word.
- On the PC, outside the repo: `Data\assets\malus-maps\old-world\` (the sheet and its cuts).
- In the Foundry world, by the PC step after a world backup: the travel scenes with PC tokens,
  the hidden old marker, the state on "Places you've been", Frohnbach's pin.
- Other builds in these files: token placement (`scene-maker.js`, `map-catalogue.json`,
  `dm-kit/CLAUDE.md`), the campaign memory tickets (`dm-kit/CLAUDE.md`, `bridge.py`), the
  sandbox thread. Pull first and keep out of lines an open build is changing.

## How to check it worked

In the cloud, before the push (`node --test tools/test/*.test.mjs`, the panel tests,
`node --check` on each changed script, a parse of each changed JSON file), on three made-up
maps (a world sheet, a province tied to it by five towns, a town at one point):

- A fit from five ties puts each tie town within 1% of where it should be; a sixth town not in
  the ties lands within 3%; four ties in a line are refused with a plain reason.
- World to map and back returns the same point. A cut sheet's fit is exact.
- The resting map: all PCs in the town gives the town; one PC outside it gives the province; one
  PC off the province gives the world sheet.
- The leg map for two towns in different provinces is the wider map; for two towns in one
  province, that province.
- A drop 21 miles south-west of a town words as that, with the nearest pinned name first and a
  printed name marked "not pinned".
- A drop far from the others is flagged; one beside them is not.
- `halt` at 0.4 of a leg lands on the leg; `halt` past the end is refused.
- A new place 2 token widths from a visited pin adds no pin; one 30 away does.
- `/map`, `/map out`, `/map in`, `/map reik`, `/map back` and an unknown name each resolve to the
  right map id or the right refusal (the command's parsing and choice, tested without Foundry).
- `watch.py` words one `travel` line per PC from several drags, the last drop winning, and
  still words an ordinary battle-map move in yards.

In the PC step (`docs/agents/pc-step.md`; players out, world backup first), a test script in
`dm-kit/build-test/region-travel/`:

- The proofs for each tied map, LOOKED AT by Claude: tie towns sit on the same towns on the
  world sheet.
- `journey show` with the PCs set at Altdorf opens the Reikland; each PC has one token, owned by
  its player (`testUserPermission` for each player user says OWNER on the token's actor), and
  each player user may view the scene from the scene bar.
- A drag made by the script as each PC's owner (the hook's own entry point, as in the watch
  tests): the state changes, the token on the Empire map follows, a leg is drawn, and the bridge
  receives the `travel` line with the right names and miles. A drag off the Reikland's edge
  parks that token hidden on the Reikland and shows it on the wider map; `show` then picks the
  wider map.
- `/map` run for a player user views the resting map on that client only: the active scene and
  every other user's viewed scene are unchanged, no chat message is made, and `/map back`
  returns. With the scene missing, the GM window makes it and the player's view follows.
- `halt`, `bring`, `set` and `route` each do what the table above says, and none of them fires a
  digest line as if a player had moved.
- `open` of a place at the party's point adds one visited pin; a second place beside it adds
  none; `pin` without `visited` gives the fainter marker; both open their page.
- `get-scene-image` of the Reikland with tokens and pins, and of one world-sheet cut, LOOKED AT:
  tokens can be seen and told apart, pins read, nothing covers a town name badly.
- Timing: `show` under 4 seconds on a scene that exists; a drag's bookkeeping under half a
  second; the largest sheet loads in the GM window without a texture warning.
- `rebuild` of a travel scene keeps tokens, pins and trail.
- The picture of Frohnbach's pin goes to Dustin.
- The test's own scenes are named "zz Travel test" and are binned by the script's `--cleanup`
  after Dustin's OK.

A rehearsal through the DM kit with no players on: with tokens at Altdorf, a drop at Bögenhafen
gets an answer that names the road and the days, asks the others by name, moves no token and
passes no time until told; a drop far from the others gets the question; the reply never states
a fact about a town no owned book covers.

Only Dustin can check, at his next sitting: dragging his own token from his player login, Sable
doing the same from her PC, `/map` from a player's screen, and how fast the big sheets load for her over the internet.

Finished (workflow rule 5) when the PC step has passed, it is pushed, the reply says what was
checked, and project memory (`region-travel-design.md`) says it is live.
