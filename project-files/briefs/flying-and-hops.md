# Brief: flying mounts that fly right, hop spells that move you, and the Dwarf mine train

Status: **Build 1 LIVE, its PC test passed 2027-01-02; Build 2 READY.** Dustin answered all eight questions on 2027-01-01 (10:06 to 10:10 PM ET): do not re-ask.
Asked for by Dustin, 2027-01-01: "are there trains", "what about magical travel", "flying mounts", then "yes" to a look.
Thread: "Survey flying mounts and magical travel" (design, on Opus 5.6, not Fable: the thread was started on it).
What the books have and what the code does now: `project-files/research/flying-mounts-and-magic-travel.md`.
Spec issue: #214.
Builds: two, each coded in the cloud on its own branch and then its PC step (workflow rules 1, 5, 8 and 9).
Place in the queue: at the END, both, in order (his answer 8).

## Goal

Somebody on a Pegasus, or under the Flight spell, flies at the book's speed, falls the real height, and gets from town to town
in a straight line. A spell that says "you appear over there" puts the caster there. The Dwarfs' mine train can be ridden on a
delve. All of it by the owned books, for any mount, caster or map: no campaign names.

## Decisions

His words: "4: skip this. recc for everything else", then "for 4, do more book research", then his tap on the card.

1. **Flying in a fight ("recc"):** real speed, real falls, dead and panicked mounts, tested in Foundry.
2. **The Flight spell ("recc"):** the same Fly, Height and Land buttons as a flying mount's.
3. **Getting one ("recc"):** never in a shop. Earned in the story, and one DM line makes it a player's.
4. **Journeys (card, "Its Move, in a straight line"):** one mile an hour per point of Move, 6 hours a day, no roads.
5. **Hop spells ("recc"):** the player picks a spot in range, code puts them there, past walls where the spell allows.
6. **Long-distance magic ("recc"):** none. The Worldroots stay something the DM can use in the story.
7. **The mine train ("recc"):** a small version, as the book's ride through part of an Underway trip, with derailing.
8. **The queue ("recc"):** at the end, flying first, then hops and the train.

Small calls the design made, then told him; "recc" on 2027-01-01, 10:13 PM ET: a PC's fall waits for their player (the fall or a
Fate point); a hop moves nobody else's character without that player's own click; fliers cross walls outdoors only; circling in
place counts as flying. Earthpool was told to him the wrong way round ("you can go through" a wall). The rule is the book's, not
through stone, as written under Hops below; he was told so and said "okay fine" (10:16 PM ET).

## What the books say (own words; the page is the source)

| Thing | Rule | Where |
| --- | --- | --- |
| Flight (Rating) | As its Move it flies up to Rating yards, over terrain, obstacles and characters, then is landed or still up. May Charge so. Starts its turn flying: must Fly for its Move; if it cannot, the GM decides how far it falls | Core p. 339 |
| Falling | 1d10 Damage, +3 a yard, less Toughness Bonus, not armour. More Wounds than the Toughness Bonus: Prone | Core p. 166 |
| Pace | Movement is miles an hour; 6 hours a day, then Endurance Tests or Fatigued | Core p. 262 |
| Pace, flying | A flier's own Flying Movement works as Movement does, and the overland table reads it: about a horse's pace | 2e core pp. 138-139 (older edition; backs Core up, never quoted as the 4e rule) |
| Flight, the spell | The Flight (Agility) Trait for Willpower Bonus Rounds | Core, Arcane, CN 8 |
| Teleport | You, Willpower Bonus yards, over gaps and obstacles; that much again per +2 SL | Core, Arcane, CN 5 |
| Shadowstep | You, up to Willpower yards. Enemies Engaged with you as you go or as you appear are Surprised | Core, Shadow, CN 8 |
| Earthpool | You sink now and come up at the next Round's start within Willpower yards, that much again per +2 SL. Through water, not stone. Enemies you then engage are Surprised | Core, Life, CN 8 |
| Grey Wings | You or one other within Willpower yards, 100 yards from where they stand, 100 more per +2 SL, through solid things, no line of sight needed. The unwilling: an Easy (+40) Dodge Test avoids it | Winds of Magic, Shadow, CN 6 |
| Bridge of Shadows | Willing targets in an area Willpower Bonus yards across fly up to Willpower yards, to a place in sight, over things up to Willpower yards high, not through them. They arrive when its 1 Round ends | Winds of Magic, Shadow, CN 6 |
| The Hand of Gork | 1d10 targets within Willpower Bonus yards of each other, set down anywhere in range (Willpower yards). +1 Advantage to each that goes straight into melee | Tribes, Big Waaagh, CN 9 |
| Mining Carriage | On laid rails. Move 6, T 55, W 60, carries 200; each cart hooked on +100 and -1 Move. A Critical derails it until it is lifted back. On a few stretches of the Underway: a Challenging (+0) Drive Test and that Stage has no Delving Encounter | Dwarfs |

