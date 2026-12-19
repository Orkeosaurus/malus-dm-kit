# Brief: mounts and skycraft (own and ride a mount, mounted fights by the book, NPC riders, Dwarf gyrocopters)

Status: READY. Dustin answered "recc" to all eight round 1 questions (2026-12-15, 9:05 PM ET) and "recc" to all
nine round 2 questions (9:11 PM ET), so every answer under "Decisions" is his decision: do not re-ask.
Spec issue: #111.
Thread: "Design mount support" (design, 2026-12-15/16 ET; run on Opus 5.5 at high effort, not Fable, as the
thread was started).
Builds: three, each a cloud thread and then its PC step (workflow rules 1, 5, 8 and 9).
QUEUED (his round 2 answer 9): all three at the END of the build queue, in order. Nobody owns a mount yet and no
campaign has started.
Build 1: LIVE, PASSED 2026-12-17 (thread "Build mounts Build 1", Opus 5.5): main c5e53b0, 646ca7c, fd6eefc, b7b0ba9;
PC run 3 at b7b0ba9, test-mounts.mjs 67 PASS 0 FAIL, sandbox check 197/197. The carry with the table's GM window on
another map passed in run 1 (the Claude login alone); in runs 2 and 3 Dustin's own window was the table's and
`pullToScene` did not move it, so the test says "NOT TESTED" there and goes on.
Build 2: LIVE, PASSED 2026-12-19 (main 585503f to 47b02a8; mounts-b2-build in project memory).
Build 3: LIVE, PASSED 2026-12-19 (PC run 3 at d838c39: test-skycraft.mjs 45 PASS 0 FAIL, sandbox check 203/203,
campaign PCs unchanged; main 1d1b22c, 96027ce, d838c39; thread "Build mounts Build 3 (skycraft)", Opus 5.5): `sky-engine.js` and `sky.js` in
malus-narrator, guide part `guide/mounts/skycraft.md`, PC test `dm-kit/build-test/mounts/test-skycraft.mjs`. PC run 1
(1d1b22c): all but 3 checks passed, sandbox check 203/203; fixed for run 2: a PC at the controls of a craft the DM
cast is lent its Owner (their player could not drag it), the steam gun's line read from the table's log too (a fight
turn can take the digest), the crew probe falls back to any NPC sheet (none in the packs is named Dwarf). PC run 2
(96027ce): those passed; taking the lent controls back wrote "inherit" onto the balloon token's own sheet, which sends
Foundry's owner check round in a circle, so the level the player had by default is written back instead; the test's
`--cleanup` bins only a craft a copy bought. Readings: the Dwarfs book's Crew column is the operators needed, so only a gyrocopter has a seat
limit (its pilot); coal by `sky.js` on the game clock (not `lights.js`); the Flight odds by `fight.js` (not `ranges.js`).

## Goal

A player can buy a horse (or a pony, a mule, a warhorse) at the book's price, name it, climb on with one click and
ride it on any map, the horse and its rider moving as one. In a fight the book's mounted rules happen by code: the
mount's own attack, a rider thrown from the saddle, a mount that bolts, the four-legged hit table. Journeys go at
the mount's pace and a mount pushed too hard tires, by the book. The DM can put mounted NPCs on a map (goblin wolf
riders, orc boar boyz, road wardens, knights) and they move and fight as one. Dwarf skycraft (gyrocopters, war
balloons, airships) fly by the Dwarfs book. Generic: any mount or craft on a sheet in the owned books, any map.

## What the books say

Own words; the page or journal is the source. All of these are books Dustin owns.

