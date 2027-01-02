# Brief: places that age (ruins drawn by age, battlefields that remember)

Status: **Build 1 LIVE, PASSED on the PC 2027-01-01** (third run, 02deda14; #190 closed). **Build 2 LIVE, PASSED on the PC 2027-01-01** (fourth run, 9660c2d; #189 closed; left: #212) ("Build 2 as built", at the end). Dustin took every recommended answer of round 1 on 2027-01-01 3:35 AM ET ("recc"): don't re-ask.
Two builds, the third and fourth of the eight, each with its own PC test; the order is in `holy-days.md`. Build 2 starts when Build 1 has passed.
Design thread: "File new Foundry ideas" (on Opus 5.6, not Fable). Checked against main on 2027-01-01.
Spec issues: #190 (ruins, Build 1), #189 (battlefields, Build 2). They share one ladder of ages.
Build 1, with what its three PC looks found: "Build 1 as built", at the end.

## Goal

An old place looks its age when it is drawn, and a place where the party fought looks like it when they come back, only older.

## Decisions (round 1, questions 11 and 12)

1. Bodies, blood, scorch marks and broken doors stay after a fight.
2. Towns clean up within a day or so. In the wild it goes to bones over weeks.
3. Dwarf stone looks one step younger than its years. Wood, rope and cloth rot as fast as anyone's.
4. These are looks, and a table choice where the books are silent: no owned book gives a rate of decay.

## Build 1: ruins by age

- **One ladder**, in one new file both builds read: `fresh`, `days`, `weeks`, `years`, `decades`, `centuries`, `millennia`.
- **`make` takes `age`**: `decades`, `centuries`, `millennia` or a number of years, for `abandoned` dungeons and for the `ruin` kind. None given: as today.
- **Decades**: more dust and webs, some doors rotten (drawn broken, always passable), chests open and empty.
- **Centuries**: also roots or growth where the packs have them, up to three fallen passages, a flooded room or two.
- **Millennia**: also a third to half the rooms filled in, never one the DM named or one on the only way to it. If `now:` is given, its traces.
- **Dwarf-made** (`theme`): stone, ceilings and floods go by one step younger, wood and cloth by the true age. Other makers: as human work.
- Every room the DM asked for stays reachable: the maker's own path check runs after the ageing. The same name and seed give the same place.
- **The art**: installed packs first. The first PC step lists what they hold for roots, vines, rotten doors and shallow water; what is missing is left out.
- Flooded rooms and rotten doors are told to the DM in the maker's answer (depth "to the ankle", "to the waist"), with no new rule.

## Build 2: battlefields

- **The marks** are laid when the fight ends (`marks.js`'s own `deleteCombat` hook, in the table's window; never the round counter's end), from the fight's own record: a body where each NPC died, blood at Critical Wounds, scorch where fire or a
  Blast landed, a door the DM says was broken. At most 30 a map; the oldest small ones go first. They are tiles with a flag and a date, under tokens.
- **A body**: today a dead NPC's token stays and Monk's Bloodsplats draws it as a splat. That stays so while the place is fresh, so it can be looted and raised as
  now. When the place has aged a step the token is put away (`NPC().putAway`, as summoning does: hidden, never deleted) and a mark lies there. The mark is also
  written in the scene's `bodies` list that Reanimate reads (`bodiesSaid` in `summon.js`), with its kind: `flesh`, later `bones`. What was not looted is gone,
  unless the DM says it lies there still.
- **Time works when the place is opened again** (`open`, or the map activated after a `pass`), not in the background. Wild: after some days animals have been
  at it, after three weeks bones, after a year little. In a town or a house with people: gone after a day, a stain for a week. The DM's word wins:
  `marks {op: "keep" | "clear" | "clean", why}`.
- The DM gets one line on the return: what lies there, how old it looks. Facts, no smell or fear put into a PC.
- A **player character's body** is never touched by code. `rebuild` takes the marks away, as it does everything.

## Out of scope

Disease or a stench by code (the DM's call, by the books). Repairing or rebuilding a place. The home that fills up (#184, on hold), which can use the marks.

## What it touches

Build 1: `scene-maker-dungeon.js`, `scene-maker-themes.json`, `scene-maker.js` (`ruin`), `prop-library.json`, `guide/maps/make.md`. Build 2: new `marks.js` and
`marks-engine.js`, `scene-maker.js` (`open`, `marks`, `rebuild`), `effects.js` and `area-lasting.js` (read only: where a Blast or a fire was), `summon.js` (the
`bodies` list), `loot.js`, `sandbox.js` (the reset takes marks off), `guide/maps/open.md`. Shared, one build at a time: `scene-maker.js`, in both builds.

## How to check it worked

- Cloud: 200 made places at each age, human and Dwarf: every asked room reachable, the counts grow with age, Dwarf stone a step behind, the same seed twice.
- PC, sandbox: a picture of each age looked at; a sandbox fight with a death, a fire and a broken door, then `pass` of 2 days, 4 weeks and a year, with a return each time.

## Build 1 as built (2027-01-01; on main since cb82e796, pictures mended in 3df909b9 and 02deda14; PASSED on the PC)

Built on Opus 5.6, not Fable. The ladder is `dm-kit/voice/foundry-module/malus-narrator/ages.js`: pure, for Build 2 too (`LADDER`, `rungOfDays(days)`, `rungOf(words)`,
`younger(rung, steps)`, `pastYears(rung)`; a year is 400 days). What each age does is one row an age in the themes file's `"ages"`: `wood` by the true
age, `stone` by the age the stone looks (`younger: {"dwarf": 1}`). `make {age}` takes the words, a number, "300 years", "hundreds of years". The age is
kept with the seed, so a remake of the place (a picture drawn again, its sounds) is the same old place.

Readings of the brief, each easy to change in the `"ages"` rows:
- **A fall never cuts a room off.** Most made places have few passages that could fall, so where there are too few the maker adds the choked start of one
  that "once led on" from a room. About two falls in three are of that kind.
- **A filled room is not on the map** at all: its doorway ends in rubble, the picture shows earth in the rock, the answer names it. The DM's guide says to name the
  rooms that matter, since a tomb chamber nobody named can be one that is gone.
- **Doors**: a rotten one is a gap with broken wood drawn in it, no door in Foundry. Dwarf and Tomb King doors are stone, go by the stone's age, and are told as
  "fallen". A door the DM asked to be locked, and a secret one, never rots.
- **Dwarf at decades** looks as it did, but for its wood, dust and webs: no fallen stone, flood, roots or moss.
- **Natural caves and goblin works age too.** A few years are an ordinary abandoned place, and the answer says so.
- **Ruins**: walls come down, moss on what stands, young trees in the shells, no wood left at millennia, and then a third to half of the shells are only mounds.
  No floods: they have no rooms below ground.
- **Squatters** (`now:`): their things lie on top of the decay, and their rooms stay dry.
- **Water** is a picture. No rule, no slow squares.

**The art** (from the list of packs fetched to the PC, `fa-fetch.json`): roots (as a texture), mossy stone, still water, wood splinters and broken-wood piles. The packs
have no vines, no broken door and no open chest: vines are left out; the door is their splinters, or drawn; the open chest is drawn. Roots and moss are
drawn by code with the packs' pictures in them, so the answer can always name them.

**Who lives in an old hold** (Dustin, 2027-01-01, after he saw the pictures: Skaven or Goblins could live there too; "it depends on the location in the world",
"a table code rolls"). For an aged Dwarf place below ground where the DM gives no `now`, code rolls a d100 on the list for its range and draws that
people's signs; still no tokens. The table is `"holds"` in the themes file: eleven lists (three for the Worlds Edge, then the Grey, Black and Middle Mountains, the
Vaults, the Badlands, the Border Princes, Norsca, and the rest of the Old World) and twelve lost holds the books name, which beat the list.
- **The books have no such table.** WHO is theirs, named in each list's `from`; HOW OFTEN is ours, his to change. Goblins outnumber Orcs but where
  a book says otherwise (Tribes & Tribulations). "Nobody" is 20 to 45 in 100: in the Dwarf Player's
  Guide's table of tunnel conditions about a third to two fifths of the abandoned ones are held by somebody, but nearly every lost hold it names is.
- **Where it stands**: a lost hold named in `where`, or by its full name in the place's own name ("two days south of Karak Ungor" is not in it, and gets
  the list of the range round it); else `where: "<range or place>"`, a place by the travel maps; else where the party is.
  The ranges are circles on the world sheet, read off the towns and holds it knows, so a border between two is rough.
- The roll comes from the place's seed, and what was rolled is kept with it (`now`, or "nobody"), so a remake never rolls again. The DM's `now` always wins.
- Trolls and the other monsters the books put in lost holds have no signs of their own yet, so they are not on the table.

**Cloud checks**: `tools/test/ages.test.mjs`, `tools/test/places-that-age.test.mjs` (`PLACES=200` is the full count, 1.5 minutes, passed; 24 in the ordinary run),
`scene-maker-spots.test.mjs`. 432 places made without an age are the same as on main, to the last wall, thing and word (since the mend after the first PC step, but for the doors `shutTo` draws out).

**First PC step, 2027-01-01 (cb82e796): every scripted check passed, the pictures did not.** Mended in the cloud after it:
- Roots and still water were never loaded: `loadTextures` had its own list for places below ground. It now takes the painter's (`textureNames`).
- A fall that shuts a way looked like pebbles, and a fallen stone door anyone can step over like a boulder heap. Now a shut way has a heap from wall to
  wall (`made.heaps`, `drawHeap`), in places without an age too, and a stone door lies as flat cracked slabs (`drawSlab`).
- Filled-in rooms read as rugs: now earth and broken stone in the rock, soft at the edges, joined to the heap that leads to them (`paintFilled`).
- Mounds read as mist: now a lit, grown-over hump (`drawMound`). Moss has a green skin under its stones. Old wood and cloth have a grey-brown wash
  (`look.oldWood`), the squatters' own things none. Water has rings and a pale edge.
- **Older than this build:** a wide Dwarf doorway into a room's corner had a gap beside the shut door (82 of 1,571 doors tried, all Dwarf). `shutTo` draws the
  door out to the next wall. A map already made keeps its gap until it is made again.
- **Second PC step, 3df909b9: every check and the sandbox check passed; the pictures read right but for these**, mended after it: a statue, tomb, hearth or
  shelf now stands out of waist-deep water (`TALL`, `waterline`; they had vanished under it); still water is darker and calm (`look.waterAlpha`), ankle and waist
  plainly apart; roots come out of the walls (`drawRoots`) over a browned root mat; the wall has given way between a heap and the room it filled
  (`paintBreaks`); mounds have no hard edge; loose stones are the packs' own.
- **Third PC step, 02deda14: PASSED**, 42 checks, the sandbox check green (219 lines), and the pictures read right. Small things left: #208.
- Left as they are, older than this build: the campfire reads as a round table, the loot heap as confetti, a chest can stand partly under a pillar.

**PC step** (silent, no player in, about 15 minutes, a guess; on Dustin's yes, at its turn): main merged in first; both sound switches off
(`test-beds.mjs --switch off`, `test-fight-sounds.mjs --switch off`) unless they are off already; `deploy.ps1`; `node dm-kit/panel/claude-login.mjs`; then
1. `node dm-kit/build-test/places-that-age/test-ages.mjs --art`: what the packs hold, and that every picture the ages use is there.
2. `node dm-kit/build-test/places-that-age/test-ages.mjs`: nine old places in the sandbox, each checked (one in Karak Ungor and one by Ubersreik, for the table), on one sheet, `shots/ages.jpg` beside it: look at it.
3. `... --cleanup` bins them. Then the sandbox check, and the sound switches as the PC line says.

## Build 2 as built (2027-01-01; on main since d1ccd9d, pictures mended in 50e44ea and 9660c2d; PASSED on the PC)

`marks-engine.js` (pure: the ages, the looks, the DM's line) and `marks.js` (the Foundry half) in the narrator module, on `ages.js`'s ladder. The
record is the scene's flag `malus-narrator.marks` (`list`, `setting`, `said`, `keep`); each Tile has the flag `malus-narrator.mark`.
Every number is one row in `STAGES`, every picture one row in `LOOKS`, both in `marks-engine.js`.

- **While a fight runs** the table's window notes blood (a `critical` item made on a sheet) and scorch (somebody Ablaze, a fiery Breath, a fiery
  spell's area, and a Blast: `fight-blast.js` now calls the hook `malusBlast`, one line, the only change to the fight's code). A reload of that
  window in mid-fight forgets the notes; the dead are still found.
- **The fight ends** (`deleteCombat`, never the round counter's): Tiles for blood and scorch; each dead NPC on the tracker is recorded, its token
  left lying. Not recorded: a PC, a vehicle, the unconscious, a summoned creature that leaves nothing, a daemon or spirit (`bodyKind`).
- **Seen again**: the Scene Maker's `open` (before the map is shown), the DM Helper's `pass` and a hand on the calendar (the map that is up), and
  `marks {op: "list"}`. Nothing ages in the background.
- **The ages, in days.** Nobody lives there: a body torn from 1, bones from 21, a few scattered bones from 400, gone at 4,000; blood dried from 1,
  gone at 7 under the sky, a stain to 400 under a roof; a scorch faded from 21 and gone at 400 under the sky, faded from 400 under a roof;
  a door's splinters stay. Somebody lives there: the dead and the splinters gone from 1, blood and scorch a stain to 7.
- **Which it is** is read off the map: the catalogue's words for it (`open` writes `peopled` on the scene), a made place by its kind (a village
  or farm not abandoned). The DM's `marks {op: "place", people}` wins.
- **A body past fresh**: its token is put away (`NPC().putAway`), a Tile lies there, and it is in the scene's `bodies` list with `mark: true`, as
  flesh, then bones; a few scattered bones are not. One a Reanimate raised, or that was healed or taken off the map, leaves no mark.
- **The DM's word**: `marks {op: list | keep | age | clear | clean | door | place}`. A broken door is only ever the DM's word (`door`): the
  nearest door within three squares stands open, its splinters lie there.
- **The art** (the art rule: Foundry's and the packs' first; drawn by code only where they have nothing that reads right): blood, a
  scorch and a torn body are the module's own pictures, `malus-narrator/art/blood.svg`, `scorch.svg` (white, the Tile's tint colours
  them) and `body.svg`. The PC step's look (1-1) found why: Foundry's `explosion.svg` read as a cartoon star stamped on the map, and the
  dead one's own token picture, darkened, as a standing token switched off. A Bestial creature's torn body still is its own picture,
  darkened. Bones are the free packs' humanoid skeletons, a heap for a Bestial creature; splinters the packs' broken planks. A picture
  this PC lacks falls to the next in its row, and with none the mark keeps its words and is not drawn. A put-away dead token is hidden,
  not deleted: a Gamemaster's window still shows it faintly, a player's does not. Its fresh bloodsplat is taken off it (#212, 2027-01-02,
  `small-bugs-207-208-212-213.md`).
- Readings of the brief, his to change: blood is laid for a PC's Critical Wound too (it is not the body); "what was not looted is gone" is said
  in the line, nothing is taken off a sheet; a door is never mended by code; marks on a map somebody never opened through `open` count as wild.
- `rebuild` remakes the scene from its start, so flags and Tiles go with it; the sandbox's reset takes the flag and our `bodies` entries off.

**Cloud checks**: `tools/test/marks-engine.test.mjs` (9), `tools/test/marks.test.mjs` (10, a mocked Foundry). A review by a second reader found
three faults, mended: `pass` did not age the map, a raised body could come back, marks lay under a built map's floor Tiles.

**PC step** (silent, no player in, about 10 minutes, a guess): main merged in first; both sound switches off unless they are off already;
`deploy.ps1`; `node dm-kit/panel/claude-login.mjs`; then
1. `node dm-kit/build-test/marks/test-marks.mjs --art`: is every picture there.
2. `node dm-kit/build-test/marks/test-marks.mjs`: a world backup; a short fight of three nameless Humans in a sandbox clearing and a sandbox
   village with a death, a Critical Wound, a fire, a Blast and a broken door; then each seen again after 2 days, 4 weeks and a year. The game's
   clock is not moved: the marks are made older instead. Four pictures in `shots/`: look at them.
3. `... --cleanup` bins the two places. Then the sandbox check (its new line `sm-marks-list`), and the sound switches as the PC line says.

**The PC steps, 2027-01-01 evening (Dustin's card "Yes, at its turn in the line"):**
- First, d1ccd9d: every scripted check passed, but the four pictures were one empty corner of the map (the test read the canvas; it now
  has the hidden login's browser photograph its own screen, with every panel and window hidden).
- Second, db33b87: open windows covered the marks; the one scorch in view read as a cartoon star; "four Tiles, each on its mark" failed
  once and never again. Tiles are now paired with their marks by the id each Tile carries, not by the order their ids came back in.
- Third, 50e44ea: all pass. Blood and skeletons read right; the torn bodies read as standing tokens switched off, the small bones as
  pebbles, the big scorch as a tree's shadow.
- **Fourth, 9660c2d: PASSED**, 45 checks, the sandbox check green (220 lines, `sm-marks-list` among them), and every mark of ours good
  enough for the table: a lying torn body, a charred scorch, bones, a small heap of bones, a broken plank. Left, #212: a Gamemaster's
  window still shows the hidden dead faintly under Monk's Bloodsplats' fresh red splat at every age; a player's should not (read in
  that module's code, not yet seen in a player's window). Small things seen and kept: the door's splinters are one plank at every age;
  the drawn body is flatter in style than the packs' skeletons.
