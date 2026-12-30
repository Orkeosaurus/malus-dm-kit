# Brief: airship journeys (wind, coal and height by the book; then air fights)

Status: **READY.** Dustin answered "recc" to all 14 round 1 questions (2026-12-27, 8:34 PM ET; asked about 8:15 PM ET,
each with a recommended answer). Every answer under "Decisions" is his decision: do not re-ask.
Spec issue: #148.
Asked for by Dustin, 2026-12-27, 7:52 and 7:56 PM ET, in the thread "Build driven vehicles Build 3 (river boats)" (now drawing boats
and ships from above): "are there rules
for airship travel?", then "add wind and coal. does sailing journeys use those things too?" (the second half was answered
there: on rivers and at sea the wind is rolled, and no owned book counts a ship's coal).
Thread: "Add airship journeys with wind and coal" (design, Fable 5.2 at high effort).
Builds: two, each a cloud thread and then its PC step (workflow rules 1, 5, 8 and 9).
QUEUED at the END of the build queue, both, in order (his answer 14).
Needs first: the airship deck plan from the thread "Build driven vehicles Build 3 (river boats)" on `main`. Until then a build
stays out of `ship-token.js`, `vehicle.js`, `boat.js`, `mount.js`, `scene-maker.js` and `map-catalogue.json`.
**The source's story is kept from Dustin.** The rules below come from an adventure chapter. Nothing in this brief, the
code, the guide part, a test or a reply to him names that adventure's people, places or events: rules only.

## Goal

**Build 1:** the party can go somewhere by airship and the game flies the journey by the book. The wind is rolled and
changes four times a day. The pilot's player chooses fins or steam, and how high. Coal is cargo that burns by the hour,
by height and by hard use, and runs out. A gale forces a choice. What breaks stays broken until it is mended. A
gyrocopter goes in hops of its eight hours. **Build 2:** an airship or a War Balloon in a fight is hit where the blow
came from, takes Criticals part by part, burns, loses height and can crash, by the same pages. The DM tells the
journey; code does the sums, keeps the count, rolls in the open and never chooses for a player. Generic: any skycraft
with a sheet in the owned books, any map, any campaign.

## What the books say

Own words; the page is the source. All are books Dustin owns.

### Dwarfs: Forged in Legend ("Skycraft", "Sail (Skycraft)")

| Craft | Crew | Enc | Carries | Motive power | Move | T | W | Yards |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Gyrocopter | 1 | 40 | 10 | Steam Engine | 20 | 40 | 10 | 5 |
| Gyrobomber | 1 | 60 | 20 | Steam Engine | 15 | 45 | 10 | 8 |
| War Balloon | 2 | 100 | 60 | Steam Engine, Wind | 4 | 45 | 15 | 15 |
| Airship (Small) | 2 | 120 | 60 | Steam Engine, Wind | 6 | 35 | 15 | 15 |
| Airship (Medium) | 3 | 180 | 120 | Steam Engine, Wind | 6 | 40 | 20 | 30 |
| Airship (Large) | 10 | 250 | 180 | Steam Engine, Wind | 6 | 50 | 30 | 45 |

- Flown only with advances in Sail (Skycraft). Take-off and landing: always an Average (+20) test; a failure delays, or
  harms the craft, its people or the landing place. Other tests only when a machine is pushed past what it does.
- An airship can climb to 2,000 feet; most cruise much lower. Her usual crew is six: two pilots, two engineers, two hands.
  Wind alone moves her slowly; the engine pushes her even against moderately strong winds.
- A War Balloon flies slowly, even against all but the strongest winds, and carries coal for a week. It can be tethered
  in the air in fair weather.
- A gyrocopter's coal lasts 8 hours, or 4 with repeated use of the steam gun (live since #111 Build 3).
- A Critical on a flying craft is a sudden loss of height: a fright at best, a crash at worst.

### Empire in Ruins, pp. 37 to 39 (rules for one Medium Dwarf Dirigible; the Dwarfs book names it as its medium airship)