| Fact | Where |
| --- | --- |
| A rider uses the mount's Move, and Ride instead of Athletics to run, jump or leap. One Ride advance lets you ride without tests; a test only for racing, dressage, bad ground or charging into combat | Core p. 129 (Ride), p. 163 |
| Mounted combat: +20 to a rider's melee attack on a target smaller than the mount; an attacker chooses rider or mount; -10 in melee to hit a rider whose mount is larger than you; a mount without Skittish is another combatant and attacks with its own Action; a charge may use the mount's Strength and Size for damage; -20 Dodge on horseback without Trick Riding | Core p. 163 |
| Roughrider: direct a mount's Action without a Ride test. Trick Riding: unmodified Dodge on horseback, and your Move at the start of the Round | Core pp. 145, 147 |
| Skittish, Stride, Trained (Broken, Mount, War, Magic ...), Flight: shots at a flier go one range step further, its own ranged attacks -20 while flying; if it cannot fly on, it falls | Core pp. 339-343 |
| Prices: Mule 5 GC, Pony 10, Riding Horse 15, Light Warhorse 70, Destrier 230, Draught Horse 4, Saddle and Harness 6 | Core p. 306 |
| Travel: Move is miles per hour; 6 hours a day without Endurance tests | Core p. 262 |
| Falling: the fall rule the kit already uses | Core p. 166 |
| **Expanded Mounted Combat** (optional in the book, ON at this table): a mount has a Move and an Action; the rider spends their Move to steer it and an Action to direct its Action (a test if untrained; Roughrider: neither); the -10 to hit a rider is waived on a like-sized mount or with a Long weapon; shooting only forward or to the weapon's side (Trick Riding: any way); Trained (War) mounts attack as the rider sees fit, +10 WS, ignore Skittish for loud noise; an untrained mount attacks as the GM sees fit and tends not to unless attacked; a mount without Trained (War) gets no Advantage; Trained (War) plus a rider with a Ride advance: one Advantage pool, halved instead of lost on a misfortune; a Broken mount flees, the rider may make a Challenging (+0) Ride test on their turn to calm it (1 Broken off, +1 per SL), the mount also tests Cool on its turn; Trained (Shock Cavalry): a charging rider may ride through smaller creatures, each makes a Challenging (+0) Dodge or takes 4 + the mount's SB | Up in Arms, "Expanded Mounted Combat Rules" |
| **My Province for a Horse!**: a fall from a mount is a 2-yard fall (1d10+6, TB only, no AP), +1 yard per size step for a Large or bigger mount; a dead, Unconscious or Prone rider falls; a mount Unconscious, Prone or dead throws its rider; a Surprised rider makes an Easy (+40) Ride test or falls, a Stunned one a Challenging (+0) Ride test; a rider of a Skittish mount that is Surprised makes Easy (+40) Ride to stay on; Entangled by an anchored item: Challenging (+0) Ride to grip and oppose at the mount's size; a Skittish mount Entangled: Challenging (+0) Ride or thrown; the mount may make an Average (+20) Perception test to notice its rider fell | Up in Arms |
| Animal Care: one advance covers a mount's basic needs; onerous conditions (a long campaign, poor grazing) may need an Average or Challenging Animal Care test a day; each day care is neglected the mount makes a Challenging (+0) Endurance test, Fatigued on the first failure, worse problems after (disease, shoes, parasites, running off) | Up in Arms, "Mounted Combat" |
| Hit location on a four-legged animal: the "Hit Location - Quadruped" table (the module registers the table key `quadruped`) | Up in Arms |
| Exotic mounts: a Demigryph is broken, not bought; 2 GC of meat a week; tack costs double | Up in Arms, "Exotic Mounts" |
| Sheets and prices for Pony, Donkey, Mule, Draught Horse, Heavy Draught Horse, Riding Horse, Light Warhorse, Heavy Warhorse (warhorse prices can double or triple in war); carrying capacity | Enemy in Shadows Companion, "Mounts and Vehicles" |
| Riding pace: per point of Move, 1 mph at a walk, 1.5 at a trot, 2 at a canter. Walk 12 hours, then an hour's rest restores it for TB hours; trot for TB hours; canter for half TB hours. Each hour pushed past that: Fatigued and a Challenging (+0) Endurance test; a failure adds Fatigued and a roll on the Riding Mishap table (Broken Tack, Cast Shoe, Lame, Broken Leg); Fatigued over TB: the animal collapses (Stunned, Prone) and a final Challenging Endurance test or it dies. Being Dragged on a fall from an Astounding Failure | Enemy in Shadows Companion, "Driving and Riding" |
| Which greenskins ride what: Orcs and Savage Orcs a War Boar; Black Orc chiefs a War Boar; Common Goblins and Hobgoblins a Giant Wolf; Forest Goblins a Giant Spider; Night Goblins Hopping or Giant Squigs; Ogre elites a Mournfang; with Ride (Any) +15 | Tribes and Tribulations, "Mounts" |
| **Skycraft** are vehicles: Gyrocopter (250 GC, crew 1, Move 20, T 40, W 10), Gyrobomber (350), War Balloon (800, crew 2), Airships small, medium, large (1000, 2000, 5000), all Exotic. Flown only with advances in Sail (Skycraft); take-off and landing always an Average (+20) Sail (Skycraft) test, a failure delays or damages the craft, its people or the landing place; a Critical on a flying craft drops it suddenly (improvised); a gyrocopter may burst to 5x Move on a Challenging (+0) test; coal for 8 hours, 4 with heavy use of the steam gun; in a fight it spends a Move to take off or land; the Flight trait applies; never willingly given or sold to an outsider; Sky Pilot is the Engineer's third level | Dwarfs, "Skycraft", "Gyrocopter and Variants", "Sail (Skycraft)", "Vehicle Rules" |
| Vehicles: damage like a character, TB and Wounds; a melee attack on a moving vehicle is opposed by the pilot's Drive, Row or Sail; temporary repair a Difficult (-10) Trade (Engineering) test for 1d10+SL Wounds | Dwarfs, "Vehicle Rules" |

