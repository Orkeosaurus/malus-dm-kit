# Brief: areas and several targets by code (spells and prayers, creatures and guns, then the pictures)

Status: **READY.** Dustin answered all seven questions on 2026-12-30 (4:15 AM ET, "recc" to every one), changed the place
in the queue at 4:18 and added Bite and Tail at 4:19. Every answer under "Decisions" is his: do not re-ask.
Spec issue: #178.
Asked for by Dustin, 2026-12-30: "yes check area of effect for everything", then "what about melee".
Thread: "Check area of effect for everything" (look and design, on Opus 5.6, not Fable: the thread was started on it).
Builds: three, each coded in the cloud on its own branch and then its PC step (workflow rules 1, 5, 8 and 9).
Place in the queue: FIRST, all three, in order. His words, 2026-12-30 4:18 AM ET: "once aoe is designed, please make the
building of it a priority". Build 1 runs in the thread "Build area of effect Build 1".

## Goal

Whatever hits an area or several targets finds everyone it reaches by itself, for the DM's casters and creatures and for a
player's character. Damage, Conditions and resisting Tests land by the book on each one. An area that lasts stays on the
map where all can see it, works on whoever walks in, and ends on time. The DM writes one line and counts nobody. A player
picks their own spot. Generic: any caster, any creature, any map.

## What is there now (read from main on 2026-12-30, not played in Foundry)

**Works, leave alone:** weapon Blast, bombs, scatter and Incendiary (`fight-blast.js`, `blast-engine.js`); shooting into a
melee or a group; Deathblow, bigger creatures, Swarm, Dual Wielder (`fight-chain.js`). The system's own auras follow their
bearer (Distracting).

**Magic.** `land()` in `magic.js` puts damage and `target` effects on each token the DM names or the player targets.
Nothing measures the area. Of the area spells and prayers in his modules (Lore copies counted once):

| Kind | How many | Now |
| --- | --- | --- |
| Scripted area effect | 62 | Somebody must place it with the mouse from the system's magic card |
| Aura on the caster | 15 | Works once the caster is named or targeted as its target |
| Scripted for one target | 10 | On each one named |
| Damage only (Blast) | 6 | On each one named |
| No script | 18 | By the text |

The names are in the project's files, `area-of-effect/area-spells-by-state.md`.

- The DM has no mouse. The magic card is made in the table's Gamemaster window (`use()`), and the system lets only a
  message's author or owner place the area (`canEdit`), so a player's click should be refused too.
- **Three spells come out wrong.** Firewall (Core and Winds of Magic) hurts its target twice: once by `land()`, once by its
  own script. Soul Vortex does its damage to the living, though the book gives it to the Undead alone, and never gives its
  Broken. Twin-tailed Comet counts Toughness and armour, which it ignores, and sets nobody Ablaze.
- The same double count waits in every spell whose area script does the damage itself (Great Fires of U'Zhul, Tzeentch's
  Firestorm, A Bite of Midges, Magma Storm) as soon as its area is really placed. Flock of Doom's damage lands at the
  cast, not at the end of the Round.
- 26 Dome and Arrow Shield copies ask a yes or no box in the window that takes the damage. Nobody answers it there.
- About 25 area scripts call a Test for the one inside through the system's own dialog, in the Gamemaster's window.

**Creatures and guns.** One attack line hits one target. Breath (20 sheets), Vomit (10): the rest of the area is missed,
the Advantage is not charged, and a defender may parry (the trait is stored as melee; the book says Dodge). Ghostly Howl
needs the mouse. Corrosive Blood only posts a line. Spread changes the Damage and leaves the other targets to the DM.
Whirlwind of Death spends the Fortune and rolls against one.

**Pictures.** A spell is a circle under the caster and a mark on each target. Nothing is the size of its area. Breath,
spit and web are `none: true` in `effects-data.js`.

## What the books say (own words; the page is the source)