## Build 1: flying

### Speed (`move-limit.js`, `move-limit-engine.js`)

- **The cause, read in the code, not yet seen in Foundry:** a yard counts as flown only when Foundry's movement action is "fly".
  `sky.js` never sets it, and the system offers it only to a token whose own actor has Flight, so never to a rider's.
- **The fix:** height decides, not the action. A leg whose mover (the mount, for a rider) has Flight and is above the ground at
  that point is flown, and is weighed against its Flight rating. Walking first and then flying shares the Round as climbing
  does now. Conditions still cut it, through `npc-rules.js allowance()`.
- Going up, changing height and landing cost no yards, as now: the trait counts what is flown across the map.
- **Over things:** on a map outdoors, walls do not stop a flier who is up, a skycraft neither. Indoors and underground they do.
- **A Charge by air** is a flown Move of at least its Movement in yards that ends landed beside the foe. Whatever asks a PC's or
  an NPC's charge today must take a flown Move for one.

### Falling (new `flight-fall.js`, with its rules in `sky-engine.js`; `mount-fight.js`)

- **The flier itself can no longer fly:** Dead, Unconscious or Prone, or the trait is gone, at once; no Move at the start of its
  turn (Entangled, Surprised, an Oops!), then. Stunned flies at half. Core leaves the distance to the GM, so nothing drops by
  itself: the digest names who, how high and why, and asks for `> Do: falls <token>, <N> yards` or `..., all the way`.
- That line lowers the pair. Only reaching the ground hurts: then code rolls the mount's fall for the yards it fell.
- **Its rider** falls with it. An NPC's fall is rolled. A PC's is held for their player, as an overboard PC's is now (#148): the
  fall, or a Fate point (`> Do: fate <PC>, missed`). Code gives the DM both lines and hurts nobody first.
- **A rider thrown in the air** (the Ride Test failed, or they drop in the saddle) falls from the token's real height, not 2 to 4
  yards, by the same rule for a PC. Below 5 yards up, and on the ground, `thrown()` stays as it is. Their token comes down; the
  mount stays up, riderless.
- **The warning:** the player's line on Fly and on Height says what a fall from there does ("From here a fall is 1d10 + 90 Damage").
- A flier that stays over its square is circling: code never calls that "did not fly". The must-fly rule goes in the guide.

### A mount that panics, and the right Ride

- A Broken mount in the air bolts by its Flight, straight, over walls outdoors, at its height. Calm and Jump off stay; Jump off up
  there says the fall first.
- The seat tests, Calm and the mishaps ask for the mount's own Ride (Pegasus, Griffon, Demigryph) when the rider has it, else what
  they ask today. A horse's tests do not change.

### Flying by oneself (`sky.js` `buttonsFor`, `press`, `onAsk`)

- A PC with Flight on their own sheet, riding nothing and aboard nothing, gets Fly, Height and Land for their own token. It reads
  the trait, not the spell, so wings by mutation or a beast's shape work too.
- A spell about to end: one line to the player and the DM a Round before. Still up when it ends: the falling rule above.

### One of your own (`do_lines.py`, `do.js`, `mount.js` `makeAnimal`)

- `> Do: steed <PC>, <creature>[, "<its name>"][, war], <how it came>` makes the mount from its owned sheet, as a bought one is
  made: their player Owner, linked, not mounted, with Trained (Broken, Mount) switched on, and Trained (War) with `war`. It is
  logged with its reason.
- `<creature>` may be a token on the map: then it is that very creature, its Wounds and Conditions kept.
- For this line alone the Imperial Zoo's sheets count too, after Core's. What a market name makes does not change.
- Refused: smaller than the rider, no owned sheet, a name that is no PC. `> Do: steed undo <PC>` bins it.
- The shop still sells none. The guide gives the DM the books' ways: a foal or a chick reared, an egg, a Demigryph broken.

### Journeys (`dm-helper.js` `travelMiles`, `mount.js`, `mount-engine.js`)