Not in any owned book: how long it takes to get on or off a mount, and what stabling costs (Core says travel
prices leave fodder out). Dustin decided both (round 2, answers 2 and 6).

## What is already there (so nothing is built twice)

- **The WFRP4e system (10.1.2, read 2026-12-16):** the rider's actor holds the link,
  `system.status.mount {id, mounted, isToken, tokenData: {scene, token}}`. A mount dropped on the sheet links it
  (refused when smaller than the rider). The token HUD's horse button (two tokens selected) links them and puts the
  token flag `flags.wfrp4e.mount` on the rider's token. A mounted rider gets the mount's Move. On a roll the system
  already adds +20 for a mounted attacker on a smaller foe, -10 against a rider on a bigger mount (waived for reach
  Long or more), -20 to a mounted Dodge, and a charge's damage and size from the mount. A mount at 0 Wounds unlinks.
  The system moves the mount's token with its rider's **only** when the rider's token carries the flag, and only on
  `game.users.activeGM`'s window while it views that scene (the `updateToken` hook). That window may be the hidden
  Claude login on another scene, which is why token stacking's test (#106) saw no follow. Hit tables in the system:
  `hitloc`, `snake`, `spider`; Up in Arms adds `quadruped`. Vehicles have a passengers list drawn on their token.
- **Owned sheets:** every animal on the Core price list has a creature sheet in the Enemy in Shadows module (Pony,
  Donkey, Mule, Draught Horse, Heavy Draught Horse, Riding Horse, Light Warhorse, Heavy Warhorse); Up in Arms has
  Riding Horse, Destrier and Demigryph Mount; Tribes has the greenskin mounts; Dwarfs has the six skycraft as vehicle
  actors. The Core module also has the priced animals as container items (what they carry). Index:
  `tools/adventure/compendium-index.json`.