| Thing | Rule | Where |
| --- | --- | --- |
| A spell's area | "AoE (n yards)" is a **diameter**. Everyone in it is affected | Core p. 238 |
| A prayer's area | Yards around the one praying, or around the point the text names | Core pp. 221-228 |
| Magic missile | One location for the cast (its dice reversed); Damage plus Willpower Bonus (Core adds the SL; under Winds of Magic, which is on, the SL is overcast); armour and Toughness count | Core p. 236, Winds of Magic |
| Overcasting | Spare SL widens the area, each column once a cast; channelled power never overcasts | Winds of Magic |
| Random vortex | Starts beside the caster; an Average (+20) Willpower Test for its first way; 2d10 yards a Round after that by the vortex table, everything in its path affected; a 1 ends it | Winds of Magic |
| Chain Attack | A target brought to 0 Wounds passes it on, within Willpower Bonus yards and the spell's range, at most Willpower Bonus times | Core p. 243 |
| The Amber Spear | A straight line: each in turn at 1 less Damage until one takes no Wound | Core p. 246 |
| Push | All living within Willpower Bonus yards are pushed that far and Prone; into a wall, Damage by the yards travelled | Core p. 244 |
| Lore of Heavens | A damaging spell arcs to all others within 2 yards at Willpower Bonus Damage, not to anyone with Arcane Magic (Heavens) | Core p. 248 |
| Breath | 2 Advantage, a Free Attack. A target it can see within 20 + Toughness Bonus yards; all within Strength Bonus yards of it and all between. One Ballistic Skill roll against each one's Dodge. The type's Conditions. Its own kind of breath never hurts it | Core p. 338 |
| Vomit | 3 Advantage, a Free Attack. A target within Toughness Bonus yards and all within 2 yards; Easy (+40) against Dodge; Toughness Bonus + 4; Stunned; the text's harm to gear | Core p. 343 |
| Ghostly Howl | All Advantage, at least 2, a Free Attack. All living within Initiative yards: 3 Deafened, 1d10 Wounds past Toughness and armour, Average (+20) Endurance or Broken | Core p. 340 |
| Corrosive Blood | Each time it is Wounded, all Engaged with it take 1d10 less Toughness Bonus and armour, at least 1 | Core p. 339 |
| Spread | Point Blank: one target, +Rating Damage. Short to Long: the target and the next (Rating) nearest it can see, no two more than (Rating) yards apart. Extreme: the same at -Rating Damage | Up in Arms p. 89 |
| Whirlwind of Death | 1 Fortune and the Action: one attack, one foe picked to oppose it, the same Damage and location to all Engaged; no Criticals but those at 0 Wounds | Dwarf Player's Guide |

## Decisions

**1. Who is hit ("recc").** Code finds everyone inside, friends too, whenever the book says everyone. A spell for allies
reaches allies only.

**2. Who picks the spot ("recc").** The player clicks it on the map. The DM names a person or a place. A spot out of range
is refused.

**3. Before a player catches a friend ("recc").** The circle follows their mouse and names who they can **see** inside,
before the click.

**4. Lasting areas ("recc").** They stay on the map as a visible ring, affect whoever walks in, and end by themselves.

**5. Breath, Vomit and Howl ("recc").** One line from the DM hits everyone the book says. Each player rolls their own
defence. The Advantage is charged.

**6. The rest ("recc").** Spread guns, Whirlwind of Death, Corrosive Blood and the Heavens arc are all by code.

**7. The builds ("recc", then his own words).** Three: spells and prayers with the three wrong ones put right, then creatures
and guns, then area-sized pictures from the free effects pack he has. They go first in the queue: "once aoe is designed,
please make the building of it a priority" (this replaced "at the end").

**8. Bite and Tail ("recc", 4:19 AM ET).** A creature's extra Bite or Tail attack costs its 1 Advantage by code. In Build 2.