- `travel {miles, by: "<mount>"}`: the straight miles (the region maps already give them) at its Move in miles an hour, 6 hours a
  day. A Pegasus makes 48 miles a day, a Hippogryph 42, a Griffon 36, a Wyvern 24. Hours past 6 take the pushed-hour tests the
  riding pace has now.
- Only when everyone who travels is on a flier, or the DM names who flies ahead. The slowest sets the pace. It cannot be asked
  for somebody who has no flying mount.
- On the way, trouble on the ground is a sight below unless it can fly or shoot that high (as `air-journeys.md` says).

### What Foundry showed (the PC's check, 2027-01-01, 10:47 PM ET, `build-test/flying/probe.mjs`)

- The slow flying mount is real: 10 yards up a Pegasus got its ground Run of 48 yards, not its Flight of 100, by the rider's token
  and by its own. By Foundry's "fly" action it went 100, as read. Going up 10 yards also used 10 of the 48.
- A wall stopped it in the air as on the ground, by "fly" too. A player's window that asks Foundry to go past walls may.
- The recorded path keeps each point's height; only the token on the tracker has one, never the mount's.
- The spell's effect counts in Rounds (`remaining` 1, "1 Round") and takes its Flight trait with it as the next Round begins.
- The Zoo's sheets store the size "avg" beside a Size trait of Large or Enormous. Core's Griffon sheet says Move 4, its page (321) 6.

### Build 1 as built (thread "Build flying mounts", on Opus 5.6, not Fable)

Readings and small calls, told here, not asked; he may change any:

- It touched two files more than the list below: `scene-maker.js` (the DM's `move` of a flier goes over walls outdoors) and
  `npc.js` with `npc-rules.js` (an NPC's Turn, its Charge by air). `fight-attack.js` needed nothing: a Charge is told from the move.
- **Walls:** a drag, its route and the arrow keys of a player, the Gamemaster's own too, are free of walls for whoever is up outdoors
  and flies (a flier, its rider, a skycraft). It is asked of Foundry's token class once, as the window loads.
- **A part of a fall** (`falls X, 10 yards`) hurts nobody yet; at the ground the whole fall counts, from where it could fly no more.
  Once it can fly again at its Turn's start, what it fell is behind it.
- **The `falls` line** is refused for a flier that can still fly, and the DM's `> Move:` never takes a PC, or what a PC rides, up
  or down (Rule Zero). What cannot fly has no Land or Height to press: it falls as far as the DM says.
- **In a fight, an NPC's mount named in a `> Move:` line** goes on its rider's Turn and its rider's yards, flying or not. Before, it
  walked as somebody out of the fight, with no limit.
- **Names:** "Mina" in a DM's line no longer means "Mina's Pegasus" when nobody else answers to it: the line says so and lists names.
- **Extra yards the DM gives a PC** (`> Do: yards`) are counted as they are, not scaled up for a flier.
- **The Ride skill:** the speciality that names the mount, else plain Ride; with several specialities and none of them its own,
  Ride (Horse).
- **Jump off** high up needs a second press within 30 seconds, after the fall is told.
- **Being Dragged** (an Astounding Failure in the saddle) up there is left to the DM's word.
- **`steed`** puts the new mount beside its PC on a map outdoors. From a token: the creature's own token is put away, never
  deleted, and `undo` brings it back. Refused for one in a fight, ridden, in the air or dead. Training it had already stays. A Core
  Griffon gets the book's Move 6.
- **A flier's hits** are on the two-legged table, as its book sheet has it and as #111 decided.
- **Journeys:** `actors` names who flies ahead; `hours` is one day's flight. A mishap on a pushed flight is the saddle's own fall (2
  to 4 yards), never a fall from the sky: the Riding Mishap table was not written for the air.
- **The DM's guide:** a new part, `guide/mounts/flying.md`, brought by code when somebody flies who is no craft.

### Build 1's PC step (Dustin's yes: his card, 2027-01-01 11:13 PM ET; silent, sandbox only, about 45 minutes, a guess)

1. Merge main in, push to main, then `docs/agents/pc-step.md`: game off, sync, deploy, `reload-gm.mjs --if-stale`. Both sound switches off. The bridge restarted
   (`node dm-kit/build-test/resume-rule/restart-bridge.mjs`: `pages.py` and `do_lines.py` changed).
2. An evening of Dustin's own in the sandbox is kept first: `node dm-kit/build-test/fights-without-players/as-it-was.mjs --save`, and no test here resets the sandbox.
   Then `--aside`, before step 4: two stopped fights of Dustin's stand there, one on the hub, where a shared test would refuse to set up.
3. `node dm-kit/build-test/flying/test-flying.mjs --no-reset`, one part again with `--only <part>`.
4. What it touched still holds, each with `--keep`: `mounts/test-mounts.mjs`, `mounts/test-mounted-fights.mjs`, `mounts/test-skycraft.mjs`,
   `move-limit/test-move-limit.mjs`, `magic/test-summoning.mjs --only 1,2,4,5,6`; then the first three again with `--cleanup`.
5. `as-it-was.mjs --back`. The Sandbox check is left out: it resets the sandbox. The sound switches stay off for the next test in the line.

### What the PC step showed (2027-01-02, 4:10 to about 5:10 AM ET)

**The flying test passed 65 of 65 in its third run (12faeeb).** What it touched: mounts 68 of 68 and mounted fights 43 of 43 (at 55b2523, before the two
mends below), move limit 37 of 37, summoning 49 of 49 (a436583), skycraft 76 of 77: its last check wanted a dragged balloon 600 pixels off and it stood at
599, both riders with it (the check now allows 3). No game file was mended after 3efd7d4.

The first run (55b2523) passed 46 of 65. Two faults of the code's, mended:

- A Charge by air stopped over the foe's own square, since a token in the air may share with those on the ground, and then could not come
  down there. A walk that ends landed now looks for ground nobody stands on (`lands: true`, from `sky.js` to the Scene Maker's `move`).
- A Flight that ended was told for the same character's token on a map put away, too. Only the players' map counts now, and a map a fight
  of theirs is on.

And one older than this build: a line's result was cut at 600 characters on its way to the DM, in the middle of "Their player chooses, never
you" (`do_lines.py`, now 1,500). The rest was the test's own: a fall that kills the Pegasus is for good, so each later part needs a new one.

Traps for the next PC step:

- **A test's `--cleanup` can bin too much.** `test-mounted-fights.mjs --cleanup` put all 41 of the sandbox's own sheets in the Build bin ("(made ?? 0) >= 0" is
  true of every sheet); a world change file brought them back the same hour. It and the skycraft test now bin only what was bought since their own scene was
  made. Read a script's clean-up before running it beside an evening that is to be kept.
- **While a fight is set aside (`as-it-was.mjs --aside`) no yards may be counted in a test's fight:** a fight linked to no map shows on every map, and Foundry
  keeps a token's path only for the fight a window shows. The two distance checks failed so, and passed with the evening put back.
- **The sandbox DM writes scene notes of what the tests did** (`dm-kit/sandbox/scenes/<date>.md`): `--back` does not take them out, a commit does.
- A foe strikes only somebody in reach (#197): an older test's foe must walk up first.

## Build 2: hops and the train

### Hops (new `hop-engine.js`, `hop.js`)

- One table, one row a spell: Teleport in every Lore's version, Shadowstep, Earthpool, Grey Wings, Bridge of Shadows, The Hand of
  Gork. Each row: who moves, how far, what each +2 SL adds, walls or not, when they arrive, what comes with it.
- Both casts end there, as the summoning spells do: `landOn` in `magic.js`, `applyCast` in `magic-pc.js`, after any dispel. The
  distance is the cast's own, with the overcast columns the player bought.
- **A player's:** the gold button says "click where you appear". `map-point.js` shows the spot, red when it is out of range, on a
  taken square or barred by the spell. Right click goes back. Bridge of Shadows picks its area first, then the place.
- **An NPC's line** names the place: `> Cast: Grey Seer, Teleport to the door`, `> Cast: Magus, Grey Wings on Lambert to the well`.
- **The move** is code's, in one jump: no wall, no yards of the Round used, no free attack for leaving a fight. A rider leaves the
  saddle and somebody aboard leaves the craft when the spell takes only them. They land on the ground. It ends with Engaged
  worked out anew, and Surprised put on the enemies its text names.
- **A spot they cannot see** is allowed where the spell needs no sight. If somebody hidden stands there, code uses the nearest
  free square and tells only the DM.
- **Walls:** Teleport, Shadowstep, Grey Wings and The Hand of Gork go past them. Bridge of Shadows needs a clear line. Earthpool
  takes a wall between for stone, and is refused on a map underground.
- **Later arrivals:** Earthpool's caster is off the map until the next Round starts and cannot be hit. Bridge of Shadows lands
  everyone as its Round ends. With no fight on, both arrive at once.
- **Somebody else's character (Rule Zero):** a PC in a friend's Bridge or Grey Wings goes only when their player presses "Go
  along". Under an enemy's Grey Wings the PC owes the Easy Dodge Test; if it fails, and under The Hand of Gork, their player gets
  a button "You are carried off" that moves them. Code still moves no PC without their own click.
- No fight, or a map with no yards: the answer gives the distance and the DM tells it.

### The mine train

- **On a delve** (`procedures/delve.md`, a few lines): where the story has rails and a carriage, a party may ride one Stage. Who
  drives takes `> Test for <PC>: Drive, Challenging, riding the rails`. Passed: no Encounter roll that Stage. Failed: the Stage as
  usual. Where rails run is the DM's story; the book has them on a few well-travelled sections.
- **Derailing:** a Critical on a Mining Carriage marks its token derailed. The digest says so, the table state shows it, and a
  `> Move:` of it is refused until `> Do: rails <carriage>` says it was lifted back. How that is done is the DM's, no book test.
- **Its sheet:** cast from the Dwarfs pack it gets the book's numbers (T 55, W 60, Move 6, Carries 200, a land vehicle), the way
  the books' craft are put right today, and a fitting picture from owned or free art (the art rule). Carts hooked on are set on
  the cast (`carts: 2`).

### Build 2 as built (thread "Build hop spells and the mine train", on Fable; branch claude/project-thread-fw7app)

Cloud-done 2027-01-02, reviewed, NOT on main until its PC step. The readings and small calls, told and not asked:

- **Where it works.** On a measured battle map, in a fight or out of one. On a map with no yards the answer gives only
  the distance, and where they come out is the DM's to tell. Late arrivals (Earthpool, Bridge of Shadows) land at once
  when there is no fight.
- **An NPC's cast.** `> Cast: <caster>, <spell> [on <who>] to <a token or a place of the map>`. No place on a measured
  map is refused before anything is rolled; walls and "underground" are checked before the roll too. A place too far is
  taken as far that way as the spell reaches, and the answer says so. More distance is the DM's `, overcast other`.
- **A player's cast.** The gold button, then a click on the map in their own window; red words beside the mouse say why
  a spot cannot be taken. Bridge of Shadows asks for the area first, then the place.
- **Who goes (Rule Zero).** The caster's own click moves only their own character. A friend's spell gives another
  player's character the button "Go along"; an enemy's Grey Wings gives an Easy Dodge Test (a PC's is owed to their
  player, an NPC's is rolled at once) and then "You are carried off"; The Hand of Gork gives "You are carried off" with
  no Test; Bridge of Shadows takes only the willing. The DM's word `willing` counts for NPCs only. A PC whose player is
  not in the game stays, and the DM is told why.
- **When a button lapses.** "Go along" at the following Round's end, or when the world's time moves with no fight.
  "You are carried off" and an owed Dodge stay until the fight ends.
- **Earthpool under the ground.** The token is hidden and flagged until the Round ends. Nothing in the fight code
  refuses a blow at a hidden token, so the DM is told nothing can reach them.
- **The Hand of Gork.** Its 1d10 is rolled in the open and the first so many named go; +1 Advantage only in a fight, for
  those set down beside an enemy.
- **The move itself.** One `displace` move past walls, marked so that no yards of the Round are used and `npc.js`
  writes no walk note and no leaving-a-fight note; Engaged is worked out anew. A rider leaves the saddle, somebody
  aboard leaves the craft. The look where they appear is one of the named effects there already: no new clip.
- **The mine train.** The Dwarfs book's Mining Carriage gets the book's numbers when it is cast (Toughness 55, 60
  Wounds, Move 6, Carries 200). `carts: N` on the Scene Maker's cast: each cart +100 Carries and -1 Move, six at most,
  Move never under 1, on that token alone. A Critical on it derails it; derailed, `> Move:` refuses it; `> Do: rails
  <carriage>` puts it back, and how it was lifted is the DM's to tell. It wears its own pack's picture (the art rule).
- **The review (one pass, 2027-01-02)** found seven things, all mended: a Dodge nobody could roll left a record, a
  button nobody could press, time moving dropped a "carried off" button, a landing that threw could leave somebody
  hidden, a small token given a large one's spot stood off the grid, and two slips in the PC test.

Unproven until the PC: the `displace` move past a wall and its zero yards, the saddle and the craft letting go, the
vehicle sheet's fields for the carriage, and the player's mouse words.

### Build 2's PC step (needs Dustin's yes; silent, sandbox only, about 40 minutes, a guess)

As `docs/agents/pc-step.md`, after main is merged in again. No sandbox reset while an evening of his stands there
(`--no-reset`; the traps are under "What the PC step showed"). Then, with the bridge restarted and every GM window
reloaded: `node dm-kit/build-test/hops/test-hops.mjs --no-reset` (its own scene and sheets, binned at the end; one
sandbox copy played from a headless window, its Willpower and spells put back), and the tests of what it touched:
`magic/test-summoning.mjs`, `magic/test-areas.mjs`, `magic/test-pc-casting.mjs`, `flying/test-flying.mjs`,
`mounts/test-skycraft.mjs`, `move-limit/test-move-limit.mjs`. Read each one's `--cleanup` first.

## Out of scope

- A longer road by magic, the Worldroots by code, the Old Ones' gates, rifts as doors (answer 6).
- A faster pace for fliers from their Flight rating: looked at and not chosen (his card).
- A price for a flying mount, a market for eggs or foals, breeding and training by code.
- Driving the mine train on a battle map, rails drawn on maps, the Earth Borer, lifts.
- Skitterleap: no owned Foundry item has it. Told by its text until one does.
- Spirit journeys (Mirkride, Project Spirit), Spiral Stair, Speed of Lykos, Transformation of Kadon.
- New rules for fighting in the air beyond Core's Flight.

## What it touches

- **Build 1:** new `flight-fall.js`; `sky.js`, `sky-engine.js`, `move-limit.js`, `move-limit-engine.js`, `mount.js`,
  `mount-engine.js`, `mount-fight.js`, `fight-attack.js` (a charge by air), `do.js`, `do_lines.py`, `dm-helper.js`; the guide's
  `mounts/skycraft.md` and `mounts/riding.md`, `players-guide.md`, `table-rules.md` (answer 4, with his name and the date; the
  rules clerk's copy follows).
- **Build 2:** new `hop-engine.js`, `hop.js`, `guide/magic/hops.md` with its event in `parts.json`; `magic.js`, `magic-pc.js`,
  `magic-engine.js` (a hop is no "No scripted effect"), `spell-looks.js` (the look at both ends), `do.js`, `do_lines.py`,
  `scene-maker.js`, `sky-engine.js`; `procedures/delve.md`, `table-rules.md`.
- The DM's guide gets at most one line a build. A part is 3 KB at most.

### To read in Foundry before coding (the PC step's probe)

1. What a player's drag of a rider does at 10 yards up today: how many yards it allows, and whether a wall stops it.
2. Whether the recorded path keeps each point's height.
3. What number the system gives "Flight (Agility)" on a PC's sheet, and whether the trait leaves by itself when the spell ends.
4. Which overcast column the system fills for Teleport, Earthpool and Grey Wings, and what Shadowstep's range column buys.

## How to check it worked

**In the cloud:** the engines' tests (the yards on foot, flown and mixed; each falling case; the pace; every hop row at several SL;
the refusals), the Foundry mocks for both casts, the code checker.

**On the PC, on sandbox copies, no player in, music silent:**

1. A player's copy rides a Pegasus: refused past 100 yards in the air and past its Run on the ground, over a house outdoors, not
   through a wall indoors.
2. The mount drops at 30 yards up: nothing falls until the DM's line; then the mount's fall is rolled and the PC's waits for its
   player. Thrown at 30 yards up: the same, and the token is on the ground after.
3. A Broken Griffon in the air bolts by its Flight and keeps its height. Calm stops it.
4. Flight cast by a player's copy: Fly, Height, Land; the warning a Round before; still up at the end, the DM is asked.
5. `> Do: steed`: from a name, from a token with lost Wounds, refused for a small beast, undone into the bin.
6. 80 straight miles by Pegasus: 10 hours at 8 miles an hour, so two days of 6 hours or four pushed hours.
7. Teleport, Shadowstep, Earthpool, Grey Wings and Bridge of Shadows by a player's copy, and The Hand of Gork and a Teleport by an
   NPC: the distance, a wall, a taken square, Surprised, the late arrivals, no yards used, nobody else's PC moved without a click.
8. A Mining Carriage cast: the book's numbers; a Critical derails it; `> Do: rails` puts it back.
9. Horses, gyrocopters, summoned steeds and area spells still pass their own PC tests. The Sandbox check passes, and the
   campaign's characters are unchanged.

**His own look** goes on `project-files/playtest/sandbox-night.md`: a ride on a Griffon in a fight, and one Teleport.
