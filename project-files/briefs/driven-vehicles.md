# Brief: driven vehicles (carts, wagons, coaches, litters and river boats)

Status: **Build 1 LIVE, PASSED 2026-12-24** on its sixth PC run (`main` d333667e to 1099371c; Dustin's card "Yes, in its
turn", 03:19 UTC; thread "Build driven vehicles Build 1"). **Build 2 LIVE, PASSED 2026-12-25** (`main`
1077588b to 38560bd5; Dustin's "Yes to all", 17:41 UTC; thread "Build driven vehicles Build 2"; see "Build 2 as built").
**Build 3 LIVE, PASSED 2026-12-25** on its fourth PC run (`main`
33cbad8 to bc35767; Dustin's card "Yes, in its turn", 21:34 UTC; thread "Build driven vehicles Build 3 (river boats)"; see
"Build 3 as built"). The Sandbox check with his Gamemaster window in: 216 of 216 (d93eb7fb, 2026-12-26). #131 closed.
Dustin answered "recc with one reservation. the norsca rulebook i have has a lot of sailing rules." to all 13 round 1 questions (2026-12-23, 4:36 AM ET), and "recc. i would make sailing a whole other build considering how
big it is in sea of claws." to round 2 (4:38 AM ET). Every answer under "Decisions" is his decision: do not re-ask.
Spec issue: #131.
Thread: "Design driven vehicles: carts, wagons, boats" (design, 2026-12-23 ET, Opus 5.6 at extra-high effort).
Builds: three, each a cloud thread and then its PC step (workflow rules 1, 5, 8 and 9).
QUEUED: at item 31 (i) of the build queue, after the branching timeline #45 (his round 1 answer 13).
Sailing, on the sea and in big ships, is **not** in this brief: `sailing.md` (spec #132, at the end of the queue).
Needs first: #129 (a melee blow at a vehicle): on main, PASSED 2026-12-23. Build 3 needs Build 1; Build 2 needs Build 1.

## Goal

A player can buy a cart, a wagon or a coach at the book's price, hitch their horses to it, climb up, take the reins and
drive it on any outdoor map with everyone aboard, the team and the vehicle moving as one. Goods ride on the vehicle's
own sheet and too much of it slows the work. A road journey by coach, wagon or barge goes at the book's pace, with the
book's tests and no others. In a fight the driver can race, ram and lose control; harness, wheels and seats can be hit;
a runaway or a crash plays out by the book, in the open. On a river, anyone can row a boat or take a barge's tiller, and
wind, rocks, holes and sinking go by the river book. The DM can put any of these on a map with an NPC driver and crew.
Generic: any vehicle with a sheet in the owned books, any map, any campaign.

## What the books say

Own words; the page or journal is the source. All of these are books Dustin owns.

### On land

| Fact | Where |
| --- | --- |
| With the Drive skill there is no test in ordinary conditions; a bad road or bad weather calls for one; without the skill even simple driving may need a test. In a fight Drive may be used to ram an enemy or outrun them | Core p. 122 |
| Team and driver by vehicle: a cart 1 driver and 1 animal, a coach 2 drivers and 4 horses, a wagon 1 driver and 2 horses | Core p. 306 |
| Fares per mile: a coach 2 pence inside, 1 penny on top; a barge 5 pence in a cabin, 2 pence on deck; a cab 3 pence a town district; a ferry 1 penny per 20 yards. A public coach has Move 6, a barge Move 8, about 30% faster down the river and slower up it | Core p. 262 |
| Price GC, own Enc, Carries, pulled by (A animals, O people), T, Wounds: **Cart** 20, 10, 25, 1 A, 25, 10. **Handcart** 10, 5, 50, 1-2 O, 20, 8. **Chair** 25, 5, 10, 2 O, 20, 8. **Small Litter** 30, 10, 10, 2 O, 30, 20. **Large Litter** 45, 20, 20, 2-4 O, 35, 35. **Coach** 150, 100, 80, 2-4 A, 45, 50. **Light Wagon** 75, 30, 30, 2-4 A, 50, 35. **Medium Wagon** 100, 50, 60, 2-6 A, 50, 60. **Heavy Wagon** 125, 75, 100, 2-8 A, 50, 95 | Enemy in Shadows Companion (EiS), "Vehicles of the Empire" |
| Wheels make the load a tenth of its weight for whoever pulls: a tenth of the vehicle's own Enc and everything in it | EiS, same |
| Pace per point of Move: 1 mile an hour at a walk, 1.5 at a trot, 2 at a canter; hours before an animal tires, as for riding | EiS, "Travel Speed" |
| A team may Walk or Trot safely; people pulling or carrying may only Walk. A Run: a Challenging (+0) Drive test every mile, 10 harder for each mile already run. A failure slows the team to a Walk and each animal makes a Challenging (+0) Endurance test or is Fatigued (one more at -4 SL or worse, and 1d10 Wounds less TB, at least 1, at -6). The driver's own -6 SL draws the Vehicle Mishap table | EiS, "Vehicle Speeds" |
| **Vehicle Mishap** (system table `vehiclemishap`): Out of Control 1-50, Damaged 51-79, Broken 80-95, Crash 96-00 | EiS |
| Out of Control: nobody steers, speeds up or slows it; unless someone acts, within 1d10 Rounds it hits something: Damaged at a walk, a Crash if faster. The same when the driver is killed or kept from steering | EiS |
| Damaged: a walk at most until mended; driven faster it is Broken after 1d10 Rounds | EiS |
| Broken: the team may come loose, and the driver makes a Challenging (+0) Athletics test or falls and is Dragged; the vehicle takes 1d10 less TB; each person aboard 1 Wound that nothing lessens; it goes nowhere until mended. Moving faster than a walk, it is a Crash instead | EiS |
| Crash: each person aboard 2d10 Wounds less TB and AP, at least 1; the vehicle 2d10 less TB, at least 1; not driven until mended | EiS; Core p. 122 |
| A melee blow at a standing vehicle hits; at a moving one, or at a chosen part, a called shot at -20. The driver of a moving vehicle struck in melee may defend with Drive. Most vehicles are Large targets (+20). Arrows, bolts and bullets do them no real harm, but the GM may let a called shot at a weak part have its effect | EiS, "Attacks on Vehicles" |
| A vehicle takes no Critical Wounds. A Critical on a called shot: **harness**, the team is cut loose (Out of Control); **wheels**, it stops until mended, a two-wheeler tips everyone out (a 1-yard fall); **seats or cargo**, half the Damage also lands on a random person or item, and a chair or litter drops. A Critical while moving, or 0 Wounds: the driver makes a Drive test at -20 or the mishap table is drawn | EiS, same |
| Leaping onto a moving vehicle: Challenging (+0) Athletics from another at the same speed, 20 harder from standing; a miss is a 2-yard fall | EiS, "Move Over!" |
| Mending: Trade (Carpenter), Trade (Cartwright) or the like, an hour each, 1d10 + SL Wounds back; a spare wheel by a Drive or Trade test; an inn's smith can patch it to reach a town | EiS, "Repairing Vehicles"; Core p. 122 |
| Shooting at someone aboard: cart no penalty, coach and light wagon -10, medium and heavy wagon -20; rowboat none, barge -10, patrol boat -20. A miss by 0 to -2 SL hits the cover. A cart seats one or two, a wagon's bench three | Up in Arms, "Artillery and Damage to Structures" |
| In a pursuit, Drive stands in for Athletics; the simple and complex pursuit rules | Core p. 166; Up in Arms p. 127-129 |
| Dwarf vehicles point to EiS for land and Sea of Claws for water | Dwarfs, "Vehicle Rules" |

### On rivers

| Fact | Where |
| --- | --- |
| The boats (price GC, Carries, Move, T, Wounds): Row Boat 6, 60, 4, 35, 10. Fishing Skiff 45, 120, 6, 40, 20. Typical Barge 225, 300, 8, 45, 60. Large Barge 445, 500, 6, 45, 90. Patrol Boat 655, 80, 9, 60, 120, with 1 AP and a ram. Each 10% over Carries: -1 SL on handling it | Death on the Reik Companion (DotR) p. 33, a picture |
| Coracle: 2 GC, Carries 5, Move 3 by one rower, T 25, Wounds 10 | Sea of Claws, "Example Boats" |
| **Boat Handling:** Sail for whoever has the tiller, Row for the best rower on a rowing boat. Lore (Riverways) +1 SL. Skilled hands test only when something happens, or once a Stage on a journey by EiS Travel. Anyone may row; without Sail, each day a Challenging (+0) Agility test or the boat goes 25% slower that day (half speed at -6 SL) | DotR p. 28 |
| **Wind,** a d10 for strength and one for direction (tail, side, head): Calm, drift down at a quarter speed and -10; Light, +5%, nothing, -5%; Bracing, +10%, +5% by tacking, -10%; Strong, +20%, +10% by tacking, -20%; Very Strong, +25%, a test to get the sail down, a test to save the rigging and -25%. A failed test in a very strong side wind: the sail and rigging go, the boat takes on water, and a test each turn (5 harder each failure) rights it before it sinks in TB Rounds | DotR p. 28 |
| Wind changes a step on a 1 on a d10; calm goes only to light, very strong only to strong | DotR p. 28 |
| Hazards: debris, a failed test is two hull hits of +10; rocks, one of +15, 20% aground and 50% holed; shallows, one of +5, 40% aground. Row or Sail, or a Perception test in time, gets by; a Huffer always does (6 shillings a small boat, 3 GC a large one) | DotR p. 31 |
| Aground: 12 Damage to the hull and a dead stop; a Strength test, as hard as the boat and cargo are heavy, pulls it off, with ropes, people and beasts helping | DotR p. 30 |
| Holed: it sinks in as many minutes as its Toughness unless patched; while it ships water, -10 to handle it for each turn; bailing takes twice as long; cargo spoils | DotR p. 30 |
| Accidents: the boom swings (Challenging Dodge or +5 Damage, then Challenging Athletics or overboard); rigging or tiller breaks | DotR p. 31 |
| A boat burns whatever its Toughness; anything that would set a target Ablaze gives a boat one Ablaze | DotR p. 31 |
| Locks: Row or Sail passes them; without, an Average (+20) test, and a table of knocks for a failure. Tolls: a few shillings to 1 GC for a small barge, 6 to 12 GC for the largest | DotR p. 24-26 |
| Mending: Trade (Boatbuilding), or Carpentry at -10; each test 1d10 hours and 1d10 Wounds; a hull only out of the water; a boatbuilder 1 GC a Wound. A quick patch: 20 minutes at -10 to -30, and it weakens each day | DotR p. 30 |
| A blow at a boat in melee always hits, but the boat's TB is multiplied when the attacker is small beside it; hit location and critical tables for a rowing boat, a sailing boat and one with both; Splinters and Holed ratings; fire spreading by a table; small arms rarely trouble it but may hit the crew | Sea of Claws, "Damaging Boats", "Boat Critical Hits" |
| A collision: each boat takes the other's Collision Rating (TB + a tenth of its Wounds) plus the Move of the one that rammed | Sea of Claws, "Collisions" |
| Swimming and drowning | Core pp. 131, 181 |

**The books disagree, and which one we follow:** Core and DotR give a barge Move 8 on a river, Sea of Claws 3 on the
sea: rivers use DotR's (round 1 answer 10). The Sea of Claws Foundry sheet of the Patrol Boat (T 40, W 75, 390 GC) is
not what either book prints (T 60, W 120, 655 GC): code writes the books' numbers on the one it makes. EiS prints
"Difficult (-20)" for the -20 Drive test: the number counts, as #129 has it. Core's own 1d10 driving mishap table
(p. 122) gives way to the EiS one, as the DM's guide already says.

Not in any owned book: how long hitching, getting on or off takes; how much of a turn driving uses; what being run
down does to a person; how big a cart or wagon is on a map. Dustin decided the first three (answers 4, 5 and 8, and the
mounts' table rule); the sizes are a reading (below).

## What is already there (so nothing is built twice)

- **Skycraft (mounts #111 Build 3, `sky.js` and `sky-engine.js`)** have the whole idea: people on a craft's token
  (`world.malusAboard {craft, dx, dy}`), Board and Get off, first aboard with the skill takes the controls, the craft
  carries everyone, a PC at the controls of a craft that is not theirs is lent Owner and gives it back, `cast ... crew`,
  the pay card, the made sheet. `isCraft` lets in air vehicles only. Its lessons: never write ownership INHERIT on an
  unlinked token; a test's cleanup filters on a real flag.
- **A blow at a vehicle (#129,** `fight-vehicle.js`, `vehicle-engine.js`, guide part `mounts/vehicle-blows.md`):
  whether it hits, by the book the vehicle is in; `called shot at the wheels`; `moving` and `standing still`; no
  Critical Wound and no Prone on a vehicle; what a Critical or 0 Wounds means, as a line to the DM. It asks
  `MalusSky.driverOf(td)`, which knows a skycraft's pilot only. **These builds follow what #129 decides and do not
  rewrite it.**
- **A shot at a vehicle (#118):** Size by the book, +20 for a cart or wagon (`fight.js vehicleOdds`, part
  `mounts/vehicle-shots.md`).
- **WFRP4e 10.1.2** has a vehicle sheet: Toughness, Wounds, Carries, encumbrance with people past the crew at 6 Enc each,
  its overload penalty (-1 for each 10% over), a passengers list by actor, roles, crew tests, `system.collision`, the
  Sea of Claws Size table for blows, hit location tables for boats. The EiS module has the nine land vehicles and the
  animals as actors; Sea of Claws has the boats. Traps, read 2026-12-23: every EiS vehicle has Length 0 (the system calls
  it Tiny), no Move, no picture of its own and a 1x1 token; on **any** new vehicle actor the Sea of Claws module swaps a
  stand-in picture for a ship's and, in **every** window, opens a dialog asking to add roles and tests when the sheet
  has none. A made vehicle gets its own picture and one role item in the create data, so neither happens.
- **Mounts (#111 Builds 1 and 2):** an animal bought, owned, led, left, fed and cared for; the pay card; the bolting
  mount carried by code with Calm and Jump off; the GM-window guard (#110) with its one exception; the pace limits and
  the Riding Mishap table; `travel {pace, hours}`.
- **Tests by code (#90),** `> Damage: <token>, fall of N yards`, `leap-fall.md`, the shop, `shop bill`, food and water,
  token stacking (`stack-engine.js` sorts a vehicle under everyone; `placement.js` lets people share a vehicle's
  squares), the combat move limit (#115), hirelings, `procedures/travel.md` and `pursuit.md`.
- **Maps:** `river-barge` in the map catalogue (deck, hold and cabin), a barge on a wooded river, rapids. One cart
  picture (`prop-library.json` "cart", Forgotten Adventures free set).

## Decisions

### Dustin's answers, round 1 (2026-12-23, 4:36 AM ET; all 13 as recommended)

1. **What is in:** the EiS cart, light, medium and heavy wagon, coach, handcart, chair and litters; the river boats
   coracle, row boat, skiff, barge, large barge and patrol boat.
2. **On a map:** a cart, wagon, coach or small boat is a token you sit on. A barge is its own deck map, and hits on the
   boat land on its sheet.
3. **The team:** each animal is its own token, hitched in front and moving with the vehicle. It can be shot, scared or
   cut loose. It is drawn narrow, so a pair fits a wagon's width.
4. **Who drives:** anyone aboard may take the reins or the oars, one at a time, and their player drags the vehicle with
   everyone on it. Someone with no Drive, Row or Sail advances tests every Round in a fight and once a Stage on a
   journey.
5. **TABLE RULE, a driver's turn:** a Walk or a Trot is the driver's Move and leaves their Action; a Run takes both,
   and a Challenging (+0) Drive test each Round.
6. **Code may carry PCs** on a runaway vehicle, or when it tips out, sinks or crashes: the second exception to "code
   never moves a PC", after a bolting mount. Players may jump off first. A crash does the book's 2d10 Wounds a person,
   rolled in the open.
7. **Arrows, bolts and bullets** do a cart, wagon or coach no harm, but a called shot that rolls a Critical can cut the
   harness or break a wheel. Artillery and fire do full harm.
8. **TABLE RULE, running someone down:** Drive against Dodge; damage by the Sea of Claws collision sum, the vehicle's
   TB plus a tenth of its Wounds plus its Move (a light wagon behind draught horses: 5 + 3 + 5 = 13).
9. **On the road:** no roll for a skilled driver on a good road. A bad road or bad weather is one Drive test a Stage.
   Running the team is one test a mile.
10. **On a river:** the Death on the Reik Companion, one boat test and one wind roll a Stage, at its speeds (a barge 8).
11. **Goods** go on the vehicle's own sheet. A person counts 6 Enc. Too much load costs what the books say. Coach and
    barge fares (Core p. 262) by pay card.
12. **Out, for later:** trading cargo for profit, coach and boat upgrades, weapons mounted on a vehicle, the steam tank
    (no owned book gives it numbers).
13. **Three builds:** owning, driving and land journeys; fights and crashes; river boats. At their place in the queue.

### Dustin's answers, round 2 (2026-12-23, 4:38 AM ET)

- The sea and the big ships go by Sea of Claws in code, as **a whole other build**: `sailing.md`. Nothing in this
  brief sails on the sea. Rivers stay with the Death on the Reik Companion.

### Settled by earlier answers (told, not asked)

- The DM never drives, boards, hitches or lets go for a PC. A `> Move:` of a vehicle whose reins a PC holds is refused,
  as is a `> Do: mount` or `dismount` naming a PC (Rule Zero, mounts round 1 answer 3).
- Getting on or off uses your Move in a fight (table rule, 2026-12-15). Coin leaves a sheet only by its player's Pay.
- The animals' own tests are rolled by code in the open; a PC driver's tests are owed in their window with the gold
  button (mounts round 2 answer 3). Stabling and coach-house prices are the DM's made-up story, billed by pay card.
- Stats and prices only from the owned sheets and books. A build bins, never deletes. Tokens: the book sheet's art or
  installed art first, Claude-made art last. No NPC on a map the DM has not established.
- Battle maps keep the 2-yard square grid; travel and town maps stay gridless.

## How it works

### One home for people aboard (Build 1, first commit)

`sky.js` keeps who is aboard, who holds the controls, seats, lending and carrying. That moves out into `aboard.js` with a
pure `aboard-engine.js`, and `sky.js` keeps only what flies. Its interface is small: `on(td)` (the vehicle this token is
aboard), `people(v)`, `driver(v)`, `board`, `alight`, `take`, `letGo`, `carry(v)`, `mayStand`. `driverOf` for #129 and
the fight parts then answers for every vehicle: `{token, item}` with Drive, Row or Sail as the vehicle asks. The skycraft
PC test must pass unchanged before anything else is built on it. Flags stay as they are (`world.malusAboard`), so nothing
placed in the world breaks.

A new `vehicle.js` with a pure `vehicle-drive.js` has the ground: the team, the heading, the pace, the load, runaways.

### The vehicle and its team on the map (Build 1)

- **Making one:** a vehicle is made from its owned sheet by name (`cast`, or a player's Pay) with a picture, the token
  size below, a role item (Driver, with Drive), Size Large, and the system's passenger icons switched off
  (`wfrp4e.hidePassengers`), since the people stand there as tokens. The token is linked when a player owns it.
- **Squares** (width by length; a reading, since no owned book measures a cart; the probe fits them to the art): handcart
  and chair 1x1; small litter 1x2, large litter 2x2; cart 2x2; coach, light and medium wagon 2x3; heavy wagon 2x4. A
  hitched animal is drawn 1 wide and 2 long, so a pair fills the width. Its own size comes back when it is unhitched.
- **Hitching:** the panel's "Hitch <animal>" beside the vehicle, for an animal the player owns and leads, up to the
  book's number; it takes its place in front, pairs from the vehicle outward. NPCs' teams by `cast` (`team: "2 Draught
  Horse"`) or `> Do: hitch <animal> to <vehicle>`. In a fight hitching is not possible in a turn (the DM says how many
  Rounds); **cutting loose** is an Action with a blade in hand, one animal, by its button or the DM's `unhitch` line. A
  hitched animal has the state `hitched` beside ridden, led and left; it eats and is cared for as before. An animal that is
  ridden cannot be hitched.
- **People instead of animals:** a handcart, chair or litter needs people at its handles. "Take the handles" is each
  player's own button. The first is the one who leads: their player drags it, at a Walk only; the others go with it because
  they pressed the button, and may let go on any turn. With fewer than the book's number it does not move.
- **Heading:** the vehicle faces one of four ways: the way its last step went. The team swings round in front, the
  vehicle's width and length change places, and everyone keeps their seat. The whole length must find free squares at the
  end of the move and on the way (walls, solid tokens); if not, the move is refused and the player is told what is in the
  way. No owned book gives a turning circle: none is made up.
- **Driving:** the driver's player drags the vehicle (or the driver's own token: the same thing). The table GM's window
  carries the team and everyone aboard, by the skycraft's `carry` and marks. People aboard step between seats and off by
  the panel; a drag of a passenger's own token off a moving vehicle is refused with "Get off" named.
- **Speed in a fight:** the slowest animal's Move M: Walk 2 x M yards, Trot 3 x M, Run 4 x M (EiS's 1, 1.5 and 2). The
  length of the drag chooses the pace and the panel shows it before the first one ("Coach: walk 10, trot 15, run 20
  yards"). A Walk or Trot spends the driver's Move, a Run their Move and Action (table rule); `move-limit.js` counts the
  vehicle's path against the driver, and a passenger being carried spends nothing.
- **No Drive advances:** a Challenging (+0) Drive test each Round the vehicle moves in a fight (Drive is a basic skill).
  Trained (Drive) on the animals is shown to the DM, who may make an untrained team harder (Core's trait has no number).
- **NPC drivers:** `> Move: Coach to the bridge, trot`, the same words as a skycraft; the driver's tests by the NPC
  rule. `cast {who: [{name: "Coach", crew: "Coachman", team: "4 Draught Horse"}]}` seats the crew and hitches the team.
- **Indoors:** a vehicle and its team stay outside an indoor or underground map, as a mount does (state `left`).

### Owning one, and its load (Build 1)

- **Buying:** `shop find` lists the EiS vehicles at the book's price; `shop offer` makes the pay card; Pay makes the
  sheet, gives the player Owner, names it "<PC>'s Light Wagon" until renamed, and puts its token beside the PC on an
  outdoor map. Its animals are bought as animals. `shop sale` of a vehicle bins its sheet after Sell, its goods first
  offered back to the owner's PC. States: `with` the party (comes to each new outdoor map, team hitched) or `left` at a
  named place, by the owner's panel.
- **Goods:** the panel's Load and Take move an item, or part of a stack, between a PC and a vehicle they are aboard or
  beside. Any PC may; each move is one line in the table's log, so nobody's goods move unseen. The GM's sheet drag still works.
- **How heavy:** the sheet's own sum, each person aboard 6 Enc, the driver too (Sea of Claws' table by Size for others; on a
  boat its book crew is already counted in, so only people past it weigh). Over Carries: -1 SL
  on Drive for each full 10% (the system's own penalty, checked by the probe so it is not counted twice). A team pulls a
  tenth of vehicle plus load, shared evenly; an animal whose share and packs pass its own limit gets Core's overburdened
  penalties (p. 293) from its sheet. The panel says "80 of 100, 2 people more would strain it" in words.
- **Fares:** `shop bill {to, fare: {by: "coach" | "coach top" | "barge cabin" | "barge deck" | "cab" | "ferry", miles}}`
  works out Core p. 262's price for the pay card, so no price is typed from memory.
- **Mending:** `> Test for <PC>: Trade (Carpenter), ..., mending <vehicle>`: an hour on the clock and 1d10 + SL Wounds; a
  Damaged or Broken state cleared by its own test. A spare wheel by Drive. A smith or cartwright: the DM's price, by bill.

### Journeys by road (Build 1)

- `travel {stages, days, by: "<vehicle>"}` for a vehicle the party has, or `by: "coach"` for a public one (Move 6, Core
  p. 262, its own drivers, no tests of the party's). Pace from the slowest animal; the Stages halve when everyone rides at
  Move 6 or more, a team of draught horses (Move 5) does not. The answer names who sets the pace.
- **Each Stage** the answer says who drives (the last to hold the reins, or the DM asks) and whether a test is owed:
  none on a good road for a driver with Drive; one for a driver without; one when the DM passes `road: "bad"` or the
  Stage's drawn weather is rain or worse (Challenging (+0) unless the DM names another). A PC's test is owed in their
  window. A plain failure costs time: the DM says what (a wheel in a ditch, an hour lost). -6 SL draws Vehicle Mishap.
- `travel {pace: "trot" | "canter", hours, by}` uses the mounts' limits for the team; `run: <miles>` takes the driver
  through EiS's test each mile, 10 harder each time, stopping at the first failure, with each animal's Endurance in the open.
- Food, water, care at dawn, Weather, Endeavours and Encounters stay as `procedures/travel.md` has them. An encounter on
  the road opens its map with the vehicle, its team and everyone aboard in their seats.

### A driver's fight (Build 2)

- **On the tracker:** a vehicle and its hitched animals have no line of their own; they move on the driver's turn. An
  animal cut loose that is not Skittish, or is Trained (War), gets a line, as a riderless mount does.
- **A Run:** the driver's owed Challenging (+0) Drive test each Round. A failure: the team drops to a Walk and each
  animal makes its Endurance test in the open. -6 SL: Vehicle Mishap, drawn in the open and applied by code.
- **Out of Control:** from a mishap, a cut harness, a dead or helpless driver, or a Broken animal in the team (it bolts;
  the rest go with it: a reading). Code rolls the 1d10 Rounds, tells the DM alone, and each Round on the old driver's turn
  carries the vehicle straight on at its pace, everyone aboard with it. Each player aboard gets **Jump off** (the leap
  and fall rules, 2 yards) and, for whoever is at the reins or takes them, **Get it in hand**: a Challenging (+0) Drive
  test as their Action (the same as calming a bolting mount). Any other idea (cutting the team loose, climbing out on the
  shafts) is the player's words and the DM's test, then `> Do: in hand <vehicle>`. It ends when it is in hand, when its
  path meets something solid, or when the count runs out: Damaged at a walk, a Crash if faster.
- **Damaged, Broken, Crash** are states on the sheet that code keeps to (walk only; no moving; no moving). Broken: the
  driver's owed Athletics test, the vehicle's 1d10, 1 Wound each aboard. Crash: 2d10 each, rolled in the open one person
  at a time through the ordinary damage path, so Fortune and armour work as ever; everyone is set down on the nearest
  free squares. The word Prone comes only from a fall rule.
- **Jumping aboard:** the panel's Board beside a moving vehicle owes the Athletics test, 20 harder from standing.
- **A blow or shot at the parts:** a player who targets a vehicle picks "at the harness, the wheels, the seats, the cargo"
  or just the vehicle on the panel; the DM uses #129's words. #129 decides the hit. This build applies the Critical's
  effect it names: harness, Out of Control; wheels, stopped, and a two-wheeler tips out (fall of 1 yard each); seats
  or cargo, half the Damage to a random person or item; a chair or litter drops. A Critical while moving, or 0 Wounds: the
  driver's -20 Drive test, then the mishap.
- **Bows, crossbows and handguns** (answer 7): Damage to a land vehicle is 0, and the line says so; a called shot at the
  harness or wheels that rolls a Critical has its effect. A shot at the seats or the vehicle that misses by the cover rule
  is still only cover. Artillery (Ranged (Engineering) pieces, a Blast) and fire do their full Damage.
- **Fire:** an Ablaze vehicle burns at each Round's end by the Condition's own rule without subtracting TB (DotR's reason
  for boats: the wood is the fuel).
- **A frightened team:** an animal struck by fire is Broken, and one hurt past half its Wounds tries to flee, as its Bestial
  trait says (Core p. 338), unless it is Trained (Broken). In harness that is a Broken animal in the team: Out of Control.
- **Cover for people aboard** (Up in Arms): fight code adds the vehicle's penalty to a shot at someone sitting on it, and a
  miss by 0 to -2 SL lands on the vehicle. A blow in melee at someone aboard has no penalty; they reach and are reached
  from their seat's square.
- **The driver struck in melee** while moving may defend with Drive, offered beside Dodge and a parry (#129's `driverOf`).
- **Running someone down** (table rule 8): the driver's player targets a token in the vehicle's path, or the DM writes
  `> Attack: Coach on Goblin, ram`. It is the driver's Action, made during the Move; in a Run it is part of the Run. Drive
  against Dodge (a PC defends in their own window; no parry, since nobody parries a wagon). A hit does the collision sum
  as Damage, less TB and AP, no SL added, as Sea of Claws' collisions add none. Whoever dodges steps aside to the nearest
  free square: a PC picks theirs. The team stops at anything it cannot push past.
- **Into something big** (another vehicle, a wall, a creature of Large size or more): both take the other's rating plus
  the Move of the one that hit (Sea of Claws, a reading for land); a driver's opposed Drive tests may lessen or worsen it.
- **NPC drivers** use all of this through `> Move:`, `> Attack: ... ram` and the NPC rule.
- **Chases** stay with `pursuit.md`: the driver's Drive stands for everyone aboard, the vehicle's Move counts, and
  passengers may shoot. The guide part says so; no new engine.

### River boats (Build 3)

- **Small boats** (coracle, row boat, skiff) are tokens as above, on water squares only, no team. Squares from the sheet's
  Length, two yards a square, a third as wide (row boat 5x2). "Take the oars", "Take the tiller"; more rowers may take a
  place and help the best Row, which makes the tests (Assistance, Core). Speed from DotR's Move for a river (row boat 4,
  skiff 6), 2 x Move yards a Round and the current; no Run.
- **A barge or patrol boat** is its deck map: `open` with `boat: "<sheet>"` ties the scene to that sheet. A small marker
  token by the tiller stands for the boat itself: a blow, shot or ram at it lands on the sheet, and whoever is beside it may
  take the tiller. The bank, other boats and the water's edge are the map's. People walk the deck as on any map. A deck map
  for the DM's other boats uses the catalogue's `river-barge`; no deck is drawn in code while one is installed.
- **Buying and making** as in Build 1, from the Sea of Claws sheets with DotR's price, T, Wounds and Carries where the
  tables differ (the patrol boat above).
- **A journey by water:** `travel {stages | miles, by: "<boat>" | "barge", river: "down" | "up"}`. The passage on a
  hired barge is Core's fares and speed, no tests. On the party's own boat, each Stage: one **wind roll** (both dice on
  the first Stage; after that a d10 for a change, and a new direction) and one **Boat Handling test**, Challenging (+0)
  unless the DM names another, with the wind's -10 or -20 and Lore (Riverways)' +1 SL counted by code. The wind's
  percentage, tacking, the current's 30% and the load set the miles, and the answer says them in one line. Nobody with Sail:
  the day's Agility test sets the speed. A failed Stage test brings one of DotR's hazards or accidents (debris, rocks,
  shallows, the boom, the rigging): code offers the DM the list, the DM picks what fits the river, code runs it.
- **On a map:** a Boat Handling test only when something calls for it (rocks, a strong side wind, a boat in the way), by a
  `> Test for <PC>: Boat Handling, ...` line that finds the right skill, person, wind, load and Man. No Row or Sail
  advances: one each Round it moves in a fight (answer 4).
- **Damage to a boat:** #129 has the blow; this build adds what it hands the DM today: the location by the boat's own
  table, the Critical drawn from the system's boat tables and applied (Splinters, Holed, rigging or oars gone), a
  crew hit turned on a person on deck, fire by the Fire Intensity table. Arrows at the boat may hit someone aboard, not
  the hull.
- **Aground and holed:** states on the sheet. Aground: stuck, the 12 Damage, the pull as a Strength test at the book's
  penalty with helpers. Holed: a clock the table sees ("The boat is filling", its Toughness in minutes, or Rounds in a fight by
  Sea of Claws' running total), -10 a turn to handle it, the patch and bailing as tests.
- **Going under, or tipping over:** code sets everyone still aboard in the water beside it, tells each player, and the
  swimming and drowning rules (Core) begin; goods not carried go down or float as the DM says. Before that each player has
  had a turn to jump (answer 6). Overboard by the boom: the same, for one person.
- **Ramming** on a river: Sea of Claws' collision sum both ways. A chase by boat: `pursuit.md` with the Boat Handling
  test, until `sailing.md`'s chase is built.
- **Locks, tolls, Huffers, river wardens** are the DM's story with DotR's prices by `shop bill`, in the guide part.
- **The sea:** a boat from this build put on the sea is run by hand (`procedures/sea-voyage.md`) until `sailing.md`.

### The guide, the parts and the table rules

Each build adds at most one line to the DM's guide (cap 128,000 bytes; 119,926 on 2026-12-23) and puts its how-to in
parts of 3 KB at most, first line `When: ...`, listed in `dm-kit/guide/parts.json` with their event words:
`guide/vehicles/driving.md` (Build 1: buying, hitching, the reins, load, the road), `guide/vehicles/wrecks.md` (Build 2: a
Run, Out of Control, ramming, the parts, cover), `guide/vehicles/river-boats.md` and `guide/vehicles/on-the-water.md`
(Build 3: the boats and journeys; wind, hazards, holes, sinking). `vehicle-blows.md` and `vehicle-shots.md` stay where they are
and lose the lines a build makes untrue ("Only a skycraft's pilot is known to code").
`dm-kit/table-rules.md` gets answers 5, 6, 7 and 8 with Dustin's name and date, and the rules clerk's copy follows.
`dm-kit/players-guide.md` gets the buttons: Board, Get off, Take the reins, Let go, Hitch, Load, Take (Build 1); Get it in
hand, Jump off, the parts of a vehicle (Build 2); Take the oars, Take the tiller, Bail (Build 3).
`procedures/travel.md` gets `by:`, `pursuit.md` one line.

## Out of scope (do not build)

- Sailing on the sea and ships with a large crew: `sailing.md`.
- Trading cargo for profit, upgrades to coaches and boats, weapons mounted on a vehicle or boat, war wagons, chariots as
  weapons, the steam tank (answer 12). The Dwarfs' mining carriage, borer and steam barge: aboard and hit, not driven.
- A turning circle, reversing, or which way a passenger faces. Building or designing a vehicle or boat.
- Vehicles on indoor or underground maps. Vehicles stolen or impounded by code: the DM's story, `left` at a place.
- The melee blow at a vehicle (#129's). New rules of any kind beyond the table rules above.
- Any new module; Claude-made art while installed or free art fits; vehicles in the tutorial adventure.

## What it touches

Build 1:
- `dm-kit/voice/foundry-module/malus-narrator/`: new `aboard.js`, `aboard-engine.js`, `vehicle.js`, `vehicle-drive.js`;
  `sky.js` and `sky-engine.js` (what moves out), `mount.js` and `mount-engine.js` (the state `hitched`), `stack.js` and
  `stack-engine.js` (a team in front, who may share), `move-limit.js` (the vehicle's path is the driver's), `shop.js` and
  `shop-engine.js` (a vehicle's Pay, sale, fares), `food.js` (a hitched animal), `panel.js` (the buttons, the load),
  `hands.js` (the guard lets a carried passenger by), `do.js` (`hitch`, `unhitch`), `npc.js` (`> Move:` of a vehicle).
- `dm-kit/foundry/`: `scene-maker.js` (`cast` with `crew` and `team`, a vehicle on a new map), `placement.js`,
  `dm-helper.js` (`travel by`, `road`, `run`), `prop-library.json`, a fetch list for the free art.
- `dm-kit/CLAUDE.md` (one line), the parts, `table-rules.md`, `players-guide.md`, `procedures/travel.md`,
  `hand/do.json`, `panel/do_lines.py`, `panel/pages.py` and their tests, `sandbox/check.json`, `sandbox/tests.md`.
- Tests: `tools/test/aboard-engine.test.mjs`, `tools/test/vehicle-drive.test.mjs`; `dm-kit/build-test/vehicles/`.

Build 2: `vehicle.js` and `vehicle-drive.js` (runaways, states), `fight-vehicle.js` and `vehicle-engine.js` (the effects
after #129's decision), `fight-odds.js` (cover, a bow's 0 Damage), `fight-lines.js`, `fight-offers.js` and `fight-attack.js`
(ram, Drive as a defence), `fight-harm.js`, `combat.js` (no line for a hitched animal), `round-end.js`, `mount-fight.js` (the
bolting code it shares), `tests.js`, `psych.js` (a Broken animal in a team), `hands.js` (the second exception),
`practice.js` and `practice_checks.py`, `options-engine.js`, `panel.js`, `guide/vehicles/wrecks.md`.

Build 3: `boat.js` and a pure `boat-engine.js` (wind, hazards, holes, the river's speeds), `aboard.js`, `vehicle.js`,
`fight-vehicle.js` (a boat's Critical and location), `dm-helper.js` (`travel river`), `scene-maker.js` (`open ... boat`),
`map-catalogue.json` (a marker's place on each deck, water squares), `clock.js`, `shop.js`, the two boat parts.

Each shares `panel.js`, `scene-maker.js`, `shop.js`, `stack.js` and the guide with other builds: one at a time on them.

## How to check it worked

In the cloud, before each push: `node --test tools/test/*.test.mjs` with tests for the pure parts (places in a team by
heading and count, the whole length finding room, pace from the drag's length, load and overload in people and goods,
the team's share, seats kept through a turn, a fare's sum, the run test's growing penalty, every row of the mishap table
and its state, the collision sum with the brief's 13, the runaway's count, a two-wheeler against a four-wheeler; the wind
table's fifteen cells, its change, the miles of a Stage, the unskilled day, hazards, the holed count), the panel unit
tests, `node --check` on each changed script, JSON parses, the linter.

**Build 1's PC step,** in the sandbox on the PCs' copies, after a world backup, forced dice where a roll matters:

1. `test-skycraft.mjs` passes as it stood before `aboard.js`.
2. **Probe:** the nine EiS vehicle sheets by name; a made one in every window without the Sea of Claws dialog and with its own
   picture; the system's own overload penalty; which free wagon, coach and boat pictures the Forgotten Adventures
   fetch brings, and the squares that fit them.
3. `shop offer` a Light Wagon and two Draught Horses to a copy; Pay: the coin leaves, the sheets exist with the player as
   Owner. Hitch both: side by side in front, one square wide each; unhitch one: its own size back.
4. A copy takes the reins, another boards; drag the wagon east, then north: the team swings in front, the seats hold, a
   passenger's Move is unspent. A gap too narrow for the team: refused, with what is in the way named.
5. In a fight: a Walk leaves the driver's Action, a Trot too, a Run spends both. A copy without Drive owes a test.
6. Load 90 Enc of goods and four people on Carries 30: the penalty on Drive is the system's, counted once. Take one back.
7. A handcart: one copy at the handles walks it, a Trot is refused. A chair needs two; one lets go, it stops.
8. `cast` a Coach with a coachman and four horses; `> Move: Coach to ..., trot`. A copy takes the reins: the same line is
   refused.
9. `travel` by the wagon on a good road (no test), a bad one (one owed), `run: 3` with the second test failed: a Walk and two
   Endurance cards. By public coach, twenty miles inside: a 40 pence card.
10. An indoor map leaves it outside, the next outdoor map brings it back hitched. The Sandbox check is green. No campaign
    PC's sheet or purse changed.

**Build 2's PC step,** a sandbox fight on a road map: a copy driving a light wagon with two aboard, a bandit coach.
A Run with a forced -6 and each mishap row in turn; Out of Control for three Rounds, Jump off, then Get it in hand;
the same again into a wall for a Crash (2d10 cards one by one, everyone set down, no campaign PC touched); a forced Critical at
the harness, the wheels of a cart (everyone tipped out, 1 yard) and the seats; an arrow at the wagon does 0 and a Critical at
its wheel stops it; a shot at a passenger shows the cover; a ram on a goblin (13 less TB and AP) and on a copy, whose
player dodges and picks the square; the driver killed; a horse given Broken; a cannon and a fire at full Damage;
the fight rules, mounted fights and skycraft tests pass again.

**Build 3's PC step:** a row boat with two rowers on a river map, land squares refused; a barge deck map with its marker
hit in melee and by a bolt; the tiller taken; `travel` down and up the river with a forced calm, a tacked side wind
and a very strong one whose test fails; rocks that ground it and hole it; the clock to sinking stopped by a patch, then a boat
left to go down with two copies aboard (Jump first, then both in the water with their swimming tests); a fire; the
patrol boat's numbers; a hired barge's fares.

Watch list (a real table): the first journey in the party's own wagon; a player who drives a whole fight; the first runaway.

## Build 1 as built (2026-12-23; PC step PASSED 2026-12-24)

**The passing run, at 1099371c:** `test-vehicles.mjs` 94 PASS 0 FAIL (307 s), `test-skycraft.mjs` 77/0, the Sandbox check 208
green, no campaign PC's sheet changed. Not run again after the last fix, which touched `vehicle.js` alone: mounts 67/0 and
token stacking 56/0 at 98c8586a, the table rules 37/0 at d333667e.
**The pictures** (after the pass, 2026-12-24; Dustin's typed "yes" to the download, 05:31 UTC). The 87 free pieces are on the
PC. Seen there: their shafts point DOWN the picture and are part of it, so Build 1 as passed drew every vehicle back to
front, its body about half its squares. `PICTURES` in `vehicle-drive.js` now names a piece for each cart and wagon with
what its body fills, and `artFor` draws the body to the vehicle's squares, the shafts over the team in front.
`test-vehicles.mjs --look` measures all nine, four ways each, and takes pictures of them. A Heavy Wagon wears the flat 2x5
wagon, the one body of its shape. A Coach wears a covered wagon until the carriages (a body and a roof of its own each) are
in. The chair wears a leather armchair and the litters a bed, both in the kit's art already.
First look (at f2ea8efc): all right but the place, up to a square too far back. The Isometric Perspective module sets every
picture's anchor back to its middle on a flat map too, whenever a token is made, changed or drawn; `vehicle.js` `pinPicture`
comes after it in every window. A cast of an older sheet that still wears another kind's piece dresses it anew (`redress`).
**PASSED at 47fcd016** (second look, 2026-12-24): `--look` 40/0, the whole vehicles test 94/0, the Sandbox check 210 green. Seen in
the Claude login only, and with no bearers at the chair and the litters. 
**The Coach** (2026-12-25, Dustin's "Yes to all" 17:41 UTC): 21 free carriage pieces fetched, bodies and roofs apart. A token
wears one picture, so `dm-kit/foundry/coach-picture.mjs`, run once on the PC, lays the Taxi's black leather roof on its dark
body and saves `assets/malus-made/Coach_Wood_Dark_Roof_Black.webp`, drawn out to 2 by 3 squares. It has a pole, no shafts.
**PASSED at 863c068c** (2026-12-25): `--look` 41/0; seen on the map as a closed coach, its bench in front, facing its horses. The
Sandbox check: 212 green and its old red line (do-options) that comes when no Gamemaster window is logged in.

Where the code settled what the brief left open:

- **Run in harness** is twice the Walk for every animal: a horse's Stride does not count in a team.
- **A person aboard** is 6 Enc whatever their Size: no table by Size is in the owned books' text. The PC step prints what
  the system itself counts; its numbers go in then.
- **Size on the sheet:** the system works it out from the Length, which no owned book gives for a land vehicle, so the
  sheet may read Tiny. The odds to hit one already use the books' Large (#118, #129). No Length is made up.
- **The role item** is a name only ("Driver", "Bearer"); the PC step prints its fields.
- **Mending** tells the DM to `pass` the hour; code does not turn the clock for one PC's work.
- **The DM's own vehicle** may be cast indoors, as something standing in a barn. A player's never comes in.
- **`> Do: unhitch`** lets a player's animal out too (a harness cut in a fight); only `hitch` is refused for one.
- **Who carries a litter or pushes a handcart on the road** is never picked by code: those at its handles on the map, or
  `driver: "<names>"` once the players said so.
- **A PC's animal in the DM's cart** comes out of harness when that cart is gone or stays behind on the last map.
- **Several at once:** `qty` on a vehicle makes a pay card each (4 at most); one card for two horses makes two animals,
  the second named "... 2".
- **What the PC step's first run told (2026-12-24, at bfe97fec):** all nine sheets have the book's price, Carries and Wounds.
  A role item has a description, a GM description and a test. The system never sets a vehicle's squares from its Size. The
  free Forgotten Adventures set has carts (2x3) and wagons (3x6, 2x5) with loads and cloth covers, no coach; and for
  Build 3 rowboats, sailboats, oars and one raft, no barge or ferry.
- **A covered window sees tokens late.** The table's Gamemaster window, behind another one, draws no walk to its end:
  `td.x`, `td.width` and `token.center` stay one move behind `td._source`. Vehicle, mount and skycraft code reads the
  stored place, and `fight-table.js` `catchUp` sets late tokens down before an NPC's attack, because the system measures a
  shot's range between the drawn centers. `npc.js` `box` (reach, Engaged, #133) still reads the drawn place.
- **Advances set by code ask nobody** (second PC run, at d333667e): the system opens its Experience dialog when a
  character's advances change, in a window where nobody answers, unless the update says `skipExperienceChecks: true`. The
  test's Drive and the sandbox reset (`sandbox.js`, which puts such advances back) both say it now.
- **Held by a vehicle, nobody steps aside** (third PC run, at 58f570dd: a cast coach got no team and its coachman was put
  off). The Scene Maker makes a team and a crew on the vehicle's own ground: they go in harness at once, before the
  vehicle looks for room, and the rule for two tokens on one square (`placement.js` `held`, `stackPlan`) never moves
  anyone aboard, in harness or at the handles. A step aside planned before they got on is put back (`aboard.js`,
  `vehicle.js` `onUpdateToken`). The team's cast also sets the vehicle on the grid's lines.
- **The system's own Encumbrance penalty is a plain number** (28 for our -28 SL); a sheet put in the Build bin keeps its
  flags under `buildBin`, so a binned one is found by its id.
- **The system writes a sheet's size back to its tokens at every update of the sheet** (fourth PC run, at 53f9a86e: a
  player's horse, told on its sheet that it is hitched, was two squares wide again until the wagon next moved). In harness
  or at a handle a token keeps its squares: Foundry 14 makes a movement of a change of size too, and `vehicle.js`
  `onPreMove` refuses it. In `preUpdateToken` it is too late: the movement is made, with x and y filled in (fifth run, at
  98c8586a). A player's own two horses in harness are held by a vehicle before they are anyone's: nobody is told to step
  off.

## Build 2 as built (2026-12-24; its PC step passed 2026-12-25)

**Where.** `vehicle-wreck-engine.js` (the rules, pure) and `vehicle-wreck.js` (their hands on the map) are new. The fight
engine asks them through `MalusVehicle.wreck`: `fight-vehicle.js` (a part aimed at, arrows, cover, Drive as a defence, what a
Critical and 0 Wounds do), `fight-harm.js` `hurt` (a `> Damage:` line's own harm, applied and not told), `fight-attack.js`
(`ram`, the DM's words). `combat.js` gives a vehicle and its team no line. `vehicle-road.js` runs the Mishap table on a
journey with the same code. Guide part `wrecks.md`; the DM's lines `> Do: in hand <vehicle>` and `> Do: crash <vehicle>`.

**The PC step,** after the push to `main`, the deploy, the reload of every GM window and the restart of the bridge
(`do_lines.py`, `pages.py`): `node dm-kit/build-test/vehicles/test-wrecks.mjs` (14 steps, two player windows, about 10
minutes), then, as they stood before: `test-vehicles.mjs` beside it, `mounts/test-mounted-fights.mjs`,
`mounts/test-skycraft.mjs`, `fight-rules/test-fight-rules.mjs`, `fight-engine/test-table-rules.mjs` and the Sandbox check.
`test-wrecks.mjs` was rehearsed against a stand-in Foundry with the real vehicle code (63 checks); both vehicles tests share
`vehicle-lib.mjs`, and ask the table's window for its dice and the mishap's row by `MalusTests.ask("vehicles", ...)`.
Look first at these, which only Foundry can show: a Condition on a vehicle's sheet (Ablaze), a `called shot at the wheels`
by an NPC's bow (below), a player's own window driving at someone.

**What it showed (2026-12-25).** With the hidden Claude login as the table, at 38560bd5 `test-wrecks.mjs` 66 PASS, 0
FAIL (all 14 steps, 450 s) and `test-vehicles.mjs` 94, 0. Before the last change to the game code (9f3d0166, one hook of
`vehicle-wreck.js`): mounted fights 43, 0; skycraft 77, 0; fight rules 172, 0; table rules 38, 0. With
Dustin's own Gamemaster window as the table, that evening at d93eb7fb (Build 3 on it too): `test-wrecks.mjs` 66, 0 (483 s),
`test-vehicles.mjs` 95, 0, and the Sandbox check 216 of 216 lines green.

- **A real fault, fixed (9f3d0166):** a runaway bolted again a moment after its driver had it in hand. WFRP4e writes a
  Condition's last step as 0 before it takes it off, and `vehicle-wreck.js` took that update of the horse's Broken for a new
  fright. It now acts on a Condition only when there is more of it than before (`grew`).
- The rest were the test's own: a shot reads "shot at", not "attacked"; an untrained coachman rolls a Drive Test for the
  Turn's driving too, so his set dice need one more; someone aboard must get off before they are put elsewhere; Foundry does
  not always hand items back in the order they were asked for.

Where the code settled what the brief left open:

- **A runaway belongs to nobody:** no drag, no Get off, no `> Move:`; those aboard have Jump off, and Get it in hand once a
  Turn. On a PC driver's Turn it waits for them and goes on when their Turn ends. The one who takes free reins may try.
- **Its pace** is the pace it had: a horse that bolts takes it to a Run, from standing too. It goes over whoever is small
  (each a Dodge against it) and stops at what is solid, or short of a token it would end on. At the map's edge it stays,
  still Out of Control, and the DM says what is there.
- **With no fight on** nobody's Turn carries it: the DM counts its Rounds and ends it with `> Do: crash <vehicle>` (Damaged
  at a walk, a Crash if faster). A fight that ends with one running tells the DM so. The brief had no such line.
- **A Test rolled late** lands as it stood when it was called: the gait of that Turn, the Move of the vehicle as it came. A
  leap or a ram whose target has gone by since is nothing more.
- **A chair or a litter** has no harness and no wheels: its seat and poles are one part, and a Critical there drops it. A
  handcart has wheels and cargo. Neither can be Out of Control.
- **Cover** is for whoever sits on a coach or a wagon; not from beside them on the same vehicle, not while Surprised (Up in
  Arms gives it to someone who knows of the shot).
- **Running someone down** gives no Advantage, and one try a Turn. The target must stand straight ahead of the team.
- **A PC may leave the vehicle by a failed Test:** when it is Broken and the driver fails the Athletics Test to let go of the
  reins, code sets them down beside it, Prone and Entangled (Enemy in Shadows, "Broken"). By the book, like a thrown rider.
- **Getting down from one that moves in hand** (no runaway) is the DM's call, as in Build 1.
- **A spell's own extra Critical** on a vehicle at 0 Wounds already asks for no further Drive Test.
- **An NPC's weapon attack lost the DM's words** (`called shot at the wheels`, `not outnumbered`): the panel's wrapper of
  `setupWeapon` worked the odds out before the engine's own line could. The words now go along with the attack
  (`malusWords`). It was so before this build, for a trait's attack never. The PC step's step 7 proves it.

The review (Standards and Spec, two readers) is settled; not taken: a file of its own for running someone down, one record
in place of `{moving, called, part}`.

## Build 3 as built (2026-12-25; its PC step passed the same day)

**Where.** `boat-engine.js` (the rules and every line said, pure), `boat.js` (a boat on her map, the Boat Handling Test, the
buttons), `boat-wreck.js` (hits, Criticals, holes, fire, aground, sinking, the water) and `boat-river.js` (journeys) are new in the
narrator module. A small boat is a vehicle of `vehicle.js` with water in place of land; a barge or patrol boat is a second kind,
`deck`, whose token is a marker. `vehicle-own.js` buys, moors and mends her, `fight-vehicle.js` asks `MalusBoat` what a blow or
a shot does, and so does the sailing code (#132) for big ships: their Criticals, holes and fire are now code's too. The Scene
Maker keeps a map's water and `current` on the scene, `cast` puts a small boat on the nearest water and `open {boat}` moors a big
one at the tiller; the DM Helper's `travel` knows `river`, `miles` and `hazard`. Guide parts `river-boats.md` and `on-the-water.md`.

**The PC step,** after the push to `main`, the deploy, the reload of every GM window and the restart of the bridge
(`pages.py`): `node dm-kit/build-test/vehicles/test-boats.mjs` (12 steps, two player windows, about 10 minutes), then
`test-boats.mjs --look` (a person looks at its screenshots: does each bow point the way its line says?), then, as they stood
before: `test-vehicles.mjs` and `test-wrecks.mjs` beside it, `sailing/test-sailing.mjs`, `sailing/test-big-ship.mjs` and the
Sandbox check. `test-boats.mjs` was rehearsed against the stand-in Foundry with the real boat code (86 checks).

**The PC runs (2026-12-25).** 33cbad8: 20 passed, 11 failed. 9d72956: 81 and 5. a9dbf46: 87 of 87, carts 95, crashes 66, Sandbox check
215 of 216 lines (the red one, `do-options`, needs a Gamemaster window), but the look had 15 failures and the sea tests 5. bc35767:
river boats 87, the look 41, small boats at sea 58, big ships 65, and carts and wagons 95 with Dustin's Gamemaster window as the
table. What they found in the game's own code: every boat's badge turned on its side; the Patrol Boat's Wounds were raised twice;
the DM's boats of one kind shared their Wounds; a boat told to go to someone ashore "failed" beside them; a lost mast was refused
without saying why. The rest were the test's own slips.

Where the code settled what the brief left open:

- **Water is what the map's own marks call it** (river, lake, pond...). A map with none marked refuses nothing, and the DM is
  told so once. A boat takes a square whose middle is water; casting off or coming round, her ends may hang over the bank.
- **A row boat's Move is the driver's Move for the Round** (table rule), 2 x Move yards, the river's 30% on or off by the way of
  each stretch. DotR's percentages for river and wind are added together, not multiplied.
- **Who rows:** an NPC aboard has an oar by itself; a PC only by their own button, or on a journey when the DM names them in
  `driver: "<who has her in hand>, <who else rows>"` after their players said so. Too few hands at the oars: she does not
  go, and the line says how many she needs (a skiff with a torn sail needs two).
- **On a journey everyone who travels is aboard** unless `aboard` names some.
- **Nobody goes down unwarned:** the count that would sink her stops one short the first time, however much time the DM lets
  pass, and every player aboard is told to jump or go down with her. The next count sinks her. One that heels over in a very
  strong side wind and is not righted in her Toughness Bonus of turns goes the same way: told, then down at the next count.
- **Who is in her on a journey** is kept on her sheet from its first Stage or hazard, so the clock warns the right people when
  no token of theirs is aboard; boarding her on a map ends it.
- **Breath:** who jumps, or was warned, has their Toughness Bonus in Rounds before the first Wound (Core p. 181); who is swept
  off by the boom, or sinks unwarned, has none. Code counts it in a fight; outside one it is the DM's.
- **On a deck map** everyone on the deck is aboard; when she goes down they stay where they stand, in water.
- **A Critical that does not fit her** (a mast on a row boat, the ship's cannon) gives way to the next lower row, as Sea of
  Claws says. Its words are the item's own on her sheet; only what it breaks (rig, oars, steering, Splinters, a hole) is code's.
- **Fire** begins in the hull unless a part is named; the DM's `> Do: condition <boat>, Ablaze, off` puts it out.
- **A patch** is by `patching <boat>` (twenty minutes, whose water comes in first), a repair by `mending <boat>`: the steering,
  the rig or the oars first, a Test each, then 1d10 Wounds, 1d10 hours a Test; holes and Wounds only when the line ends `on the
  slipway` (or `in dry dock`), since code cannot see where she lies. Hauling off by an idea of their own: `pulling <boat> off`.
- **An owned boat follows** to a map with water and is moored at the last place on one without; her player's Bring has her again.
  A barge never follows (her marker stands where the DM opened her deck), nor does a boat that went down.
- **Pulling her off:** a PC helps only by their player's own **Help pull**; the DM's people beside her, no foes, by themselves.
- **A blow in melee** lands on the boat, never on someone aboard (Sea of Claws: whoever strikes picks the part, and one at the crew
  is an attack on that person); shots, hazards and collisions may find someone.
- **The wind** counts for a boat under sail alone: a rowed one gets no wind roll. The -10 is a calm's, the -20 a torn rig's.
- **No own Encumbrance is printed** for a boat, so pulling one off counts what is in her, and the shop's line says "Enc 0".
- **The DM's boats keep their own hurts each** (found on the PC): a boat nobody owns is unlinked, so two skiffs share no Wounds and
  one cast again is whole; a player's own boat is linked, and her sheet keeps what happened to her.
- **Told to go to someone ashore,** she comes as near as the water lets her and that counts as there. A straight course over a
  bend of land stops her at the bank, and the DM's line says so.
- **Her picture:** Sea of Claws gives its boats a round badge (a ship from the side), which shows no heading: it is never turned
  or stretched (`points: "none"`). A picture drawn from above, chosen by someone, turns with her.
- **The small boats drawn from above** (Dustin, 2026-12-26: "Yes, download the boat pictures."): the Coracle, the Row Boat and the
  Fishing Skiff wear Forgotten Adventures' free pieces, which turn with them (`PICTURES` in `vehicle-drive.js`). One cast while
  they all wore the badge gets hers the next time she is cast. A deck's marker keeps the badge, as does every small boat's sheet.
  PASSED in Foundry 2026-12-26 at 6fdfbfb (look 29, boats 87, sea map 52, no FAIL). Seen there and not mended: a skiff turned by
  force onto another boat's squares is stepped aside to a spot off the grid (`placement.js` `stepAside` takes a long token for a
  square of its longest side); in play the room is checked before a turn.
- **The Patrol Boat keeps her sheet's own Wounds, Carries and price:** its traits (Armoured 2, Sturdy 2) raise them to what both books
  print (120, 80, 655). Code writes only what is still short: Toughness 60, Move 9.
- **A boat whose sheet gives no Move** (a Critical's own effect, such as a mast lost) is not sailed on: the DM hears what lies on
  her sheet and that she can be rowed. A gale and a current still take her.

**The two reviews (2026-12-25)** found, and the code now has: a boat that heeled over sank everyone in the same breath, with no
word to jump; a hole on a journey warned and named nobody; an owned barge's marker left the tiller for the nearest water, and a
sunk boat came back afloat on the next map; mending went by the cart's rule; a PC beside a grounded boat was counted as
helping without a word from their player; no cover on a barge's deck; button names and a ferry's fare wrong in the guide.
Left as they are, on purpose: a sea ship's Criticals, holes and fire run through this build's code (the sailing build left them
to it, "Sailing" on `boat.js`), and `isBoat(v) ? Boat.x : V.x` stands in several places of `vehicle.js`.

## Readings told to Dustin, not asked

He said "Ok" (2026-12-23, 2:33 PM ET) to the two put to him in his thread: the panicked animal, and a ram dodged but not
parried with no SL added. The rest stand here for the build.

- The squares of each cart, wagon and coach, and Trot at 3 x Move yards a Round.
- A Broken animal in the team makes the whole vehicle Out of Control; getting it in hand is a Challenging (+0) Drive
  test, the same as calming a bolting mount.
- A ram adds no SL to its Damage and is not parried. Two vehicles meeting use the Sea of Claws sum both ways.
- A burning vehicle's TB does not lessen the fire.
- The Stage tests are Challenging (+0) unless the DM names another; a plain failure on the road costs time, on the river
  it brings a hazard from the book's list.
- The DM rules in words how long hitching takes in a fight, a turn too tight for the road, and what goods in the water do.