**Older answers that stand.** A spell with no script stays by hand, the DM applies its text (12-04). A hidden token, or one
behind a wall that stops movement, is named and left to the DM, as for a Blast. The DM never picks for a player.

## The design

Taken from the book or the existing code, told to him, not asked: code names who is inside for an unscripted area too; a
Push moves a player's token, since the book moves them; no Advantage, no breath.

### Build 1: spells and prayers

**One engine.** New `area-engine.js` (pure) and `area.js` (the glue, in the table's Gamemaster window). It takes a shape, a
centre and a map, and gives back who is inside, nearest first, with the hidden and the walled-off kept apart. Shapes: a
circle, a line one square wide, a wall (Firewall). It starts from `caught()` in `blast-engine.js`, moved here and shared,
so a bomb and a Blast spell judge the same token the same way.

**One table of exceptions.** What a spell does comes from its own item: the yards, the overcast area, the damage, the
effect. A row is written only where the item is not enough: who counts (allies, enemies, living, Undead, not the caster,
not that Lore's own wizards), when the damage falls (now, the end of the Round, the start of a turn), who does it (`land()`
or the script, **never both**), the Test its script would ask for, the shape. The three wrong spells, Flock of Doom, Comet
of Casandora and every script that does its own damage or calls a Test get a row. A test reads the list of area spells and
fails when one that needs a row has none.

**The size.** A spell's yards are halved into a radius, a prayer's are the radius, and the area an overcast bought is
counted. Taken from the cast's own result, as the system does.

**A player's cast.** After the miscast, the spare SL and any dispel, the gold button reads "Blast: click where it lands".
The circle follows the mouse at its true size. Beside it: the names of those inside whom that player can see. Out of range
it turns red and the click does nothing. Right click goes back to the button. A spell centred on the caster needs no click:
the button itself names who is inside. A hidden token inside is never shown or hinted at. The DM's digest names it. The
window sends the point; the table's Gamemaster window does the rest.

**An NPC's cast.** `> Cast: <caster>, <spell> on <target>` centres the area on that target. `at <place>` centres it on a
place, in the Scene Maker's place words. Several names: the middle of them when all fit, else the first. No target for a
spell that needs a spot: refused, with what to write. The answer names everyone caught, friends marked as such. The
dice are thrown: a line whose circle took in a friend is not taken back.

**An area that is over at once** goes through `land()` for each one found: one roll and one location for the cast, each
one's own armour, Toughness, Critical Wounds and resisting Test, a player's owed to them as now.

**An area that lasts** is a Region made by code in the system's own form (the flags `AreaTemplate.fromEffect` writes), so
the system keeps putting its effect on whoever enters and taking it off whoever leaves. Ours on top: the ring in its Lore's
colour, seen by everyone; damage at the moment the row says; the Test given by `tests.js` to the one inside, a player's
owed. It ends with its Rounds on the tracker, or on the game clock outside a fight; `> Do: area end <caster>[, <spell>]`
ends one early; a dispel ends it. A changed map leaves it behind, and it still ends on time. The table state lists each one
with who stands in it.

- **Moving ones.** Flock of Doom: the caster's Action and their Charm Animal Test, a player's from the panel, an NPC's by
  `> Do: area move <caster>, <spell> to <place>`. A random vortex moves by code at the end of its caster's turn, by the
  book's table, and everything it passes over is affected.
- **Dome and Arrow Shield.** Code answers the box: did the attack start outside, is it ranged or magical, is the missile an
  arrow or a bolt. Another missile is the DM's word, asked in the digest, and the blow goes on meanwhile as not stopped.
- **Auras** go on the caster by themselves: `needsTarget` in `magic-engine.js` no longer asks for a target when the spell
  is an aura.
- **Comet of Casandora** waits on its point to the end of the next Round, then its caster's Perception Test moves it (a
  player's owed) and it lands.

**More than one target without an area.** Chain Attack leaps by code; a player picks each next one from those it can reach,
an NPC's goes to the nearest foe unless the line named one. The Amber Spear, Gaze of Mork and Burning Head take everyone on
their line, in order. The Heavens arc follows every damaging Heavens spell, a single target's too.

**No script** (18): code finds and names those inside in the answer, then "apply it by the spell's text", as now.

**Built differently (12-30, thread "Build area of effect Build 1").** A lasting area is a Region with **our** record on it,
not the system's `effectData` flag. The system's flag would have put its effect on by itself beside the row's, which is how
Firewall came to hurt twice; ours lets a row say who counts, when, and what comes off. Files as built: `area-engine.js`
(pure), `area-rules.js` (the table), `area-ops.js` (what a row does to one creature), `area-lasting.js` (the ring),
`area.js` (the cast), `map-point.js` (the click). Probes 1, 2, 4 and 5 below fall away with it; `test-areas.mjs` checks the
rest. A sandbox reset takes a ring off with the scene. Lore of Life, Death and the like touch only those the caster is
against (Life's healing: only friends), as the book leaves it to the caster.

### Build 2: creatures and guns

- **Breath, Vomit, Howl.** `> Attack: <creature>, Breath on <target>` as any other line. Code checks the Advantage (short of
  it: refused, with what it has), the range and that it can see the target, takes the Advantage, finds everyone with
  `area-engine.js`, rolls once and sets that roll against each one's own Dodge. Each player gets their own defence button at
  the same time, Dodge alone on it. NPCs dodge by code. The blow is settled for each one as they answer, and the DM gets one
  line for the lot when the last has. It is a Free Attack: it does not use the Action. The creature itself is never hit.
  Howl has no roll to hit. The spells Breath and Stream of Corruption end here too, with nothing to pay.
- The breath's type comes from the trait (`flags.wfrp4e.breath`). "Various" or none: the line says which (`, fire`). Its box
  about damaged gear is answered yes, since the book says all armour and weapons carried.
- **Smoke** leaves a ring that blocks sight for its Rounds. Whether v14 can do it without drawing walls is a probe. If not,
  the ring stands and the DM says so.
- **Spread.** The first target as now, then the next ones by the book: seen, nearest, no two too far apart. One roll, each
  one's own defence. Friends count. The player sees who the shot takes in before they roll, in the dialog's notes.
- **Whirlwind of Death.** The player presses the talent on the sheet, the DM picks who opposes it
  (`> Do: whirlwind <foe>`; the nearest if it has not in the time a defence waits), then the same Damage and location go to
  all Engaged. An NPC's: `> Attack: <name>, whirlwind on <foe>`.
- **Corrosive Blood** follows each Wound its bearer loses, whatever did it: one 1d10 for each one Engaged, in the open.
- **Bite, Tail and Tongue (decision 8).** Each is a Free Attack for 1 Advantage on the creature's turn (Core pp. 338, 342,
  343). A line that names one takes the 1 Advantage and leaves the creature its Action; short of it, the line is refused
  with what it has. Tentacles are Free Attacks at no cost (p. 342), Horns come with a Charge (p. 340): neither is charged.
  Two traps. A line that names no weapon takes the first attack trait on the sheet (`npcAttack`), which can be the Bite: it
  must take the Weapon trait first. And three sheets he owns have no Weapon trait at all (Bog Octopus, Skin Wolf, Caledair):
  the DM's guide has such a creature attack with its own traits, so its first blow of a turn is its Action and costs
  nothing.
- **Also here, as rows:** the Grudgebuster Bomb's second blasts, Animal Carcass (Blast 3 and the Test out to 20 yards), Bone
  Smasher (10 yards at a kill), Large Bullet and Powder (2 yards around the one firing).

**Built differently (12-31, thread "Build area of effect Build 2").** Files as built: `fight-area-engine.js` (pure: which
trait it is, what it costs, who it takes in), `fight-area.js` (the mark on the roll, Breath, Vomit, Howl, Spread, the one line
for the lot), `fight-whirl.js`, `fight-after.js` (Corrosive Blood, Bone Smasher, Grudgebuster, carcass, loud shot),
`fight-smoke.js`. Where the code parts from the text above:

- **One roll is one test** with every creature in it as its target, so the system opens a card for each and a Fortune reroll
  stays one. It is set up at the one it is aimed at alone, and the others join it before it is rolled: the system adds up
  what lies on every target (Prone +20, Blinded +10 each), and that would ease the one roll against them all. A Breath or
  a Vomit is not set up as a blow in melee, though every sheet stores it as one. The attacker's Advantage moves by the one it was aimed at alone; a Fumble and a miss are told once.
- **Whirlwind's wait** is two minutes, then the nearest opposes it. A table window loaded anew in that time asks again. An
  NPC's takes the one the line names; one whose sheet has no Fortune at all pays with its Action alone.
- **Corrosive Blood** sprays once a blow, twice when a second blow lands while the first is told. Blood that wounds another
  such creature sets off no more, or two of them side by side would never stop.
- **A Grudgebuster's own script** rolls a scatter for its bounce, another than code's. Its card is kept out in a fight.
- **Smoke** is Build 1's ring with 16 walls around it that stop sight and nothing else. They carry the ring's id and go with
  it, or when a table's window next opens.
- **A type's effects** (Ablaze, Stunned, Poisoned, past armour, the gear) are done by code and the trait's own script is held
  back, since one of them opens a question box. A type the table does not know (warpfire, Brimstone Fire) keeps its script.
- **The two breath spells** are rolled as an attack with a trait made for that one roll and kept on no sheet. Its Damage is
  the cast's own; Stream of Corruption's adds 2 for each 2 SL to spare. Which sort an NPC's Breath is goes on its `> Cast:`
  line; for a player's the DM says it (`> Do: breath <PC>, fire`), then their gold button rolls it. The Lore's own touch is
  not given with it.
- **Spread's Damage by range** never came in WFRP4e 10.1.2: it compares the band's key with its name. Code puts the name in
  before the roll. Drop it when the system does it itself, or it counts twice (the PC test sees that).
- **Bone Smasher:** a foe at 0 Wounds counts as killed, as this table takes it out of the fight. A PC only when dead.
- **A carcass that misses** is left to the DM: where it comes down is a guess, and the line says what those near it test.
- **On a map with no yards** only the one named is hit, and the DM names the rest.
- **Not stopped:** a parry rolled from the sheet against a Breath. The button and the NPCs only Dodge.
- `Hooks.callAll("malusAreaBlow", {kind, sceneId, from, to, r, type, targets, item})` comes once a blow, for Build 3's
  pictures (a blood's `r` counts from the creature's skin; a ring of smoke has `lore: "smoke"` on its record); `malusFightSettled` says `area: true` for each one struck.
- **Beside one more strike (#179) and the fight sounds (#174):** a Bite, Tail or Tongue that hits opens a Furious Assault, and
  leaves a second strike that is open as it was. The extra attack is a blow in close combat, so never a Breath, a Howl or a
  Whirlwind of Death; it costs its own price alone. A Whirlwind opens no second strike and no Furious Assault (its rule allows
  no other special attack). A Spread gun's shot and a Whirlwind are heard once, each one hit has its own sound.

**PASSED on the PC 2027-01-01** (main 1b94d3bc): every part of `test-area-attacks.mjs`, and the ten tests its header names beside
it. What it showed: a player's Breath spell was told by its target's name (fixed). By the book an untrained user's weapon has no
Qualities (Core p. 294), so a blunderbuss in the hands of a PC without Ranged (Blackpowder) hits one target and does not spread.

### Build 3: pictures the size of the area

- A burst at the true width for each Lore when an area spell lands, and a loop inside the ring for the lasting ones, faint
  enough to see the tokens. A cone or a line for Breath by its type, a ring for the Howl, a spray for Spread, a sweep for
  Whirlwind, the arc between those it jumps to. All from the JB2A free keys (`effects-jb2a-free-keys.txt`: the breath cones
  and lines, the energy walls, the circles). A type with no free picture gets the nearest one tinted, never made art.
- They use the point and the radius `area.js` hands over, in the places `effects.js` already plays from, under its one
  switch. A film of each goes with the effects video's way of filming, so he can judge them without a fight.

**Built (12-31, thread "Build area of effect Build 3").** New file `area-looks.js` (data and pure functions). A landing plays the
spell's own look from `spell-looks.js`, sized: how much of its frame each clip fills is measured (`FILL`, by
`project-files/spell-looks/measure.py`), so the ring and the picture end at the same place.
- **When.** The card shows the circle and the caster's part as before; what lands waits for `area.js` to say so (hook
  `malusAreaLands`), in the table's window. A cast code does not land (from the sheet) keeps the old look on its targets. A random
  vortex shows its storm where its ring stands after its first way, with a mark on each one it went over.