| Rule | Text |
| --- | --- |
| Profile | Enc 180, Carries 120, Move "2 or 6" (vanes and fins, or steam turbine), T 40, W 20, 30 yards |
| Over Carries | -1 SL on Sail tests for every 10% over |
| Cruising | 100 feet unless she is made to climb |
| Fins | Move 2, "even against the wind" |
| Steam | Move 6; 10 Enc of coal for every 6 hours of use |
| Height | to 2,000 feet by heating the gas; for every hour over 500 feet, 2 Enc for every additional 500 feet |
| Forced engine | 1 Enc a turn in an evasive manoeuvre, or while she keeps sailing into Very Strong winds |
| Her store | the book's craft sets out with 90 Enc of coal |
| Wind | both dice at the start of a journey; "thereafter check at dawn, midday, dusk, and midnight by rolling a d10" |
| Wind table | the Death on the Reik Companion's (p. 28), cell for cell: Calm nothing; Light +5%, nothing, -5%; Bracing +10%, +5% by tacking, -10%; Strong +20%, +10% by tacking, -20%; Very Strong +25% with the wind behind |
| Tacking | a side wind's gain "requires a successful Sail Test" |
| Very Strong, side or head | a successful Sail Test to land and take down her fragile parts before the wind harms her. If she cannot land: a Difficult (-10) Sail Test to steer; failed, a Critical Hit on a rolled location and 2d10 feet of height lost. Or turn so the wind is behind her: she "speeds off in that direction until the winds die down" |
| Pilot | Sail; without Lore (Engineer), -3 SL (older than the Dwarfs book's Sail (Skycraft)) |
| Hit location | reverse the attack dice or roll d100, by where the attack came from. Front: 01-50 Hull, 51-60 Deck, 61-70 Engine, 71-00 Balloon. Side: Balloon, Deck, Engine, Hull. Rear: Engine, Deck, Hull, Balloon |
| Criticals | a double is a Critical to the location struck; every hit after her Wounds reach 0 is one too |
| Hull | cargo spills, 1 Enc a turn for each Critical the hull has. Flaming missiles set flammable cargo alight |
| Deck | everyone standing on it: Challenging (+0) Athletics or a Strength 5 hit from splinters. A Blast that strikes the deck may be dodged: Blast +1 or +2 Average (+20), +3 or +4 Challenging (+0), +5 or more Difficult (-10) |
| Engine | speed down 25%, -1 SL on Sail tests after. Fire cannot spread there |
| Balloon | each Critical takes 500 feet off the height she can reach; after four she sinks to the ground. The cover is fireproof; a fire there is fought from the rigging (Challenging (+0) Athletics to climb) |
| Fire | starts with as many Ablaze as the Damage dealt. Each turn the craft takes that much Damage and that much coal burns. End of each turn, d10: 1 dies down (less a d10), 2-4 steady, 5-8 grows (plus a d10), 9-10 steady and spreads to the deck with d10 Ablaze. A deck or balloon fire rolls at -1; a deck fire that spreads adds one Ablaze to the hull |
| Firefighting | two pressure canisters: Easy (+20) Trade (Engineer), -2d10 Ablaze, then empty. Two damp cloths: Difficult (-10) Athletics, -1d10, three uses each |
| Crash | a sudden loss of height that brings her against treetops or rocks: everyone aboard, Challenging (+0) Dexterity or fall overboard, 20 yards; a Fate point lands them unhurt in the branches, 2d10 yards up. Under a falling wreck: a Damage +2 hit |
| Repair | 15 minutes, the right tools, Hard (-20) Trade (Engineer) undoes a Critical's effect; her stores hold material for three |

The book's own example fits the reading "Move is miles an hour" (the river rule): a trip of just under 80 miles takes
"two or three days depending on the wind", which is Move 2 on fins.

### What no owned book gives

A price for coal (Core, Dwarfs, Sea of Claws, the Death on the Reik Companion, Enemy in Shadows, Up in Arms and Winds
of Magic were searched). A fare for passage by air. Coal rates for the small and the large airship. A ceiling for the
War Balloon. Wind rules for gyrocopters. An encounter table for the air.

## What is already there (so nothing is built twice)

- **Flying on a map** (#111 Build 3, #118, #129): `sky.js` and the pure `sky-engine.js`, started from `mount.js`
  (`initSky`). Board, Take off, Land, Height and Burst on the pilot's panel; take-off and landing tests by code; height
  on the token in yards; the Flight odds; a clock for a gyrocopter's 8 hours and a War Balloon's week
  (`world.malusSky.coal` on the craft's token); buying by a Dwarf PC (`shop.js`, `sky.js` `paid`); NPC crews by `cast`.
  An airship has no coal count today. Guide part `guide/mounts/skycraft.md`.
- **Who is aboard:** `aboard.js` (one home for every vehicle since #131).
- **The wind table:** `boat-engine.js` `strengthAt`, `directionAt`, `windAt`, `windShift`, `windWords` (the same table;
  import them, do not copy them).
- **A journey handed to a vehicle's own code:** the DM Helper's `travel` asks `MalusBoat.river` (`takes`, `plan`,
  `stage`, `hazard`) when `by:` names a river boat (`dm-helper.js` `onRiver`, `roadOf`, `byWhom`, `travelMiles`,
  `travelStages`). The air journey is a third taker beside the road and the river.
- **Days that stop for the table:** `sail {op: "day"}` (ship-days.js) runs until the first thing the table must meet,
  then the DM passes the time and goes on. The same shape here.
- **Owed tests:** `tests.js` (`giveTest`, the gold button). A roll made in a player's window reaches the hidden login a
  moment later: wait for its record as `sail-table.js` `recordFor` does.
- **A vehicle's Critical by location:** `fight-vehicle.js` (#129, and a boat's location in #131 Build 3). Fire by the
  Round on a boat: `boat-wreck.js`. Falls by code (Core p. 166). Fate: `fate.js`. Blast: `fight-blast.js` (#121).
- **The airship deck plan:** the thread "Build driven vehicles Build 3 (river boats)" is making it. Not this brief's.
- **`> Do: crash <vehicle>`** ends a runaway on land (`do.js`, `vehicle-wreck.js`, #131 Build 2).

## Decisions

### Dustin's answers, round 1 (2026-12-27, 8:34 PM ET; all 14 as recommended)

1. **Which craft.** Journeys for all six Dwarf skycraft. The wind table for the four whose sheets say "Wind" (War
   Balloon, the three airships). Gyrocopters and gyrobombers fly in hops of their 8 hours of coal, with no wind table.
2. **One rule set.** The medium airship's numbers serve the small and the large one too: code invents no scale. The War
   Balloon keeps its own book rule (Move 4, coal for a week) and takes only the wind.
3. **Speed.** Move is miles an hour, as on the rivers. An airship makes 2 on fins with no coal, even into the wind, or 6
   on steam; the wind's per cent is added. The pilot's player picks fins or steam for each six-hour watch.
4. **Wind.** Both dice at the start, then a check at dawn, midday, dusk and midnight that changes it one step on a 1
   (the river rule, which the airship page cuts short). A side wind helps only by a passed test to tack.
5. **Coal.** Cargo by weight on her sheet: 10 Enc for six hours on steam, 2 Enc an hour more for each 500 feet above
   500, 1 Enc a Round when the engine is forced. Code counts it and warns. Out of coal she flies on fins but cannot climb.
6. **How much coal, and its price.** The DM says how much is aboard and names a price as made-up story, logged, on a pay
   card. Coal counts against her Carries; over it, -1 SL for each 10%.
7. **Height.** She cruises at 100 feet and may climb to 2,000 at the coal's cost. The DM says when the ground demands it.
8. **A gale.** The pilot's player chooses: land and wait, ride it out, or run before it.
9. **Damage on a journey.** Her sheet keeps Criticals to Hull, Deck, Engine and Balloon, and journeys count them.
   Repairs stay as live (the Dwarfs book's Difficult (-10) Trade (Engineering)), and take the page's 15 minutes.
10. **Fights in the air** are Build 2, for airships and the War Balloon. Gyrocopters keep today's rule.
11. **Who flies.** Only advances in Sail (Skycraft), as he decided on 2026-12-15. The older -3 SL rule for plain Sail
    without Lore (Engineer) is dropped.
12. **Night flying (a table rule).** One pilot flies from dawn to dusk. A night watch needs a second pilot; a lone pilot
    who flies on takes an Endurance test or a Fatigued for each night watch; or she lands or moors.
13. **On the way.** The Stage rules stay (weather, an Endeavour each that fits aboard, at most one encounter). Trouble
    on the ground is a sight below unless it can fly or shoot that high. An NPC crew flies by the same rules; a fare is
    the DM's story.
14. **Builds.** Two, at the end of the queue, after the airship deck plan is on `main`.

### Settled by earlier answers (told, not asked)

- Only a Dwarf buys a skycraft; anyone may ride in one (mounts round 1, answer 6).
- Code never moves or chooses for a PC; the two exceptions (a bolting mount, a runaway or sinking vehicle) are not widened
  here. A craft in a gale or out of coal goes nowhere by code: the DM tells what happens and the players say what they do.
- A PC's test is owed in their own player's window; an NPC's is rolled by code; dice are open.
- The DM may make up story (a coal merchant, a price, a fare), logs it, and never gives it out as a book's rule.
- DM tools are generic: no craft, place or person from the source adventure is named anywhere.

## How it works

### The craft's state (Build 1)

- **On her ACTOR,** flag `world.malusAir`: `{wind: {strength, direction}, feet, power: "fins" | "steam", crits: {hull,
  deck, engine, balloon}, off: {miles, side}, kit: {canisters, cloths, repairs}, burned}`. It is on the actor, not a
  token, so a journey works with no map open (the river boats do the same). The token's `world.malusSky` stays as it is.
- **Coal is a cargo item named "Coal"** on her sheet, its Encumbrance the count. The system then adds it to her load by
  itself and gives its own overload penalty; read that penalty, never count it a second time (#131's lesson). Parts of
  an Enc burned are kept in `burned` and the item drops by a whole Enc when one is used up.
- **Which craft take which rule** comes from the sheet's motive power and the book's name (`sky-engine.js` `bookCraft`):
  "Wind" in the motive power gives the wind table; "airship" gives fins at Move 2, coal by weight, height and the four
  parts; a War Balloon and a gyrocopter keep their clock.
- **Height on a journey** is in feet on the flag. On a battle map the token's height in yards stays the truth: taking
  off for a journey from a map sets 100 feet, and opening a map with her in the air sets the token from the flag.

### The plan (Build 1)

`travel {miles: 80, by: "<craft>"}` answers with:

- who has the controls (the pilot aboard, or the PC or NPC with the most advances in Sail (Skycraft)), who could
  relieve them, who is aboard, her load against Carries and the SL it costs;
- on fins and on steam: miles an hour in still air, hours, watches, days at two watches and at four, the coal it burns
  at 100 feet, and the coal aboard with the hours of steam it gives;
- for a gyrocopter: its Move as miles an hour, 8 hours a hop, the hops the way needs, and that each landing and
  take-off is a test;
- for a War Balloon: Move 4 and its week.

`travel {stages: N, days: D, by: "<craft>"}` counts Stages as for a river boat: the book's guidance, and nobody's own
Move changes it. It lists what falls due, as today. The miles and the hours decide the days.

### A Stage in the air (Build 1)

`travel {stage: k, of: N, by, hours: <under way>, power: "fins" | "steam", feet: 100}` draws the Stage's weather and
gives the Endeavour targets as today, then flies the hours watch by watch from the game clock's hour:

1. **Wind.** No wind kept on her flag: both dice. At each dawn, midday, dusk and midnight the hours cross: the d10
   check, `windShift` and a new direction when it changes. Dice in the open, one line a watch.
2. **A test only where the book asks:** to tack in a Bracing or Strong side wind (Challenging (+0), the book names no
   difficulty; failed, the side wind gives nothing); in a gale (below). No test for a tail or head wind, nor a calm.
   Modifiers by code: the load's SL, -1 SL for each Engine Critical. A PC pilot's test is owed in their window and the
   flight stops there until it is rolled; an NPC's is rolled now.
3. **Miles** for the watch: Move 2 or 6, less a quarter for each Engine Critical, plus or minus the wind's per cent,
   times the hours. A calm changes nothing for an airship (her fins and engine do not need wind).
4. **Coal** for the watch: on steam 10 Enc for six hours, by the hour; above 500 feet, 2 Enc an hour for each 500 feet
   begun (501 to 1,000: 2; to 1,500: 4; to 2,000: 6), on fins too. Her height cannot pass 2,000 feet less 500 for each
   Balloon Critical. A line when a watch's worth is left, and when it is out: steam and climbing stop, she comes down to
   100 feet on fins.
5. **It stops** at the first thing the table must meet, and says how many hours were flown so the DM can `pass` them
   and call again with the rest: a test owed, a gale, coal out, a night watch with no second pilot, a Critical, or the
   miles made. With `miles` given once in the plan, code keeps what is left and says when she is there.

Landing and taking off on the way (for the night, for coal, for a gale) are the live Average (+20) tests; the journey
gives them when the DM writes `land: true` or `takeoff: true`, with no map needed.

**Rule Zero.** Fins or steam, the height, who takes the wheel, landing, and the choice in a gale are the pilot's
player's. The DM asks by name, waits, then puts the answer in the call (`power`, `feet`, `driver`, `gale`); the answer
that tells of a gale says so in its last line, and the guide part says it first.

### A gale (Build 1)

A Very Strong tail wind is only +25%. A Very Strong side or head wind stops the flight with the three choices:

- `gale: "land"`: one Sail (Skycraft) test, Challenging (+0) (the page names no difficulty; it stands in for the usual
  landing test, not beside it). Passed: she is down and safe, and waits watch by watch until the wind drops; then the
  usual take-off test. Failed: she could not land, and rides this watch out.
- `gale: "ride"`: a Difficult (-10) test each watch the gale lasts. Passed: she holds her place, no miles. Failed: a
  Critical on a rolled part (d100 on the side column for a side wind, the front column for a head wind) and 2d10 feet
  lost. Whether that brings her against treetops or rock is the DM's: the line gives her height.
- `gale: "run"`: no test. She goes with the wind at her speed plus 25% until it drops. A head wind adds those miles to
  the way left; a side wind puts her that far off to port or starboard (a die says which), and the way left is the
  straight line back to where she was going. The miles go to the DM alone; what the pilot can see is the DM's to tell.
- Steaming on into it is by the minute, not the watch: `gale: "steam", minutes: N` burns 6 Enc a minute (1 Enc a Round)
  and holds her place. The DM uses it for a short dash to a landing place the story has put near.

### What breaks (Build 1)

A Critical on a journey comes only from a gale. Code rolls the part and keeps it:

- **Hull:** cargo spills 1 Enc a Round for each Hull Critical until it is mended, from the Coal item and the other
  goods in the share each has of the load; people do not spill. A 15-minute repair lets 90 Enc go first, so the line
  says so and the players may say what they hold on to (the DM takes that off the loss).
- **Deck:** the DM names who is on deck; each owes a Challenging (+0) Athletics test or takes a Strength 5 hit.
- **Engine:** a quarter slower and -1 SL, each time.
- **Balloon:** 500 feet off her ceiling; if she is above it she sinks to it; the fourth brings her down, and the DM
  tells the landing.
- **Mending:** the live repair test with `why: "mending <craft>, <part>"` undoes one Critical's effect; code takes 15
  minutes off the clock and one from `kit.repairs` (three on a craft when the DM has not said otherwise).

### Gyrocopters and the War Balloon on a journey (Build 1)

- A gyrocopter or gyrobomber: `hours` at its Move in miles an hour, the live coal clock primed at each take-off, no
  wind. Past its coal the call stops: it must land and take on coal where the DM says there is some.
- A War Balloon: Move 4, the wind table and the gale as for an airship, its week of coal on the live clock, no fins
  speed (the book gives none: with the engine out, where the wind takes it is the DM's).

### Air fights (Build 2)

For an airship or a War Balloon, on a battle map or as the marker on her deck plan (whichever the deck plan thread put
live; read its brief first):

- **Where a hit lands:** the attack's dice reversed on the column for where it came from. On a token with a heading,
  code works out front, side or rear; on a deck plan the DM's line says (`from the front`), side when it says nothing.
- **Criticals:** a hit on a double, and every hit once her Wounds are 0, on the part struck, with the effects above.
  The Dwarfs book's sudden loss of height still comes with each: how far is the DM's.
- **Fire:** a flaming hit on the Hull with coal aboard starts a fire as strong as the Damage dealt. Round end, by
  code: that Damage to her, that coal burned, then the Fire Intensity d10 in the open. Deck and Balloon fires roll at
  -1; none at the Engine. Fighting it: the canisters and cloths on `kit`, by test lines code knows (`> Test for <PC>:
  Trade (Engineer), Easy, the canister`; `Athletics, Difficult, the cloth`); a Balloon fire needs the climb first.
- **The deck:** a Deck Critical gives everyone on the deck the splinter test. A Blast that lands on the Deck may be
  dodged at the page's difficulty by each person in it, before `fight-blast.js` shares out the harm.
- **Forcing the engine:** a Round in which her pilot makes an evasive manoeuvre (the DM's test line says `evasive`)
  burns 1 Enc.
- **A crash:** when the DM rules that lost height brought her against the ground, `> Do: crash <craft>` (the live
  line, handed to `air.js` when the vehicle is a skycraft in the air): everyone
  aboard owes Challenging (+0) Dexterity or goes overboard, a 20-yard fall by the live falling rule, or their player
  spends a Fate point for the branches, 2d10 yards up. Code moves nobody before their test or their choice is in. A
  hit of Damage +2 for anyone the DM names under her.

### The guide, the parts and the table rules

Build 1: a new part `guide/mounts/air-journeys.md` (3 KB at most, first line `When: ...`), listed in
`dm-kit/guide/parts.json` and brought by a `travel` answer that names a skycraft; one pointer in
`procedures/travel.md` beside the river's ("By air: `by: "<craft>"`"); `skycraft.md`'s Coal line corrected for
airships. No new line in the DM's guide unless the look-up cannot bring the part; then one line, by the guide-room
rules. Build 2: `guide/mounts/air-fights.md`, and `skycraft.md`'s Critical line pointed at it.
The night-flying rule is a table rule: it goes in `dm-kit/table-rules.md` with its date and Dustin's words.

## Out of scope (do not build)

- The airship deck plan and any ship picture (the other thread's).
- A price list or a shop row for coal, and a fare table for the air: no book has one. The DM's story, by pay card.
- Coal for ships and river boats: no owned book counts it.
- Trading cargo by air, upgrades, an airship's guns and bombs beyond what a sheet already carries.
- An encounter table for the air, weather effects on a craft beyond the wind table, Navigation rules for the air: the
  DM's, by the Core's skills.
- Any scene, person or place of the source adventure.
- New art (the art rule: Foundry's own and installed art first).

## What it touches

Build 1: a new pure `air-engine.js` (speeds, the watch walk, coal, the gale's outcomes, the parts' effects, the miles
off course) and `air.js` (the flag, the Coal item, `takes`, `plan`, `stage`, the owed tests), started from `sky.js`
`initSky` as `MalusSky.journey`; `sky-engine.js` (which craft take which rule); `sky.js` (an airship's take-off line
tells her coal by weight; landing and take-off tests with no token); `dm-helper.js` (`onAir` beside `onRiver` in
`roadOf`, `byWhom`, `travelMiles`, `travelStages`); `tests.js` askers; `dm-kit/guide/mounts/air-journeys.md`,
`skycraft.md`, `parts.json`, `procedures/travel.md`, `table-rules.md`; `tools/lint/eslint.config.mjs` if a new Foundry
name is used. Tests: `tools/test/air-engine.test.mjs`, `dm-kit/build-test/mounts/test-air-journey.mjs`.
It imports from `boat-engine.js` and `aboard.js` and changes neither.

Build 2: `air.js`, `air-engine.js`, `fight-vehicle.js` (location and Critical for an airship), `fight-blast.js` (the
deck dodge), `round-end.js` (the fire), `do.js` and `vehicle-wreck.js` (`crash` for a craft in the air), `fate.js`, `tests.js`, the guide part. It shares
`fight-vehicle.js` and `round-end.js` with other builds: one at a time on them.

## How to check it worked

In the cloud, before each push: `node --test tools/test/*.test.mjs` with tests for the pure part (every cell of the
wind table on fins and on steam; the check at each of the four hours and none between; a tack passed and failed; coal
for 1, 6 and 13 hours on steam; the three height bands and none at 500 feet; the ceiling after one to four Balloon
Criticals; an Engine Critical's quarter; the three gale choices with forced dice; the way left after running before a
head wind and a side wind; the hull's spill shared between coal and goods; a gyrocopter's hops; the War Balloon's Move
and wind; a night watch with one pilot and with two), the panel unit tests, `node --check` on each changed script, JSON
parses, the linter.

**Build 1's PC step,** in the sandbox, after a world backup, forced dice where a roll matters, no music:

1. `test-skycraft.mjs` passes as it stood.
2. `cast` an Airship (Medium) with a Dwarf crew, and give a PC copy advances in Sail (Skycraft). Put 90 Enc of Coal on
   her: the sheet's load shows it and the plan for 80 miles gives the hours and coal on fins and on steam.
3. A Stage on fins with a light tail wind: the miles, no coal burned. On steam: 10 Enc for six hours.
4. A Bracing side wind: the copy's tack test is owed in its player's window; passed gives +5%, failed nothing.
5. Twelve hours across dusk: the wind check comes at dusk only; the flight stops at the night watch with one pilot.
6. At 800 and at 1,600 feet: 2 and 6 Enc an hour. Coal out on steam: she is on fins at 100 feet, and says so.
7. A forced Very Strong head wind: the flight stops and names three choices. Each in turn: land (passed, and failed),
   ride (failed: a part, 2d10 feet), run (the way left grows).
8. Each part's Critical in turn: the spill, the splinter tests owed, the slower Engine, the lower ceiling, the fourth
   Balloon Critical. A repair takes 15 minutes and one of three.
9. A Gyrocopter for 200 miles: two hops. A War Balloon with a strong head wind: Move 4 less 20%.
10. An NPC pilot: every test rolled by code, none owed. Load her past Carries: the SL shows once.
11. The Sandbox check is green. No campaign PC's sheet changed.

**Build 2's PC step:** a sandbox fight with the airship up: a shot from the front, the side and the rear lands on that
column's part; a double is a Critical; at 0 Wounds every hit is one; a flaming bolt at the Hull starts a fire that
burns coal and grows and dies by forced d10s; a canister and a cloth; a Blast on the deck dodged by one copy and not by
another; an evasive Round burns 1 Enc; `crash` with one copy passing, one falling and one spending Fate; the fight
rules, vehicle and skycraft tests pass again.

Watch list (a real table): the first journey by air; the first gale; the first time the coal runs low far from a Dwarf
hold.

## Readings told to Dustin, not asked

- "Check by rolling a d10" is read as the river book's rule, which it is copied from: a 1 changes the wind one step.
- A test the page gives no difficulty for (tacking, landing in a gale) is Challenging (+0), the Core's default.
- "For every additional 500 feet" is read as each 500 feet begun above 500.
- A turn on those pages is a Round.
- A calm does not slow an airship: the river's calm rule is for sails.
- By the book a Hull Critical can empty about 90 Enc before one repair is done.
- The kit of the book's craft (two canisters, two cloths, material for three repairs) is taken as any Dwarf airship's
  unless the DM says otherwise.

## Build 1 as built (cloud, 2026-12-28; not yet proved on the PC)
Thread "Build airship journeys Build 1", branch `claude/project-thread-0fi58j`, NOT on main. Cloud checks pass; the PC step
is `node dm-kit/build-test/mounts/test-air-journey.mjs` (after `test-skycraft.mjs` as it stood), then the Sandbox check.
New: `air-engine.js`, `air.js` (handed over as `MalusSky.journey`), their tests, the guide part
`dm-kit/guide/mounts/air-journeys.md` (event `air_journey`), the table rule. Changed: `sky.js`, `sky-engine.js`
(`journeyOf`), `vehicle-own.js` (mend), `dm-helper.js` (travel), `pages.py`, `parts.json`. `tests.js` was not needed.

Readings and deviations (Dustin may change any of them):
- **A call names the pilot and fins or steam.** With no `driver` and nobody at her controls, or no `power` for a PC
  pilot's hours, code asks instead of flying (Rule Zero). A pilot once named stays; the power is asked each call. An NPC
  pilot keeps what she flew on.
- **Mending does not move the clock.** The line says "`pass` them" (15 minutes), as every other stop of the flight does.
- **A hull spill** takes the coal's share off her sheet; the goods' share is told for the DM to take off.
- **Each Engine Critical** takes a quarter of her full speed (two = half, four = none).
- **The wind's per cent counts on fins too** (the book's table is for the craft, not the engine).
- **Both wind dice again** when more than a watch passed since the last check (a night on the ground, a gale waited out
  with no calls): the checks in between were never rolled.
- **Her clock** runs from the later of the game clock and where her last flight ended, so a flight called before its hours
  are `pass`ed still goes on from where it stopped. The watches are cut at the calendar's own midnight.
- **Riding a gale out** still burns what her height costs; waiting on the ground burns nothing.
- **Running before a side wind** keeps one side while the gale lasts; the way left is the straight line from where she is.
- **`land: true` in a gale** is the gale's own landing (Challenging), not the ordinary one.
- **A gyrocopter's eight hours and a War Balloon's week** start at each journey take-off, as the skycraft code has it on a map.
- **The guide part** comes by its event and words and is named in the guide's table; the `travel` tool key brings the
  road's part as before.
- **A kept sheet** is a journey's only when it is the table's own (bought, cast, or flown before): a pack's template lying
  in the world is not taken.

Known limits:
- A Fortune reroll of a failed ride-out Test does not undo the Critical the first roll gave: the DM puts it right
  (`> Test` again is not needed; the craft's flag holds the count).
- A second pilot aboard counts as the night's relief without a word from their player (the table rule asks only that one
  is aboard).
- A craft in the air whose map is opened is lifted by the skycraft code, which primes a gyrocopter's map coal clock anew.
- To prove on the PC (the test prints them): the Coal item's type (`trapping`) and that the system weighs it; the
  sheet's `details.motivePower`; `status.encumbrance`.

## Build 2 as built (PC step PASSED 2026-12-30, tested at 0fee78b; LIVE on main)
Thread "Build airship fights in the air", branch `claude/project-thread-6gauve` (main with Build 1's branch merged in), NOT
on main. Cloud checks pass (node tests, panel tests, lint). The PC step, after Build 1's: `test-fight-rules.mjs`,
`test-wrecks.mjs` and `test-skycraft.mjs` as they stood, then `node dm-kit/build-test/mounts/test-air-fight.mjs`, then the
Sandbox check. Deploy carries `dm-helper.js` (the travel words `fire`, `crit`, `rounds`); the bridge restarts (`pages.py`
has the event `air_fight`).
New: `air-fight-engine.js` (the rules), `air-fight.js` (their hands, handed over as `MalusSky.journey.fight`), their tests,
the guide part `dm-kit/guide/mounts/air-fights.md`, the PC test. Changed: `air.js`, `air-engine.js` (her state keeps her
fires, who is in the rigging, the party a call put aboard, the cloths used), `fight-vehicle.js`, `fight-settle.js`,
`fight-blast.js`, `fight-words.js`, `vehicle-engine.js`, `vehicle-drive.js`, `vehicle-own.js`, `do.js`, `dm-helper.js` (one
line), `pages.py`, `parts.json`, the guide's look-up line. NOT touched, though the brief named them: `round-end.js` and
`vehicle-wreck.js` (the Round's end aboard her is `air-fight.js`'s own hook, as the boats' is); nor `fate.js`, `tests.js`,
`panel.js`, `do_lines.py`, nor any of the river boats thread's files.

Readings and deviations (Dustin may change any of them):
- **Where a hit came from.** On a map code reads her token's last move for her heading (within 45 degrees of it is the
  front, past 135 the rear, else the side). With no move to read, the DM's word in the attack line (`, from the front`);
  with neither, the side. A blow from her own deck is the side.
- **"As strong as the damage dealt"** is the Wounds the flaming hit cost her. A War Balloon always has coal to catch.
- **A fire's harm each Round** is its Ablaze off her Wounds; only a hull fire eats coal (as much as its Ablaze). A War
  Balloon's coal is on a clock, so code tells the DM and burns nothing.
- **A canister or a cloth is used up only by a passed Test.** A Fortune reroll of a Test that already did its work does
  nothing more aboard.
- **A fire in the balloon** needs the climb first (Challenging Athletics, its own Test line); whoever is up stays up
  until that fire is out.
- **At 0 Wounds** she is not called destroyed: every hit is a Critical, and whether she still flies is the DM's to tell.
- **A crash never moves or harms a PC.** A PC who fails the Dexterity Test gets no fall by code: the DM asks their player
  (the fall, or a Fate point for the branches) and code gives both lines. An NPC who fails falls 20 yards by code. The
  hit on anyone under the wreck is the DM's `> Damage:` line.
- **A Blast on her deck** is one whose attack struck her Deck. Those on her token may Dodge; a PC's harm waits for
  their roll.
- **An evasive manoeuvre** is a Sail Test whose reason says so: 1 Enc burned, passed or failed. What it gains is the DM's.
- **The DM's Ablaze Condition** on her (an Incendiary, a ruling) becomes a hull fire if she has coal, and code takes the
  Condition off again: left on, the Round's end would burn her a second time by a person's Ablaze rule. So her token
  shows no flames; her fires are on her flag and in the DM's lines. A fire is ended by `travel {by, fire: "hull 0"}`.
- **A crash sets her down** (her state, and her token with whoever is still on it), reason "crashed".
- **An evasive Round and the climb** count only for someone aboard her, at her controls or of her crew or party: the same
  words on a cart's or a ship's Test do nothing here.
- **A fight never changes who flies or crews her:** its saves keep the pilot and crew the journeys set.
- **With no fight on** the DM counts Rounds (`travel {by, rounds: N}`); in a fight code does at each Round's end.

Known limits: the fight engine's own files (`fight-vehicle.js`, `fight-settle.js`, `fight-blast.js`) have no cloud test and
are proved only by the PC step; whether Foundry keeps a movement history for a token moved outside a fight is printed as
INFO there. A fire does not spread to people on deck. Fires burn on after a fight until someone puts them out or the DM
ends them.

What the PC step showed (2026-12-30, four passes; `test-air-fight.mjs` 57 of 57, `test-air-journey.mjs` 54 of 54,
`test-skycraft.mjs` 77 of 77, `test-wrecks.mjs` 66 of 66, the fight rules' Blast part 41 of 41, the Sandbox check green):
- A token moved by code keeps no movement history, so the map does not give her heading then: with no word from the DM a
  hit counts as from the side. The DM's `, from the front|side|rear` is the sure way.
- Fixed on the way: the DM's book-keeping words (`coal`, `fire`, `crit`, `rounds`) ask no pilot's skill (a flight still
  does); on a map a craft answers to her sheet's name as well as her token's; `travel` with a skycraft's word and no such
  skycraft says so instead of answering as a road journey; the Blast line says "no test to avoid it but an airship's
  deck's Dodge" when the deck's Dodge applies.
- Not shown on the PC: a crew member (an NPC) failing the deck's Dodge (the passed one and both PCs' were shown).