- **Token stacking (#106):** a rider and its mount may share squares (`placement.js mayShare`, `stack.js mountOf`),
  people on a vehicle too; a rider is drawn above its mount.
- **Food and water (#80):** each PC's linked mount is counted and fed from its rider's sheet unless grazing
  (`food.js`); other animals by `food {op: "animal"}`; an animal's tests are rolled in the open.
- **Travel:** `procedures/travel.md` and the DM Helper's `travel` (`mounted: true` halves Stages when everyone rides
  at Move 6+; Riding Mishaps drawn by `table`). `procedures/pursuit.md` uses Ride.
- **Falls:** `> Damage: <token>, fall of N yards` (leap and fall, live). **Tests by code (#90):** owed tests in a
  player's window with the gold button; NPC tests by `roll`. **Psychology (#91):** Fear and Terror by code.
  **Advantage tokens (#86):** chips on tokens. **Engaged (#85):** by code from squares. **Shopping (#95):** `shop`
  find, stock, offer, bill, sale; Pay only in the buyer's own window. **Rule Zero slips (#110):** the GM-window
  guard on PC token moves.

## Decisions

### Dustin's answers, round 1 (asked 2026-12-15 ~8:00 PM ET; "recc" to all eight, 9:05 PM ET)

1. **Up in Arms' Expanded Mounted Combat is ON** (with My Province for a Horse!, the quadruped table, Animal Care).
2. **Getting a mount:** the shop sells them at the book's prices. Paying makes the animal from its book sheet,
   gives it to the buyer's player and links it to the PC's sheet.
3. **A PC's mount is its player's:** they mount, dismount and move it. A war-trained mount attacks as its rider
   chooses; an untrained one acts as the GM sees fit, as the book says.
4. **A Broken mount bolts by code with its rider aboard:** the one exception to "code never moves a PC". The player
   still chooses to calm it (Challenging Ride test) or jump off.
5. **NPC riders:** the DM can put mounted NPCs on any map, rider and mount moving as one, the mount's turn run by
   the DM.
6. **Skycraft by the Dwarfs book:** anyone can meet them; only a character with Sail (Skycraft) advances flies one;
   only a Dwarf can buy one (Exotic; "never sold to an outsider"). Built after the horses.
7. **Carts, wagons, coaches and boats are out of scope,** except that people aboard a vehicle move with it, which
   skycraft need. Filed as a later idea.
8. **Looking after a mount by code at dawn,** with the food count: Animal Care where the book calls for it, a
   neglected mount's Endurance test rolled in the open.

### Dustin's answers, round 2 (2026-12-15; "recc" to all nine, 9:11 PM ET)

1. **The mount's turn:** no tracker line of its own; it acts on its rider's turn. A war-trained mount's attack is
   its own Action, rolled by its player. Steering costs the rider's Move; spurring it to Run or directing an
   untrained mount costs the rider's Action and a Ride test, unless Roughrider.
2. **Getting on and off:** a Mount/Dismount button in the player's panel for the animal beside them (the system's
   horse button still works). **Table rule (Dustin, 2026-12-15): getting on or off a mount uses your Move.**
3. **Forced tests:** the mount's own tests (Fear, rallying from Broken, Endurance when neglected or pushed) are
   rolled by code in the open, like a hireling's. The rider's tests (staying in the saddle, calming a bolting
   mount) are owed tests in the player's window with the gold button.
4. **An unridden mount** is on a map only when ridden or led beside its PC. Indoors or underground it waits
   outside (stabled, tied up, or with a hireling); its sheet says where; the food count still feeds it.
5. **Mounted journeys:** code sees who rides and sets the pace by the Enemy in Shadows riding rules (the slowest
   mount sets it; walk, trot or canter; a mount pushed past its day gets Fatigued, the Endurance test and the
   Riding Mishap table by code).
6. **Stabling:** no owned book prices it. The DM may name an inn's price as made-up story, logged so it stays the
   same, and bills it with the pay card (`shop bill`). Fodder stays with the food count.
7. **Shooting from the saddle:** the DM rules Up in Arms' shooting arcs in words; nothing tracks facing.
8. **Skycraft on the map:** a flying craft shows its height on the token and never counts as standing on anyone's
   square. Shots at it go one range band further, its own shots take -20 while flying (Flight). Take-off and
   landing tests by code; coal burns on the clock like a lantern (8 hours, 4 if the gun is used); a Critical tells
   the DM to work out the drop, as the book says.
9. **Three builds at the end of the queue:** Build 1 owning a mount; Build 2 mounted fights and NPC riders;
   Build 3 skycraft.

### Settled by earlier answers (told, not asked)

- The DM never speaks, acts, thinks or chooses for a PC (Rule Zero): a `> Do: mount` or `dismount` naming a PC is
  refused; the DM never moves a PC's mount, except the bolting mount of round 1 answer 4.
- Coin leaves a sheet only by its player's Pay (#95).
- Stats and prices only from owned books; code never invents. What the DM makes up (an inn's stabling price) is
  logged (`dm-making-it-up`).
- Tokens: Foundry's own art from the book sheet first (art rule). No NPC on a map the DM has not established.
- Battle maps keep the 2-yard square grid; travel and town maps stay gridless.
- Builds bin, never delete (a sold or dead mount's sheet is binned, not deleted).

## How it works

### The pair on the map (Build 1)

- **One rule for where a rider is:** while mounted, a rider stands on every square of its mount. Reach, Engaged,
  stacking, ranges and the walk path all measure from the mount's squares. The tokens sit as the system puts them:
  the rider's token at the mount's top-left corner (a quarter square in when both are one size), drawn on top.
- **Our code carries the pair, not the system's hook.** The table GM's window (the stacking watcher in `stack.js`)
  moves the mount's token whenever the rider's token moves (a drag, arrow keys, a walk, an update), and the rider's
  when the mount's token is moved, on any scene. The link is read from the actor (`system.status.mount`), so it
  works with or without the token flag. Our code sets the flag too, so the system's own hook agrees; where both
  fire, the second update finds the token already in place and does nothing.
- **Walks:** a Scene Maker walk of a mounted NPC (`move`, `> Move:`) paths with the mount's size, so a horse does not
  squeeze through a one-square door.
- **New maps:** wherever code puts a PC's token on a map (Scene Maker `open`, `town`, travel arrivals, the sandbox),
  a ridden mount's token goes under it and a led one on the nearest free square beside it. A mount is never put on
  an indoor or underground map (a Scene Maker map that is a building inside, a dungeon or a cave): it waits outside
  and its state says where (below).

### Owning a mount (Build 1)

- **Buying:** `shop find` lists the animals with their book price. `shop offer` posts the system's own item card
  (the Core container item, which carries the animal's packs). When Pay lands for an animal, code makes the
  creature from its owned sheet (by name: the Enemy in Shadows sheet; "Destrier" from Up in Arms; a name with no
  owned sheet is refused and the digest says so), gives the buyer's player Owner on it, makes its token linked,
  names it "<PC>'s Riding Horse" until the player renames it on the sheet, sets the four-legged hit table
  (`quadruped`) on a four-legged animal, and links it to the PC's sheet (not mounted). The container item stays on
  the PC's sheet as the animal's packs and is flagged to the animal. The digest says so.
- **Saddle and Harness** is sold like any item. No owned book gives a rule for riding without one; the DM rules it.
- **Selling:** `shop sale` of the animal's container item also bins the animal's sheet after the player presses
  Sell. A dead mount: its sheet is marked dead, the link is cleared, the packs stay on the PC's sheet.
- **A second animal** (a pack mule) is owned the same way and fed by the food count; only one animal is the PC's
  linked mount at a time. The panel's Mount button switches which one.
- **State of each owned animal**, kept on its sheet (a flag) and shown on the player's panel: `ridden`, `led`
  (walks beside its PC, comes along to new maps) or `left` at a named place ("stabled at the Red Moon", "tied
  outside the mill", "with Hans"). The player sets led or left with panel buttons; code sets `left` with the last
  place's name when its PC goes onto an indoor or underground map, and tells the player in one line.
- **Who cares for it:** the player says on the panel (default: its owner; else a named hireling or "the stable").
  The food count's dawn pass does the book's care: an owner or carer with an Animal Care advance covers basic
  needs. When the DM has marked the going onerous (`food {op: "care", hard: "average" | "challenging"}`, a long
  campaign or no good grazing), the carer owes one Animal Care test that day (a PC: an owed test in their window;
  a hireling: rolled in the open). No carer with Animal Care, a failed test, or a day `left` with nobody caring:
  the animal's Challenging (+0) Endurance test in the open, Fatigued on the first failure; after that the digest
  tells the DM that worse is developing and names the book's list (disease, a cast shoe, parasites, running off)
  for the DM to pick in the story. A stabled animal is cared for by the stable.
- **Stabling:** the DM may name an inn's price as made-up story and bills it (`shop bill`); the price is logged
  with the inn so it stays the same.

### Getting on and off (Build 1)

- **The player's panel** shows "Mount <name>" when their PC's token is beside (touching) one of their own
  animals, and "Dismount" while riding. One click links them, sets `mounted`, puts the rider on the mount and
  sets the state to `ridden`; Dismount sets the rider down on the nearest free square beside the mount (the
  player's own act on their own token) and the state to `led`. In a fight the answer says "That was your Move"
  (the table rule), and the DM's digest gets one line. The system's horse button and the sheet's mount box still
  work; code sees the link either way.
- **NPCs:** `> Do: mount <NPC token> on <mount token>` and `> Do: dismount <NPC token>`. A PC named in either is
  refused with the Rule Zero line.

### Journeys (Build 1)

- The DM Helper's `travel` reads who rides: each PC in the game, mounted or with a led mount. When everyone rides
  at Move 6 or more it halves the Stages itself (the DM no longer passes `mounted: true`); the slowest mount (or
  walker) sets the pace, and the answer names it.
- `travel {..., pace: "walk" | "trot" | "canter", hours: N}` applies the Enemy in Shadows limits to each animal
  (walk 12 hours, then rested by an hour's pause for TB hours; trot TB hours; canter half TB hours). For each hour
  past them: Fatigued and a Challenging (+0) Endurance test in the open; a failure adds Fatigued and draws the
  Riding Mishap table; Fatigued over TB: Stunned, Prone and the final test. A mishap that asks the rider for a
  Ride test (Broken Tack, Cast Shoe) opens it as an owed test; a fall is the fall line. Lame and Broken Leg are
  put on the animal by the book.

### Mounted fights (Build 2)

Built and live: PASSED its PC step 2026-12-19 (the mounted fights test 43 of 43 at 1be8b65, the Sandbox check 203 of 203
at 47b02a8; main 585503f to 47b02a8). NPC riders below came with it.

- **No tracker line for a ridden mount.** `combat.js` does not add a ridden mount; a mount added by hand is
  skipped with a digest line. A led or riderless mount that is Trained (War) or not Skittish is a combatant of its
  own, as any creature.
- **The mount's attack on its rider's turn:** for a PC's war-trained mount (Trained (War), or no Skittish), the
  player's panel shows "<horse>: attack" during their turn; it rolls the mount's own weapon at their target as the
  mount's Action (routine blows tell it like any other). An untrained mount does not attack unless attacked first;
  then the DM rolls it with `> Attack: <mount token> on <target>` (the GM sees fit). An NPC's mount: the DM's
  `> Attack:` line on the rider's turn. The guide part says steering is the rider's Move, spurring to Run or
  directing an untrained mount is the rider's Action and a Ride test unless Roughrider.
- **Thrown riders by code** (My Province for a Horse!): a rider who becomes Prone, Unconscious or dead falls; a
  mount that becomes Prone, Unconscious or dead throws its rider; a rider who becomes Surprised owes an Easy (+40)
  Ride test, Stunned a Challenging (+0) one; a Skittish mount Surprised: the rider owes Easy (+40) Ride; a Skittish
  mount Entangled: Challenging (+0) Ride. A PC's tests are owed in their window (the gold button); an NPC's are
  rolled by the existing NPC rule. A failure or a forced fall: the link's `mounted` is cleared, the fall line runs
  for 2 yards plus 1 per size step above Average (a Large horse: 3 yards; 1d10 + 3 per yard, TB only), the rider
  gets Prone, and the **mount** steps aside to the nearest free square: the rider's token is not moved. An
  Astounding Failure starts the Enemy in Shadows Being Dragged test. The mount's Average (+20) Perception to notice
  is rolled in the open, and what it does next is the DM's.
- **The bolting mount** (round 1 answer 4): a ridden mount that gains Broken flees on its rider's turn. At the
  start of that turn the player's panel offers "Calm <horse> (Ride)" (the Challenging (+0) Ride test: one Broken
  off, one more per SL) and "Jump off" (the 2-yard-plus-size fall, Prone, the rider stays and the mount runs on). If
  it is still Broken after the player's choice, code runs the mount its Run away from the nearest foes by the
  walk, **carrying its rider**, and the digest says so. The mount's own Cool test to rally comes by code in the open
  on that turn, as for any Broken creature. The GM-window guard on PC token moves (#110) lets this one move by.
- **Mounts and Psychology:** a mount meeting Fear or Terror tests by code in the open (#91's friendly-NPC route).
- **One Advantage pool** (Up in Arms, ON): a Trained (War) mount and a rider with at least one advance in the fitting
  Ride share one pool while mounted; both tokens' chips show it (#86). A misfortune to either that would lose
  Advantage halves the pool (rounded down) instead. A mount without Trained (War) has no Advantage.
- **Shock Cavalry:** a charging rider on a Trained (Shock Cavalry) mount may go through smaller creatures; each one
  passed through tests Challenging (+0) Dodge (a PC owed, an NPC by the NPC rule) or takes 4 + the mount's SB.
- **The four-legged hit table:** set on every four-legged mount the kit makes or casts; the probe confirms the
  system uses `quadruped` for that actor's hits.
- **Not tracked:** which way a token faces. Up in Arms' shooting arcs are the DM's ruling in words.

### NPC riders (Build 2)

- Scene Maker `cast` takes `on: "<mount>"`: `cast {who: "Goblin", on: "Giant Wolf", n: 4, at: "the ridge"}` puts each
  rider and its own mount from the owned sheets, linked (an unlinked NPC token links by `isToken` and `tokenData`,
  as the system does), the mount's hit table set. The guide part lists the Tribes riders and their +15 Ride.
- `> Move:` naming a mounted NPC walks the pair; Engaged and reach use the mount's squares; the DM runs the mount's
  attack with `> Attack:` on the rider's turn.

### Skycraft (Build 3)

- **Sheets:** the six Dwarfs vehicle actors (Gyrocopter, Gyrobomber, War Balloon, Airship small, medium, large).
  The DM casts one with its crew: `cast {who: "Gyrocopter", crew: "<Dwarf token or sheet>"}`.
- **Buying:** a skycraft is Exotic (Core p. 290: not in stock; the DM decides where it can be had in the story).
  `shop` offers one only to a Dwarf PC, refusing anyone else with the book's words; the bill card (`shop bill`) for
  the price; paid, the vehicle sheet is made, given to the player, the PC set as its pilot.
- **Who flies:** only a character with advances in Sail (Skycraft). The panel's "Take off" and "Land" show only
  for such a pilot of their own craft; others are refused with the book's rule.
- **Take-off and landing:** an Average (+20) Sail (Skycraft) test every time (a PC owed in their window; an NPC by
  the NPC rule). A failure: the digest gives the DM the book's three outcomes (a delay, damage to the craft, its
  people, or the landing place) to pick in the story. In a fight, taking off or landing uses the craft's Move.
- **In the air on the map:** the token's elevation shows its height (the pilot sets it, or the DM's `> Move:` line
  with `, fly, N yards up`). A flying token never counts as standing on anyone's square (stacking, Engaged and
  reach ignore it against ground tokens); two craft in the air on one square are refused as usual. Shots at it
  go one range step further, its own ranged attacks take -20 (Flight); our attack code adds both. A burst to 5x
  Move: the pilot's Challenging (+0) test; a failure: the DM picks reduced speed or lost height (book).
- **Coal:** primed at take-off, it burns on the game clock like a lantern (`lights.js`): 8 hours, or 4 once the
  steam gun has been fired more than once in the flight. The pilot is told at one hour left and when it is out;
  out of coal, the craft must come down (the DM tells how).
- **A Critical on a flying craft:** the digest tells the DM it drops suddenly and that the book leaves how far to
  them. Damage, TB and Wounds are the system's vehicle sheet. A temporary repair: Difficult (-10) Trade
  (Engineering) for 1d10+SL Wounds, as a test line.
- **People aboard** (round 1 answer 7): the vehicle's passengers ride on its token and move with it; a gyrocopter
  carries only its pilot; a War Balloon two crew; airships by their sheet. Getting aboard or off a landed craft is
  the player's own click, as Mount/Dismount.
- **Flying mounts** (a Pegasus, a Griffon) use the same flight piece: the rider flies with the mount.

### The guide, the parts and the table rules

Each build adds at most one line to the DM's guide (`dm-kit/CLAUDE.md`, cap 136,000 bytes; 128,676 on
2026-12-16) and puts its how-to in a part listed in `dm-kit/guide/parts.json`: `guide/mounts/riding.md` (Build 1:
buying, the states, care, journeys, the do lines), `guide/mounts/fights.md` (Build 2: the turn, thrown riders,
bolting, the pool, Shock Cavalry, NPC riders and the Tribes list), `guide/mounts/skycraft.md` (Build 3). Each part
is 3 KB at most, first line `When: ...`, brought by an event or a tool answer as the guide-room rules say.
`dm-kit/table-rules.md` gets (Build 1): Up in Arms Expanded Mounted Combat ON (Dustin, 2026-12-15); the table rule
that getting on or off uses your Move; stabling priced by the DM in the story; shooting arcs ruled in words.
`dm-kit/players-guide.md` gets the Mount, Dismount, Lead and Leave buttons (Build 1), the mount's attack button,
Calm and Jump off (Build 2), Take off and Land (Build 3).

## Out of scope (do not build)

- Carts, wagons, coaches, litters and boats as driven vehicles (Drive tests, vehicle mishaps, teams of animals):
  a later idea (round 1 answer 7). People aboard any vehicle still move with it (Build 3).
- Tracking which way a token faces; shooting arcs by code.
- The Animal Training Endeavour by code (the DM runs it between adventures), breaking a Demigryph, breeding,
  horse copers' tricks.
- Riding without a saddle by code.
- Mounts on indoor or underground maps.
- Any new module; Claude-made art.
- Mounts in the tutorial adventure's story (its story is kept from Dustin).
- Flying craft for a character without Sail (Skycraft) advances.

## What it touches

Build 1:
- `dm-kit/voice/foundry-module/malus-narrator/`: `stack.js` and `stack-engine.js` (carry the pair; the mount's
  squares), a new `mount.js` and pure `mount-engine.js` (the states, the panel's buttons, the made sheet, care,
  pace limits), `shop.js` (an animal's Pay), `food.js` and `food-engine.js` (care at dawn, the carer, `care`),
  `panel.js` (the buttons), `do.js` (`mount`, `dismount`), `party.js` (where a mount goes on a new map).
- `dm-kit/foundry/placement.js` (a rider stands on its mount's squares), `scene-maker.js` (walks with the mount's
  size; a ridden or led mount comes along; indoor maps leave it), `dm-helper.js` (`travel` reads riders, `pace`).
- `dm-kit/CLAUDE.md` (one line), `guide/mounts/riding.md`, `guide/parts.json`, `table-rules.md`,
  `players-guide.md`, `procedures/travel.md`, `hand/do.json`, `panel/do_lines.py` and its tests.
- `dm-kit/sandbox/check.json`, `tests.md`; `tools/test/mount-engine.test.mjs`; `dm-kit/build-test/mounts/`.

Build 2: `combat.js`, `fight.js`, `blows-engine.js` (a mount's blow), `engaged.js`, `advantage.js` and
`advantage-engine.js` (the pool), `psych.js`, `tests.js` (owed Ride tests), the fall line's code, `hands.js` or
the #110 guard (the bolting exception), `practice.js` and `practice_checks.py` (a mount's attack is not a slip),
`scene-maker.js` (`cast ... on`), `mount.js`, `guide/mounts/fights.md`.

Build 3: `mount.js` (take off, land, passengers), `lights.js` and `lights-engine.js` (coal), `placement.js` and
`stack-engine.js` (a flier never stacks), `ranges.js` or the attack code (the Flight range step and -20),
`shop.js` (a Dwarf's skycraft), `scene-maker.js` (`cast ... crew`, `fly`), `guide/mounts/skycraft.md`.

Each shares the guide, `panel.js`, `scene-maker.js` and `stack.js` with other builds: one at a time on them.

## How to check it worked

In the cloud, before each push: `node --test tools/test/*.test.mjs` with tests for the engine's pure parts (the
mount's squares and the rider standing on them, the pair's carry offsets, the states and their changes, the
care day's outcomes, the pace limits per TB and the hour count, the fall height by size, the pool's halving, the
take-off rules and the coal hours), the panel unit tests, `node --check` on each changed script, JSON parses.

**Build 1's PC step**, in the sandbox on the PCs' copies, after a world backup, forced dice where a roll matters:

1. **Probe:** the system's mount link and token flag after the panel's Mount and after the HUD's horse button;
   which window is `activeGM`; the Enemy in Shadows and Up in Arms horse sheets by name; the Core container item's
   name and fields; whether the Up in Arms `quadruped` key is set with the module on.
2. `shop offer` a Riding Horse to a copy; Pay: the coin leaves, the container item is on the sheet, the horse's
   sheet exists with the player as Owner, linked, named, the hit table `quadruped`; the digest says so.
3. Mount by the panel button beside the horse: both linked, the rider on top; drag the rider four squares, then
   the horse two: the other follows each time, with Dustin's Gamemaster window on another scene. Arrow keys too.
4. A Scene Maker walk of a mounted NPC through a one-square door: refused or routed round, by the horse's size.
5. Dismount: the rider on a free square beside, the state `led`; open a new outdoor map: the horse beside its PC;
   open an indoor map: no horse, the state `left` with the last place, the player's line.
6. Care: a carer with Animal Care, no test on an easy day; `care` hard, an owed Animal Care test in the copy's
   window; nobody with Animal Care: the horse's Endurance in the open, Fatigued on a failure.
7. `travel` with every copy riding at Move 7: the Stages halved without `mounted`; `pace: "canter", hours: 3`: a
   TB 3 horse pushed past 1.5 hours gets Fatigued and its test; a forced failure draws the Riding Mishap table.
8. `> Do: mount <copy> on <horse>` is refused (Rule Zero); the NPC form works.
9. `sale` of the horse's item: the sheet binned after Sell. The "Sandbox check" macro is green. No campaign PC's
   sheet or purse changed.

**Build 2's PC step:** a sandbox fight with a copy on a Light Warhorse and a goblin on a Giant Wolf (`cast ... on`):
the horse has no tracker line and its attack comes on the rider's turn; +20 and -10 show on the cards; the rider
made Stunned owes a Challenging Ride test, a forced failure: 3-yard fall, Prone, the horse steps aside, the rider's
token unmoved; the goblin's wolf killed throws the goblin; the horse given Broken: Calm and Jump off offered, then
the bolt carries the rider, the #110 guard lets it by; the pool shows on both chips and halves on a wound; a hit on
the horse rolls the quadruped table; a Shock Cavalry charge through a goblin gives it the Dodge test.

**Build 3's PC step:** cast a Gyrocopter with an NPC pilot; a copy with Sail (Skycraft) advances (a test copy)
takes off: the owed Average test, the elevation set, the token over a ground token is not stacked; a shot at it
shows the range step; its own shot -20; the coal count at 8 hours, at 4 after two shots of the gun; a forced
Critical tells the DM; a copy without Sail (Skycraft) gets no Take off button; a non-Dwarf copy is refused the
shop offer; a War Balloon with two copies aboard moves them along.

Watch list (a real table): a player buying, naming and riding their own horse; a first real mounted fight; a
journey on horseback over several days.

## Readings told to Dustin, not asked

- The rider stands on all of the mount's squares for reach, Engaged, stacking and range.
- Our code carries the pair from the table GM's window, because the system's own carry works only on one GM window
  viewing that scene.
- Each animal comes from its owned sheet: Enemy in Shadows for those on the price list, Up in Arms for the Destrier.
- A fall from a Large mount is 3 yards (2, plus 1 for one size step above Average).
- The shared Advantage pool halves rounding down.
- A rider thrown stays where they fell; the mount steps aside, so code still never moves a PC except a bolting mount
  carrying its rider.
- Who cares for a mount is the player's to say; its owner by default.
- A PC at the controls of a craft that is not theirs (the DM's War Balloon): code makes their player its Owner while
  they have the controls, so they can drag it, and gives back what they had when they let go (Build 3 PC run 1).