- **How high.** What lies under the tokens is drawn at the height of the lowest one there, so a caster in the air puts no cloud
  over the people on the ground.
- **The loops** are each window's own, read from the rings on the map, under the tokens, never written into the world. None in a
  ring that reaches further than 60 yards from its middle. A new ring's waits 2.5 seconds, so its burst is seen first. A ring keeps its lore in its record (`lore`; `prayer`; `smoke` for what a Breath leaves).
- **Creatures and guns** come by a second hook, `malusAreaBlow`: `{ kind: breath | vomit | howl | spread | whirlwind | blood, sceneId, from, to,
  r, type, targets, item }`, once a blow, from Build 2. A blow that is part of one carries `area: true` in `malusFightSettled`, so
  each one hit shows its wound and no second shot. Corrosive Blood's `r` counts from the creature's skin.
- **Two looks changed at an area's width:** the Comet of Casandora's fire stopped short of the ring, Arrow Shield was a flat orange disc.
  The Heavens' storm and the Dark's darkness let the ground show through.
- **Sequencer's duration** counts in the clip's own time (`canvas-effect.js`, 4.3.0): a piece played twice as fast was gone in half the
  time asked. `build()` now gives it time x speed, so every spell look lasts as in the video Dustin approved. Measured
  12-31 (part 8m of `test-magic.mjs`): 2012 ms for 2000 at twice the pace, 1510 for 1500 from part-way in.
