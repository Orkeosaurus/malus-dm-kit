# Brief: sailing (small boats at sea, then big ships with a crew, by Sea of Claws)

Status: READY. Dustin's answers, 2026-12-23: 4:36 AM ET "recc with one reservation. the norsca rulebook i have has a lot
of sailing rules.", then 4:38 AM ET, to the two questions that raised, "recc. i would make sailing a whole other build
considering how big it is in sea of claws." The Norsca book was taken as Sea of Claws (the only owned book with the Norse
coast and sailing rules) and he was told so. What is under "Decisions" is his: do not re-ask.
Spec issue: #132.
Thread: "Design driven vehicles: carts, wagons, boats" (design, 2026-12-23 ET, Opus 5.6 at extra-high effort).
Builds: two, each a cloud thread and then its PC step (workflow rules 1, 5, 8 and 9).
QUEUED at the END of the build queue, both, in order. No campaign has started and nobody is at sea yet.
Needs first: `driven-vehicles.md` (#131), all three builds (aboard, the tiller and oars, a boat's damage, holes and sinking).

## Goal

**Build 1:** the party can take a skiff, a row boat or their own barge out to sea and the game sails by the book: the
wind and weather of the day, how far they got, whether they know where they are, how tired the rowers are, rocks and
whirlpools, a chase between two boats, a ramming. **Build 2:** the party can crew a big ship. Each player has a job
aboard, the ship's tests add everyone's work together, the crew's Morale and Manann's Mood are kept by code and felt in
play, the days between ports pass by the book's events, and the ship's guns speak. The DM tells the voyage; code does
the sums, keeps the count and never picks for a player. Generic: any boat or ship with a sheet in the owned books.

## What the books say

Own words. Everything is in the Sea of Claws module's journals (text: `books/foundry_wfrp4e-soc.txt` on the PC) unless named.

### Small boats: "Seafaring"

| Fact | Page in the journal |
| --- | --- |
| Boat Handling: Sail for whoever has the tiller, Row for the best rower with others helping. Lore (Oceans) adds the skill's tens digit to the roll at sea. Nobody without Sail can pilot a sailing boat on the ocean. A steam engine uses Trade (Engineer), a hauling beast Animal Training, a treadmill Leadership or Intimidate, magic Language (Magick) | Small Boats on the Ocean |
| Speed by Move: about 6 yards a Round and 18.5 miles in eight hours at Move 3; 8 and 24 at 4; 12 and 36 at 6; 16 and 48 at 8 (the table runs to 10). Sailors work eight-hour shifts, rowers two | Making Progress |
| How often and how hard: calm Average, choppy Challenging, both once a shift; a gale, or a rocky coast, Difficult every hour; that coast in fog Hard; the worst strait in a storm Very Hard every Round | same |
| Progress by SL: +4 or more, Move +2; +1 to +3, Move +1; 0 to -2, Move; -3 or -4, Move -1; -5 or worse, half | same |
| Pushing it: +1 Move for a Very Hard Sail or Hard Row test; +2 for a Very Hard Row; until the next shift. It is not a Boat Handling test | same |
| End of a shift: each hand an Average Endurance test or Fatigued; Difficult after pushing it | same |
| Manoeuvre test: Boat Handling with the boat's Man. Faster than Move +4 strains the hull: its own Toughness tests, from one an hour at +5 to one a Round at +9, and Damage | Manoeuvres |
| Fouling: a week at sea without care is a Toughness test for the boat; five levels, slower and clumsier, cleaned in a dock at 5% of its price a level | Manoeuvres |
| Weather once a day in four parts (rain, temperature, sight, wind), +2 in spring and autumn, +4 in winter, less on warm seas; wind direction on a d10, mostly westerly. The wind may change a step at dawn, midday, dusk and midnight | Weather |
| Rain takes 10 to 30 from Athletics, Climb and guns, and from Sail, Row, Navigation and Perception when heavy. Fog takes 1 to 3 SL from shots, Navigation and sight beyond 20, 10 or 5 yards. Heat and cold: an Endurance test every two or four hours, and double water when hot | Weather |
| Wind and heading give a tail, side or head wind; a table of speed for each, sails and others apart; becalmed (no way on a sail; a rowed boat may tow); tacking, Challenging; battening down, Challenging or a Critical to the sails, then a quarter of the speed downwind or an anchor | Weather |
| Navigation once a day, read on the Bearings table; Course Change when lost. Lighthouses and bell towers help | Navigation |
| Chase: Distance in tens of yards, tests each Round, or every ten Rounds times ten while neither side can touch the other; Move 3 or less costs SL; +4 one more, -1 to -3 one less, -4 two less; the Distance that means escape by the water (fog 10, open and calm 100) | Chasing and Racing |
| Collision: each takes the other's Rating (TB + a tenth of its Wounds) plus the Move of the one that hit; head-on both Moves; amidships doubled; the stern has 2 AP; either tiller may make it better or worse with a Manoeuvre test. A lookout has three chances to see a thing ahead at 100, 50 and 10 yards | Collisions |
| Rocks (Rating 47, 20% aground), shallows (10, 40%), icebergs (25), flotsam (3, may snag), straits with a current of 4, 8 or 16, whirlpools of five strengths | Environmental Hazards |
| Overloaded at sea: -1 Move and -1 SL to Manoeuvre past Carries, -2 at 20% over, -3 at 40%; past 50% the boat is not seaworthy | Boats and Boatbuilding |
| Sea sickness on a first voyage, Difficult Endurance, and in rough weather, Challenging; no Elves | Sailing Larger Vessels, Disease |

### Big ships: "Sailing Larger Vessels", "Extended Voyages", "Boats and Boatbuilding", Dwarfs

| Fact | Where |
| --- | --- |
| Use these when most of those aboard are not the party's. A Crew Test: each fitting role rolls its own skill, the SLs are added, 1 or more is a success. Roles: Captain (Leadership), Helm (Sail), Lookout (Perception), Deckhand (Sail or Row), Navigator (Navigation), Gunner (Ranged (Blackpowder)), Cook (Trade (Cook)), Surgeon (Heal), Chantyman (Entertain (Singing)) | Crew Tests |
| One vital role counts double, named for each kind of test: progress, chase, manoeuvre, perception, navigation, batten down, pest control, hard going, maintenance (-2 SL in place of a craftsman), fire battery | Types of Crew Tests |
| A PC's roll stands for everyone doing that job. NPCs roll only for a job no PC has, or when a noteworthy one takes part. Whoever works against the ship costs it 1 to 5 SL. Two jobs at once: both rolls two steps harder. Too few hands: -2 SL and no better than a marginal success; on a big ship for each tenth missing | Crew Tests |
| Morale from 75, reckoned each week from a list (pay, food, officers for each 10 to 50 crew, omens, ports, danger, how the captain bears themselves). 101+: +1 SL to every Crew Test and +2 to the captain's Leadership; 76+: the captain +1; 11 to 50: -1 to both; on shore leave 4 or 16 in a hundred do not come back. A crew of PCs, or of zealots, has none | Morale |
| Scurvy, bad water, barrels (32 gallons, a gallon a head a day), hard tack, preserves, ship parts | Disease, Provisions |
| Miles a day by Move when sailed day and night: 18 for each point; half when she stops at night. Each SL of the day's Crew Test about a tenth more or less. A table of distances between six ports | Extended Voyages |
| Manann's Mood: a running number for the ship from a list of what the crew does, each item once; it is added to the Shipboard Events roll every 1d10 days at sea, and nudges the Port Stay Events roll within 2d10 hours of docking | Events at Sea |
| One Endeavour a week aboard: Opportune Trade, Mapmaking, Train Crew, Ship Maintenance and some of Core's | Endeavours at Sea |
| A quick voyage in one roll: the Mood's tens digit, the Hard Going test's SL and -1 a week on the Quick Voyage table | Very Quick Long Voyages |
| Ship's guns: ballista, three cannons, mortar, swivel gun, with crews of 2 to 4 and what a short crew does; guns badly placed slow her. A broadside is one Fire Battery test for every gun that bears | Artillery Pieces, Types of Crew Tests |
| Ships: knarr, longship, cog, carrack, wargalley, wolfship, greatship, Bretonnian galleon, Tilean caravel, Arabyan xebec, Indic dhow, Cathayan gem ship, each a sheet with crew, both Moves, Man, length, T, Wounds, Carries | Boats and Boatbuilding |
| Dwarf ships (steam barge, gunboat, monitor, ironclad, dreadnought, submersible) are steam-driven, sealed, with turrets and rams, steered with **Sail**. Any Sail advance makes the other Sail skills basic | Dwarfs, "Watercraft", "Vehicle Rules" |

**Where the books pull apart, and what we follow.** Rivers: the Death on the Reik Companion, as in
`driven-vehicles.md`; the sea starts at the river's mouth. A Dwarf ship is steered by Sail (its own book), another
people's steam engine by Trade (Engineer) (Sea of Claws). Speed over long voyages: the 18 miles a point a day, not
three eight-hour shifts, when the DM runs days instead of shifts. The Foundry page's Morale table has no row under 11: the
probe reads the page again; if it is truly silent, code says "10 or less: the book gives no row" and the DM decides
what a crew that far gone does.

## What is already there (so nothing is built twice)

- After `driven-vehicles.md`: `aboard.js` (who is aboard, who has the tiller or oars), `boat.js` and `boat-engine.js` (river
  winds and journeys, a boat's Critical, Splinters, Holed, fire, aground, sinking), the deck map tied to a sheet with its
  marker, `travel {by}`, `shop` for boats, a bought boat's sheet.
- The Sea of Claws module: every sheet above; the role and crew test items (Captain, Helm ...; Boat Handling for Progress,
  Fire Battery ...), the system's own CrewTest that adds roles up, `status.morale` and `status.mood` on a vehicle's
  sheet, the Fouling and Holed effects, a weather macro, all the tables by key (weather, wind, course change, shipboard and
  port events, quick voyage, steam malfunction, the Criticals).
- The kit: `procedures/sea-voyage.md` (the whole voyage by hand, with its numbers in one line of the campaign log; it stays
  as the fallback and shrinks to a pointer as each build lands), the DM Helper's `table`, `pass`, `clock`, `travel`, `shop
  bill`, food and water (#80, a gallon rule of its own), disease (#94), hirelings and wages, tests by code (#90), private
  whispers, offstage clocks, fight parts for scatter, Blast, misfires and Crewed weapons (#119, #120, #121), weather and
  light, the travel map `sea-of-claws` in the catalogue with `journey` trails.

## Decisions

### Dustin's answers (2026-12-23)

1. **Small boats at sea go by Sea of Claws, by code:** how far you get by a Sail or Row test, wind and weather, pushing for
   speed, tired rowers, manoeuvres, chases and collisions. Rivers stay with the Death on the Reik Companion.
2. **Big ships and Dwarf steamships, by code too:** each player takes a crew role (captain, helm, lookout, gunner and so
   on), code adds up the Crew Tests and keeps Morale, Manann's Mood and the ship's guns. At the END of the queue. Until
   then the DM runs voyages by hand from `procedures/sea-voyage.md`.
3. **Sailing is a whole other build,** apart from the carts, coaches and river boats. (Split in two builds, small boats
   then big ships, by Claude: the second stands on the first. He was told.)

### Carried over from round 1 (don't re-ask)

- Anyone aboard may take the tiller, one at a time; getting on or off is your Move; code may carry a PC when a boat sinks
  or tips (answer 6); a crash's Wounds are rolled in the open; no cargo trade for profit, upgrades or mounted
  weapons added to **small** boats (answer 12). A big ship's own guns are in (answer 2 above); buying more is not.
- A PC's tests are owed in their window with the gold button, an NPC's by the NPC rule, a boat's or crew's by code in the open.
- Players, never the DM, choose their role, their Endeavour, to push it, to pray or to sacrifice (Rule Zero).
- Coin by Pay only. Books only for rules and stats. The DM may make up story.

## How it works

### The voyage's own page (both builds)

One record on the boat's sheet (`world.malusVoyage`): where to, miles left, heading (north, east, south or west, as the
wind tables ask), day, shift, the day's four weather parts, the wind, bearings, watch. The DM reads it in one line on the
prompt while a voyage is on; the players see a small "At sea" card on their panel: ship, day, wind and weather, what
the navigator believes. What only the DM knows (the true position when the navigator is wrong, days to the next event,
Manann's Mood) is never on it, nor in a public roll. A new conversation finds the voyage where it was.

DM Helper `sail`, one action with few verbs: `{op: "out", boat, to, miles | from, heading}`, `{op: "shift", seas?, push?}`,
`{op: "day"}`, `{op: "sight", hazard, at}`, `{op: "chase", ...}`, `{op: "in"}`. Every answer is one line for the DM to
tell and the tests that are owed, never a table to work out.

### Small boats at sea (Build 1)

- **A shift** (`shift`: eight hours under sail, two at the oars): the wind's four daily checks as they fall due, one
  Boat Handling test (difficulty from the weather, or the DM's `seas: "calm" | "choppy" | "gale" | "rocks"`), the
  wind's percentage on the boat's Move, tacking or battening down when the table asks, the miles made, then each hand's
  Endurance. `pass` moves the clock, light and food with it. Rain, fog, heat and cold count by themselves on tests made
  on deck; heat and cold tests come once a shift, at the book's difficulty, one owed card a player.
- **Push it** is a button for whoever has the tiller or the oars, before the shift.
- **A day:** the weather is drawn at dawn in the open, by season; at dusk the navigator's owed test. The card shows what
  they believe; the DM alone sees where they are and what Course Change did. Small boats stop at night unless told.
- **Sea on a map** uses the boats of the river build on water squares: the wind and heading set the yards a Round, a
  Manoeuvre test (Boat Handling and Man) when something is in the way, waves by a gale's -10.
- **Hazards:** `sight` runs the lookout's chances at 100, 50 and 10 yards, the Manoeuvre test, and the collision when it
  fails (Rating from the book's list, aground or snagged by its percentage). Straits take their SL and carry the boat;
  whirlpools run as a clock the table sees, by the book's five rows.
- **A collision** between boats: both sides' Manoeuvre tests to better or worsen it (a PC at the tiller chooses which),
  head-on, amidships and stern from the map's headings or the DM's word; Damage through the boat's hull as the river build has it.
- **A chase:** `chase {quarry, pursuer, distance, water}`: the Distance as a clock everyone sees, both tillers' tests each
  Round or each ten Rounds, bows and guns once in reach, `boats alongside` at 0. River chases use it too from then on,
  and `pursuit.md` points to it.
- **Speed that strains the hull**, **Fouling** after a week, **overload** by the sea's table instead of the river's, **sea
  sickness** on a PC's first voyage and in rough weather (the disease code, by the module's item; the first-voyage test
  is remembered on the sheet once passed).
- **Coming in:** `in` ends the voyage, tells the miles and days, leaves the boat at the quay (`left` at the place).

### Big ships (Build 2)

- **The ship:** cast from its sheet, hired (passage, or the whole ship at the DM's story price), or bought by pay card at
  the book's price where the story has one for sale. Its crew is a number and a quality on the sheet, plus the few NPCs
  with names (`crew: "20 Sailor, Officer, Cook"`), at the module's hireling profiles; wages by the hireling code.
- **Your job aboard:** each player picks one or two roles on the panel from a list with the skill and their own target
  beside it; the captain may be a PC or an NPC. Changing jobs is free between tests. Two jobs in one test: both two steps
  harder, by code.
- **A Crew Test:** the DM's `> Crew test: <ship>, Manoeuvre, Difficult` (or a verb of `sail`). Code finds who has a fitting
  job: each PC's test is owed in their window, all at once; NPC jobs are rolled by code from the crew's skill; the vital
  role counts double; short hands, Morale, rain, weather and a saboteur's SL are added; one card adds it up with each
  name and SL, so the table sees who carried it. Each player may still use Fortune on their own roll before the sum
  stands. The system's CrewTest does the adding if the probe shows it can wait for owed tests; ours does if not.
- **A day under way** (`day`): weather, Navigation, the Progress crew test (a tenth of the day's miles a SL), 18 miles a
  point of Move, half if she lies to at night, provisions eaten, Mood's items for the day. Several days in one call
  stop at the first thing that needs the table.
- **Manann's Mood:** code counts what it can see (a priest of Manann aboard and their Sin, the moon and the date the voyage
  began, bananas in the hold) and the DM adds what happened with `sail {op: "mood", did: "small sacrifice"}` from the
  book's list, each once. The number is the DM's alone; players feel it by omens the DM tells. **Shipboard Events** come
  every 1d10 days at sea on a secret count, **Port Stay Events** after docking, both drawn with the Mood and handed to
  the DM as an account to play, never read out.
- **Morale** once a week: code fills the factors it knows (pay, food, officers for each 10 to 50 crew, short hands, days
  from port, disease), asks the DM for the rest in one short line (captain, danger, omens), rolls the dice in the open or
  not as the DM says, and keeps the number on the sheet. Its SL goes on every Crew Test, its shore-leave rolls run at a
  port. None is kept when most of the crew are PCs.
- **Provisions:** barrels and rations on the ship's sheet, eaten by the food count for the whole crew; running short tells
  the DM days ahead and marks Morale. Scurvy each month without fresh food, by the disease code.
- **A week at sea** opens one Endeavour for each player from the book's list, each its owed tests and results by code
  where they are sums (Train Crew, Ship Maintenance, Mapmaking); Opportune Trade is one Haggle test with coin by Pay.
- **Very quick long voyages:** `sail {op: "quick"}` for a voyage nobody wants to play.
- **A fight at sea:** the chase first, ship against ship, by Manoeuvre and Progress crew tests. The **guns:** each is on
  the ship's sheet with its facing and gun crew; `> Crew test: <ship>, Fire Battery on <ship>` is one test whose SL
  goes to every gun that bears, each with its own hit location and Damage; loading by the gun's own reload with its crew
  helping; misfires, scatter, Blast and grapeshot use the fight code that is there. Damage, Criticals, Splinters (crew are
  struck; a PC only if the draw says so and then through the ordinary damage path), fire, holes and sinking as Build 3 of
  the vehicles has them, on both ships. The enemy ship's side is rolled by code from its crew and told in one line.
- **Boarding:** at Distance 0 the DM opens a deck map; the crews fight as an ordinary fight with the party's own foes on the
  tracker, the rest of both crews told by the DM (fight size stays by the DM's feel, as Dustin has it). Deck maps: the
  catalogue's and any owned or free one the probe finds; never drawn in code while one fits.
- **Dwarf steamships:** Sail steers them; the sealed hull has no exposed crew, so a crew hit goes to the hull; turrets
  bear any way; the ram is the item on its sheet; Steam Malfunction on the engine's Critical. The book marks the big ones
  Exotic: where one could be had, if ever, is the DM's story. Anyone may sail in one.

### The guide, the parts and the table rules

At most one line a build in the DM's guide, the how-to in parts under `guide/sailing/`, 3 KB each, first line `When: ...`:
`small-boats.md`, `sea-chase.md` (Build 1); `crew-tests.md`, `voyage-days.md`, `sea-fight.md` (Build 2), brought by the
events and words of `parts.json`. `sea-voyage.md` keeps what code does not do and says what it now does.
`table-rules.md` gets Dustin's two answers with their date and the readings below. `players-guide.md` gets the At sea
card, Push it, My job aboard and the Endeavours.

## Out of scope (do not build)

- Maritime trade (surplus, demand, buying and selling cargo), designing or building a ship, upgrades, new guns.
- A map of the whole sea with every ship on it; tides; currents beyond the book's straits and whirlpools.
- Fleet battles (more than a ship or two a side); the Archives' mass combat rules (not owned).
- Sea monsters as new code: they are creatures with sheets, met like any other.
- Pacts with Stromfels or worse by code: the player's choice, the DM's story, Corruption by its own build.
- The submersible's torpedo runs under water (the ship is in, on the surface). Air ships: skycraft are built.
- Any new module; Claude-made art while installed or free art fits.

## Build 3: the map half (design, 2026-12-26, on the lines above)

`boat.js` (#131 Build 3) is live, so what waited for it is built now, from the decisions above; nothing new was asked.

- **Which sea:** while a boat of this table is on a voyage, every small boat on a map with water goes by the sea: that
  voyage's wind, weather and strait. The voyage's own boat adds her last Boat Handling result. With nobody at sea it is a river.
- **Speed on a map:** 2 yards a point of Move a Round. Her Move is Sea of Claws' for the way she goes, less load, fouling and
  water in her, plus her last stretch's Progress and push. The wind's percentage goes by the way she is dragged (north is up).
  Becalmed, or in a Violent Storm, she does not move by a drag; where the table says "batten down" (across or against a Strong
  Gale under sail) that way is refused. Nobody without Sail moves a boat under sail.
- **A Manoeuvre test** when the straight line of a drag is blocked and she went round: difficulty by how far off it lay (100, 50,
  10 yards, the nearest), Man and a gale's -10 in it, owed by whoever has her. Failed, she strikes it: a boat or a big
  creature by the collision sum; the shore or a wall as shallows (Rating 10, aground on 40). Code never puts her elsewhere.
- **Running into a boat on a map** (`> Attack: ..., ram`, Run down) uses `sail ram`'s sum at sea: bow, amidships, stern and head
  on from how the two lie, both tillers' tests worse and softer, a ram spared.
- **A sea fight's Rounds without a map:** each step of a chase, and `sail {op: "round"}` outside one, burns and fills both
  ships. A burning ship's steps are single Rounds. Half full: -1 Move and -1 SL (the book), and guns fired then let 1 more in.
  `sail {op: "bail", boat, hands: N}` is ten Rounds' bailing for a crew; a player bails by the DM's test line. The book has no
  rule for putting a ship's fire out: the players' idea, the DM's test, then `sail {op: "hull", boat, fire: 0}`.
- **Boarding:** `sail {op: "board"}` at Distance 0 ends the chase, holds the two ships together and tells the DM both crews'
  numbers and how to open the deck: `open {map: "river-barge", boat: "<ship>"}`, where any ship's sheet may now stand as the
  marker. No sea ship's deck and no open sea is among the owned or installed maps, so the barge's deck stands in, told as hers.
  **Changed 2026-12-27** (Dustin: "find ship pictures, base it off man o war", "yes download the free ships"): four free maps by
  Limithron, fetched by `dm-kit/foundry/fetch-ship-maps.py` into Foundry's `assets/ship-maps/limithron` and never kept in the repo,
  are ready maps now: `ship-galleon`, `ship-galley`, `ship-longship`, `ship-tartane`. The line of `board` names the one nearest to the
  ship (`deckOf`, `sail-engine.js`, by her name or her sheet's in the book); a steamer and a ship of no known kind keep the barge.
  A map that is a picture alone brings its walls in its marks (`marks.walls`, `placement.js` `wallsOf`), and the Scene Maker makes the
  scene of it (`pictureScene`). No token walks between decks drawn side by side: a deck below is opened as a second place.
  PASSED in Foundry the same night (main 323bf74, test-sea-map 68 of 68; the marks mended after the look, 67b57b7, 25 of 25). The last
  few marks (5c6e2d2: the galley's outer stairs and side rails, the poop's guns) were measured there and tested in the cloud only.
  The fight's Rounds on the deck burn and fill both ships. The book has no boarding rule: the party's own foes are on the
  tracker, the rest of both crews are the DM's (one opposed Leadership test of the captains a Round, a ruling), losses by
  `sail {op: "crew", lost: N}`.
- **One boat, one sheet:** a voyage's boat put on a map is linked to her sheet, so what the map does to her goes back to sea.
- **Found while reading:** a skiff bought in a shop, or cast on a map once, could not put to sea (`findBoat` took her for a
  cart), and would have sailed at the river table's Move. Both are mended here.

**Its PC step:** a test of its own, `dm-kit/build-test/sailing/test-sea-map.mjs` (it needs the vehicles tests' map and windows, not
the two sailing tests' hub): a skiff at sea on a water map (wind before and against, a drag round a boat with a forced failure,
a run down, a cast skiff put to sea); a fire and a hole through a chase's steps, a crew bailing, a boarding on the deck map with
its Rounds; each of the four ships' decks opened, with its walls over its picture (2026-12-27). Then `test-sailing.mjs`, `test-big-ship.mjs`,
`test-boats.mjs` and the Sandbox check, as they stood.

### Build 3 as built (2026-12-26, branch claude/project-thread-p45e80)

**PASSED in Foundry, 2026-12-26** (four runs, main ea2d2906 to a31f32e1, on Dustin's card "Yes, in its turn"): the sea map test 52 of
52, river boats 87, vehicles 95, small boats 58, big ships 65, the Sandbox check's 216 lines; wrecks 66 of 66 one commit earlier, before
a change of one line's words. With this #132 is done.

What its PC runs taught:

- The rules' name and the sheet's differ: a "Fishing Skiff" is cast with the book's sheet "Skiff". `findBoat` takes either.
- Foundry writes a chat card's dice down as text in the very list it is given, so code that read its dice after the card found
  none: a ship's hands never bailed a drop. The card gets a copy now, and the stand-ins of the node tests do as Foundry does.
- A ship renamed on her sheet keeps the book's name on her token: her marker on the deck is named for her sheet.
- "She goes down in 65 minutes" was true of the clock and wrong in a sea fight: a new hole now says the minutes and the Rounds.
- By the book's Size table no Human harms a ship of a Carrack's Size with a blow; the DM is told so.
- The installed packs were read for a sea ship's deck: only the Berebeli's, which is the river barge already in the catalogue.


- Files: `boat-sea.js` (new: a small boat at sea on a map), with hooks in `boat.js`, `vehicle.js`, `vehicle-wreck.js` and
  `vehicle-own.js`; `boat-wreck.js` and `boat-engine.js` (Rounds counted at once, a crew's bailing, gun ports, fire by the DM's
  word); `sail.js`, `sail-boats.js`, `sail-engine.js`, `sail-lines.js`, `sail-table.js`; `ship.js`, `ship-guns.js`, `ship-table.js`;
  `scene-maker.js`, one list in `dm-helper.js`; the guide part `guide/sailing/alongside.md`, one more clause in the guide itself.
- `sail` has two ops more: `board` and `bail`; `round` counts a sea fight's Rounds outside a chase; `hull` takes `fire` and `hole`.
- **One boat, one sheet:** the Scene Maker gives every cast skiff the same sheet. Once that sheet is at sea it is hers alone: cast by
  her name she stands on the map as herself, linked, and any other of her kind gets another sheet.
- The Manoeuvre Test asks whether the straight way was free as she lay when she began, though she may end turned.
- `round` stops at the Round a ship is warned, however many were asked for, so nobody is told too late.
- A chase's step stays ten Rounds while a ship only fills: whoever would sink in it is warned at its end and has one Round more.
- The PC tests on water share `dm-kit/build-test/vehicles/boat-lib.mjs`, taken out of `test-boats.mjs`.
- What the two reviews changed (2026-12-26): water is counted up to a game time (`at`), which every Round of a chase, a boarding
  or a fight on a map pushes on ten seconds, so the clock's next minutes never count it twice; a ship's Move in a chase is her
  sheet's at each step (half full, dismasted); a burning ship's Rounds go one by one, and bailing in her passes no ten Rounds;
  a boarding ends with either ship, and no chase starts between two that are held together; who goes down with a ship is who stands on
  her: not a boarder on the other deck, and whoever is on the deck of the one that sinks; a barge at sea is moored by her own sheet.
- Broken by a Critical (`torn`, `oarless`, `rudderless`), a boat is so on a voyage, in a chase and on a map alike: no way under sail,
  none at the oars, -30 on Boat Handling (in a Crew Test on the Helm's roll alone).
- `hull {hole: N}` and `{fire: N}` on the DM's word were not asked for: they are there for what the story does to a ship (a torch, a
  rock), since only guns and Criticals would make either otherwise.

### The big ships' pictures (2026-12-27, branch claude/project-thread-8stt0v)

Dustin, 2026-12-26: "find ship pictures, base it off man o war", then "i could just have chatgpt generate them" and "Yes, save the ship
pictures and move them to B". Eighteen pictures from above, one for each big ship of the Sea of Claws and the Dwarf book, made in his
ChatGPT in the look of Warhammer Man O' War. They are his art: they lie on B:, `Data\assets\ship-maps\malus-man-o-war`, never in the repo.

- **What it is for:** a ship that lies in a harbour, off a beach or beside another on a map the DM opens. A fight between ships is still
  told without a map, and boarding still opens a deck.
- **How:** `ship-token.js`. A ship cast by her name is as long as the book has her at 2 yards a square (a Knarr 8 squares, a Greatship
  30, a Cathayan Gem Ship 65), bow the way `facing` says, and one too long for the map is refused with the numbers. Dragged, she turns
  the way she went, about her middle. Her sheet keeps the round badge, and so does her marker on a deck.
- **Lengths** are the books' own Size and Length columns, not the crew's. The width follows the picture (`wide`, printed by the tool).
- **The tool:** `dm-kit/build-test/sailing/ship-pictures.mjs`: `--find` looks for the saved files by their names (`malus-ship-<ship>.png`,
  `malus-deck-<ship>.png`) wherever Chrome put them, `--find --move` moves them to B:, `--cut` cuts each ship to her outline and checks her width
  against `SHIPS`, `--decks` draws the deck maps, each with a proof beside it: the same with its marks over it.
- **Its PC step:** the push, `--find --move`, `--cut`, `--decks`, the sheet and the proofs looked at, then `dm-kit/build-test/sailing/test-ship-pictures.mjs`, whose screenshots
  a person looks at (does every bow point the way her line says?), then test-sea-map, test-big-ship and test-boats as they stood.
- **Fleets the books have no sheets for** (Dustin, 2026-12-28: "you still need orc, vampire coast, bretonnian, skaven"): Bretonnian Buccaneer
  and Corsair; Orc Hulk, Drillakilla, Bigchukka; Doombringer, Warp-raider, Deathburner; Bloody Reaver, Vampire Coast Galleon, Shadewraith. No
  numbers are made up for them: `like` in `ship-token.js` names the Sea of Claws' hull nearest to each. Cast by her own name she gets that
  hull's sheet under her name, her own picture at that hull's length, and the DM's answer says whose sheet it is. What she shoots is the DM's.
- **Bretonnian warships** are "floating wooden castles and use catapults" (Dustin, the same evening). Sea of Claws gives its galleon
  cannon; his word goes, and the guide says to give her Up in Arms' catapults.
- **Not in it:** moving a ship by her Crew Test on a map; ships of the Elves and of Chaos.

### A deck for every ship (2026-12-28, the same branch)

Dustin, 2026-12-27 7:54 PM ET: "you also need deck plans for every ship so that they can be a map", and "an airship deck plan could be cool".

- **The drawings:** ChatGPT's again, in his chat, one picture a ship: the bow to the right, the open deck above, the deck below it under
  that, no sails, no people, no grid. His art, on B: in `Data\assets\ship-maps\malus-decks`, never in the repo.
- **From drawing to map:** `tools/marks/ship_decks.py` lays the open deck on water (an airship's on sky) and the one below in the dark, 100
  pixels a square of 2 yards by her length in the books, and writes `deck-<ship>` into `map-catalogue.json` from `tools/marks/ship-decks.json`, where
  a person has written down what the drawing shows, in the drawing's own pixels. `ship-pictures.mjs --decks` draws the maps by the same
  numbers (`ship_decks.py lay`) and says when a drawing is not the one its numbers were read from. A ship too small for people to pass on
  is drawn longer than she is (`drawn`): eleven of them, the Knarr 28 yards for 15, a Bretonnian Corsair 56 for 35.
- **Which deck:** `deckOf` (`sail-engine.js`) names hers by her kind. Four kinds keep Limithron's free decks, live since 12-27: Longship,
  Greatship, Wargalley, Arabyan Xebec. The river barge stands for a ship whose kind nobody named.
- **Every deck has the same ways in:** "over the port side", "over the starboard side", "down below". The deck below is opened as a second place.
- **An airship** twice from one picture: 45 yards (large) and 30 yards (medium), the medium one drawn as big as the large. Over her rail is a fall; the guide warns the DM.
- **Guide:** `guide/sailing/ship-maps.md`, brought with `sail board`. **Tests:** `tools/test/ship-decks.test.mjs`; on the PC `test-ship-pictures.mjs`, step 4 (`--only 4 --decks "<ship>"` for one).

**Both PASSED in Foundry, 2026-12-30** (724ffbf to 4452a67; Dustin's "Yes, save the ship pictures and move them to B" and "done playing"): the
27 deck maps drawn to the pixel, test-ship-pictures every deck line above and below and 69 of 69 on the water, test-sea-map 68 of 68,
test-boats 87 of 87, test-big-ship 65 of 65, the Sandbox check green. What Foundry found: a ship set aside by `stack.js` turned her bow the way
she was pushed (`malusStack` is now left alone by `ship-token.js`); a line between two deck plans may bend (`seam` in `ship-decks.json`, the Steam
Barge's wheel house); the drawing window needs `--disable-gpu`, or a game on the same card stops it; test-big-ship missed "Now pass {"
when a gale asked for three Crew Tests in a row (mended, no gale since). Left: on some decks a person starts on a hatch or grating.

## Build 1 as built (2026-12-23, branch claude/project-thread-p45e80)

The voyage runs whole without a map: wind, weather, miles, tests, bearings, hazards, whirlpools, chases and rams, on the
boat's own sheet. Nothing in it waits for driven vehicles (#131); where `MalusBoat` is there it is used, else the Wounds come
off the sheet and the DM draws the Critical from its table.

- Files: `sail-engine.js` and `sail-lines.js` (pure), `sail.js` (the voyage), `sail-boats.js` (a chase, a ram),
  `sail-table.js` (what they share); `sick.js`, `panel.js`, `watch.js`, `narrator.js`, `dm-helper.js`; the bridge's `bridge.py`,
  `bridge_eyes.py`, `bridge_prompt.py`, `bridge_reader.py`, `pages.py`; the guide parts under `guide/sailing/`.
- The branch holds #131's first commit too (9dbc949, "who is aboard" out of `sky.js`), so it goes to main after #131's Build 1.
- `scene-maker.js` is untouched by this build: `journey {op: "show", map: "Sea of Claws"}` opens the sea's chart already, and the tokens are
  put at the port by `journey {op: "set"}` on landfall (the guide says so). Nothing on the chart moves by itself, so the truth of
  a wrong course cannot show there.
- `tests.js` is untouched too: rain, fog and the sea's lore are added where every test is set up (`onDeck`, asked by `panel.js`).
- Readings where the book is open are in `dm-kit/table-rules.md`, "Small boats at sea". An Average boat snags flotsam as a Large
  one does (the book names Tiny to Small, Large, and larger).
- PC test: `node dm-kit/build-test/sailing/test-sailing.mjs [--dm]`, then the Sandbox check. It casts its own Skiff and Rowboat.

**When #131's boat.js is there (its Build 3), the map half of this build:**

- What this build calls, each optional: `MalusBoat.hit(boat, {damage, ap, loc: "hull", why})`, `MalusBoat.critical(boat, {loc:
  "rigging", why})`, both answering the DM's line; `MalusBoat.leave(boat, where)` on landfall; `MalusAboard.driverOf(token)`
  for who has the tiller.
- Still to write then: her Move in yards on a map from the wind and the last Boat Handling test, a Manoeuvre test when
  something is in the way of a drag, a collision on the map calling `sail ram`'s sum.
- `cast` cannot find a Sea of Claws boat: `wfrp4e-soc.actors` is not in `scene-maker.js`'s `BESTIARIES`. #131's Build 3 needs
  it for its Skiff.

## Build 2 as built (2026-12-23, the same branch)

A boat's sheet with a crew signed on (`sail {op: "crew"}`) is a big ship: everything Build 1 does goes on, and where one
hand at the tiller would test, she makes a Crew Test. The DM drives it all by the one `sail` action; there is no separate
`> Crew test:` line and nothing new in `do.js`, `do_lines.py`, `food.js`, `upkeep.js`, `shop.js` or the fight's files.

- Files: `ship-engine.js` and `ship-lines.js` (pure), `ship.js` (signing on, jobs, the Crew Test, the panel's "My job
  aboard"), `ship-days.js` (days, stores, events, Mood, Morale, Endeavours, a port, a voyage in one roll), `ship-guns.js`
  (guns, broadside, loading, who is struck), `ship-table.js` (what they share); hooks in `sail.js`, `sail-table.js`,
  `sail-boats.js`, one line in `panel.js`, three facts of the date and the crew's wages in `dm-helper.js`; guide parts `crew-tests.md`,
  `voyage-days.md`, `sea-fight.md`; the event `big_ship` in `pages.py`.
- Stores are the ship's own count by the day; the party's food count is switched off while she feeds them.
- A crew's wages are one line of the hireling ledger (`wages {op: "employ", who: "<the ship>"}`), at each kind's own rate, paid
  as any hireling's; "regular pay" in the week's Morale stays the DM's word.
- Dwarf ships: a monitor, ironclad, dreadnought or submersible from the Dwarfs book is sealed (a crew hit goes to the hull,
  grapeshot finds nobody) and its guns stand in turrets; `sealed: true` says so of any other. The books tie the Steam
  Malfunction table to no Critical, so the DM is offered it on a Critical in the Fixtures.
- A ram: Death on the Reik Companion's words ("the other vessel takes all the damage") read as: a boat with one takes none where
  her own bow strikes; ram to ram, both do.
- Readings where the book is open are in `dm-kit/table-rules.md`, "Big ships at sea". Each SL of a Progress test is a
  tenth of the day's miles, as Build 1 reads it.
- After the review (two reviewers, about 25 findings, all settled the same day):
  - The guns' Qualities and Flaws come from Up in Arms' tables, on the shot (`SHOTS` in `ship-engine.js`): a ball has Blast 2
    and Impact, grapeshot Spread 5, a bomb Blast 5 and Dangerous, a swivel gun's bullets Spread 3 and Impale. Each gun takes
    only its own shot. Cannon and swivel guns are Dangerous; a short crew that gives a gun a Flaw it has already costs 1 SL more.
  - Ballistas go by Ranged (Crossbow), or by anyone's Ballistic Skill without their Qualities; powder by Blackpowder or
    Engineering. Both kinds on one side are two batteries.
  - The party comes aboard only as the crew first signs on (or by `party: true`, a job, a voyage's `aboard`).
  - Hours sailed by `shift` count as days by the clock (`v.fed`): stores, events, the week. A week's end starts the next week at
    once; Morale stays owed on the ship's line until it is reckoned.
  - The sum is held for Fortune whenever someone who rolled has a point: twenty seconds after a failure, ten when all went well.
  - The table's card never says that someone works against the ship or what Manann thinks; the DM's line does.
  - "Disease rampant" is the DM's word: code only says who aboard is ill. The Captain counts as an officer by code.
  - `dwarfs: true`: a Dwarf captain's ship with Dwarfs among the crew has nothing of Manann's Mood (Sea of Claws, Dwarf sailors).
  - Every Dwarf ship but the Longship goes by her engine when nobody says.
- PC test: `node dm-kit/build-test/sailing/test-big-ship.mjs`, after `test-sailing.mjs`; what both share is `sea-lib.mjs`.

**When #131's boat.js is there:** `MalusBoat.hit`, `.critical` and `.ablaze(boat, n, part)` are called from a broadside, so a
Critical, a hole, a fire and sinking go by its code on both ships; until then the DM is told which table to draw. Still to
write then: the deck map of a boarding from the catalogue, and the PC test's fire, hole and boarding.

**Both builds PASSED in Foundry, 2026-12-24** (five runs, main 3cea954e to 698a3652): small boats 58 of 58, big ships 65 of 65,
vehicles 94, skycraft 77, the Sandbox check's 210 lines. The fight rules test failed one check twice on a fault of its own (a missed
attack settled and told twice); fixed in 1ed3ca15, 38 of 38 after it. `boat.js` (#131 Build 3) is live since
2026-12-25, so the map half is no longer blocked: what is left of it is her Move, a Manoeuvre test and a collision on a map, and the deck map
of a boarding. A Critical, a hole, a fire and sinking already go by its code on both kinds (small boats 58 of 58, big ships 65 of 65 that
day).

What the PC runs taught (2026-12-24):

- The hands a Move takes stand at `system.details.move.sail.crew` (`oars`, `custom` too); an engine's Move is `move.custom`.
- A Dwarf ship's sheet leaves out her crew and her ram. Both come from the Dwarfs book ("Watercraft"), by the sheet she was made
  from, whatever she is called: every one but the gunboat has a ram (`DWARF_STEAM`, sail-table.js).
- No Sailor and no Officer of the book can serve a gun or sing: a ship that is to fire needs the party's Gunner, or hands signed
  on with a skill, `{name: "Gunner", n: 6, skill: 45, jobs: ["gunner"]}`. A gun's crew all need its Skill (Up in Arms, "Crewed").
- Foundry counts a whispered roll as visible in every window; tests.js hides its card. A PC test looks at what is drawn.

## What it touches

Build 1: new `sail.js` and a pure `sail-engine.js` (shifts, wind by heading, progress, bearings, hazards, chase, strain,
fouling), `boat.js` and `boat-engine.js` (the sea's overload, collisions with tests), `tests.js` (rain, fog and Lore
(Oceans) on a test made on deck), `sick.js` (sea sickness), `clock.js`, `panel.js` (the At sea card, Push it) in
malus-narrator; `dm-helper.js` (`sail`), `scene-maker.js` (`journey` by sea), `panel/pages.py` (the voyage's line on the
prompt), the guide line, two parts, `parts.json`, `procedures/sea-voyage.md`, `pursuit.md`, `travel.md`,
`sandbox/check.json`, `tools/test/sail-engine.test.mjs`, `dm-kit/build-test/sailing/`.

Build 2: new `ship.js` and a pure `ship-engine.js` (roles, the sum, Morale, Mood, provisions, guns that bear), `sail.js`,
`food.js` (a crew's rations), `sick.js` (scurvy, a fouled barrel), `upkeep.js` (a crew's wages), `shop.js`,
`fight-vehicle.js`, `fight-blast.js` and `fight-run.js` (Fire Battery), `do.js` and `panel/do_lines.py` (the crew test
line), `panel.js` (My job aboard), `dm-helper.js`, `scene-maker.js`, `map-catalogue.json` (decks), the guide line, three
parts, `procedures/sea-voyage.md` and `between-adventures.md`, tests as above.

Both share `panel.js`, `dm-helper.js`, `scene-maker.js`, `tests.js` and the guide with other builds: one at a time.

## How to check it worked

In the cloud: `node --test tools/test/*.test.mjs` with tests for the pure parts: every cell of the wind table against each
heading, for sails and others; progress and miles at each SL; the shift's difficulty from the weather; bearings and the
second slight error; the chase table with slow boats and the book's own longship and carrack example; the collision sum
head-on, amidships and astern; strain past Move +4; the overload steps; the five whirlpools; then a Crew Test's sum with a
vital role, a double job and short hands; Morale's bands and officer counts; each Mood item once; miles a day; which guns
bear; the panel unit tests, `node --check`, JSON parses, the linter.

**Build 1's PC step,** in the sandbox on the copies, after a world backup, forced dice where a roll matters:

1. The driven vehicles' boat test passes as it stood.
2. **Probe:** the module's weather macro and tables by key; whether the system already takes rain or fog off a test (never
   twice); the sea sickness item; what a vehicle's effects do to its Move.
3. A skiff put out from a quay for a place 60 miles away, a copy with Sail at the tiller: dawn weather in the open, a
   shift with a forced +2 SL (Move 4, 24 miles), a push that fails, the Endurance tests owed.
4. Head wind, then a side wind tacked and failed, doldrums, a gale battened down badly (the rigging Critical).
5. The navigator's forced -4 SL: the players' card says all is well, the DM's line says how far off they are.
6. Rocks seen at 50 yards and missed, then not seen: Rating 47 on a small hull, aground on the forced roll, the boat lost
   and the copies in the water.
7. A chase of two boats over ten-Round steps to 21, then by Rounds, to `alongside`; a ram amidships.
8. A copy with no Sail refused the tiller of a sailing boat at sea, but let row. `in` at the port. Sandbox check green; no
   campaign PC changed.

**Build 2's PC step:** a carrack with 20 sailors; three copies take Captain, Helm and Gunner. A Manoeuvre crew test with all
three owed at once and the Helm doubled, one of them spending Fortune; the same short-handed; `day` for ten days with a
forced event, Mood items by code and by the DM (the number in no player's window), Morale's weekly line and each band's
SL; barrels running low; an Endeavour week; a quick voyage. Then a fight: a wolfship closes from 500 yards, two
broadsides, Splinters, a fire, a hole; boarding on a deck map; an ironclad's ram. The driven vehicles, fight rules and
skycraft tests pass again.

Watch list (a real table): the first voyage out of sight of land; a crew test with every player in it; how long a day at
sea takes at the table (it should be minutes).

## Readings told to Dustin, not asked

He said "Ok" (2026-12-23, 2:33 PM ET) to the two builds, to no sailing boat steered at sea without Sail, and to the
navigator's belief shown while only the DM has the truth. The rest stand here for the build.

- Two builds: small boats first, then big ships. The river's rules end at its mouth.
- Days or shifts are the DM's choice for each voyage; a small boat stops for the night unless told.
- What the navigator believes is shown to the players and the truth only to the DM.
- Manann's Mood is the DM's secret; Morale is not a secret to a PC captain, who is told in words.
- An NPC crew's part of a Crew Test is one roll a job, at the crew's own skill.
- Someone with no Sail can row at sea but not take the tiller of a sailing boat there: Sea of Claws says so (on a river
  they can, slowly).