- **The film:** `plan.mjs --areas`, `ground.py` (the wider map), `render.py`, `reel.mjs --areas`; in Foundry `film.mjs --areas`.
- **PC test:** `probe.mjs`; `test-magic.mjs --only looks,areas`; `test-areas.mjs` (now also the pictures); `film.mjs --areas --sheet --only
  area-blast-fire,area-ring-heavens,area-firewall-8,area-breath-fire,area-breath-corrosion,area-whirlwind,area-own-dome`.
- **PASSED on the PC 12-31, about 2:55 AM ET** (236be76, first run): probe 14 of 14, magic effects 533, area spells 76, seven looks
  filmed. In Foundry they look as in the video. The fire Blast and the fire breath cover the people under them for a second or two,
  in the video Dustin approved too; if he wants them see-through, the burst is a line in `THROUGH` in area-looks.js, the breath
  an opacity that `planBlow` hands on.

## Out of scope

- Summoned creatures (#176) and the 18 spells with no script, beyond naming who is inside.
- Stomp, Chill Grasp and Petrifying Gaze: one target each, and they stay as they are.
- Ship guns' Spread (`ship-guns.js` has its own). Sounds (#174 has the fight sounds). Fire that spreads to the scenery.
- New art, new rules, new spells.

## What it touches

- **New:** `area-engine.js`, `area.js` (and the files named under "Built differently"), `guide/magic/areas.md` with its event, `tools/test/area-engine.test.mjs`,
  `dm-kit/build-test/magic/test-areas.mjs`; Build 2 `guide/fights/areas.md` with its event, the `fight-*.js` files named under
  its "Built differently", `dm-kit/build-test/fight-rules/test-area-attacks.mjs`.
- **Build 1 changes:** `magic.js`, `magic-pc.js`, `magic-engine.js`, `blast-engine.js`, `fight-blast.js` (the shared finder),
  `tests.js`, `round-end.js` (what falls due), `do.js` and its options list, `panel.js` (the button), `guide/magic/npc-casting.md`
  ("placed from the system's magic card" goes).
- **Build 2 changes:** `fight-attack.js`, `fight-offers.js`, `fight-settle.js`, `fight-chain.js`, `fight-words.js`, `do.js`.
- **Build 3 changes:** `effects.js`, `effects-data.js`.
- **The click on the map** is also what a player's Raise Dead needs (#176 Build 1, now after this one). Build 1 here writes
  it as its own file, `map-point.js`, and #176 uses it.
- **Shares** the magic, fight and panel files with builds waiting for their PC tests (`claude/project-thread-cfm96h`,
  `tvjfct`) and with #176. It no longer waits for them (his "priority"): it starts from main, keeps its edits in those
  files small, and whichever branch goes to main later settles the conflicts.
- One guide line at most. The rest goes in the parts.

### To read in Foundry before coding (the PC step's probe)

1. A Region made by code with the system's flags: does the effect go on those inside, come off those who leave, and go when
   the Region is deleted? Does `region.tokens` count the same tokens as `caught()` on the 2 yard grid?
2. Whether a player's click really is refused on a card made in the Gamemaster's window.
3. What the sustained scripts do at `endRound`, `startTurn` and `endTurn` when the tracker moves by code.
4. `moveVortex` reads `scene.templates`, which v14 may not have.
5. That Firewall's damage lands twice today, and Soul Vortex's on the living: the proof for the fix.
6. Whether a Region can block sight in v14 (Smoke).

## How to check it worked

**In the cloud:** the engine's tests (circle, line and wall; a token half in; Large ones; height; the halved diameter; the
overcast; allies only; the walled and the hidden kept apart), the list of area spells against the table's rows, magic mocks
for an NPC's and a player's cast, the attack mocks for Breath with three defenders, the code checker.

**On the PC, on sandbox copies, no player in, music silent:**

1. An NPC's Blast on one PC with another PC, a friend of the caster and a hidden token near: all in the circle take it, the
   hidden one is only named to the DM, those a yard outside are untouched.
2. A player's Blast from the player window: the circle, the names, red past the range, no hint of the hidden token.
3. Great Fires: the target, those around it, the ring. Someone walks in at the start of a Round. It ends on its Round. No
   damage comes twice.
4. Firewall once, not twice. Soul Vortex on a man and a Skeleton. Twin-tailed Comet on an armoured one: Ablaze, no armour
   counted.
5. Flock of Doom hurts at the end of the Round and moves on the Charm Animal Test. A vortex moves by itself.
6. A Dome with an arrow from outside, one from inside and a sword: no box opens in any window.
7. A Dragon's Breath over two PCs and an NPC: 2 Advantage gone, one roll, two Dodge buttons, one line at the end. With 1
   Advantage it is refused.
8. The Banshee's Howl, a Troll's Vomit, a blunderbuss at Short, Point Blank and Extreme, Whirlwind on three, Corrosive Blood
   from a sword blow.
9. A Bear's Bite with 1 Advantage: gone after it, and its Action still there. With none: refused. An attack line with no
   weapon named uses its Weapon trait.
10. The Blast, scatter and Incendiary tests, the magic tests and the Sandbox check still pass.

**His own look** goes on `project-files/playtest/sandbox-night.md`: an enemy wizard's lasting fire in one fight, a Dragon's
breath, and whether the circle under the mouse is easy to place.
