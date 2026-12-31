# Brief: summoned creatures by code (necromancy, daemons, swarms, spirit steeds, called beasts, then the big rituals)

Status: **READY.** Dustin answered all thirteen questions on 2026-12-30 (3:22 to 3:24 AM ET), so every answer under
"Decisions" is his: do not re-ask. His own words are quoted where he used any; the rest is "recc".
Spec issue: #176.
Asked for by Dustin, 2026-12-30: "and necromancy works?", "or any kind of summoning?", then the card "Design it, with
questions first".
Thread: "Design summoning spells by code" (design, on Opus 5.6, not Fable: the thread was started on it).
Builds: two, each coded in the cloud on its own branch and then its PC step (workflow rules 1, 5, 8 and 9).
Place in the queue: at the END, both, in order (his answer 13).
**BOTH BUILDS LIVE, PASSED on the PC 2026-12-31 (thread "Build summoning spells by code", on Opus 5.6, not Fable; his card
"Yes, at its turn in the line"). "What the PC test showed" is at the end. His look is owed (sandbox-night.md).**

## Goal

A spell that calls up a creature puts it on the map. The number, the place, the stat block, the side, who controls it
and when it ends all come from code, by the book, for an NPC's cast and for a player's. A player moves and rolls what
their own character called up. The DM counts nothing and never has to remember a sunrise. When the story calls for a
necromancer or a daemonologist, code makes the sheet. Generic: any caster, any map, no campaign names.

## What is there now (read from main on 2026-12-30; nothing changed)

- The cast works (#93): `> Cast:` for an NPC (`magic.js`), the sheet for a player (`magic-pc.js`). Casting Number,
  miscast, overcast, dispel. Not proved in Foundry with a summoning spell.
- The owned items for Raise Dead, Reanimate, Vanhel's Call, Manifest Lesser Daemon, Creeping Menace, Shadowsteed,
  Summon Mount, King of the Wild and Howl of the Wolf hold no effect and no script. The answer says "No scripted
  effect: apply it by the spell's text", and the DM places them with the Scene Maker's `cast` (`appears: true`,
  `side`).
- **A bug, fixed in Build 1:** `needsTarget` in `magic-engine.js` takes every spell whose target is not "You" or
  "Special" as one that needs somebody targeted. A player's Raise Dead, Reanimate, Shadowsteed and King of the Wild
  wait for ever on "target someone, then apply" (targeting their own token gets round it).
- Nothing ends a summoned creature, tests for control, or raises a body.
- The stat blocks are owned: Skeleton, Zombie, Bloodletter of Khorne, Daemonette of Slaanesh, Giant Rat, Giant Spider,
  Snake, Wolf, Bear, Boar, Fenbeast, Human (Core); Blue and Pink Horror, Chaos Fury, Riding Horse (Enemy in Shadows);
  White Wolf, The Bloody Hidesman (Middenheim); three Incarnate Elementals, Construct, three Familiars (Winds of
  Magic). No book gives a ready Necromancer.

## What the books say (own words; the page is the source)

| Spell | Rule | Where |
| --- | --- | --- |
| Raise Dead, CN 8 | SL+1 Skeletons rise at the end of the Round in an area WP Bonus yards across, within WP yards, placed as the caster likes, Prone, wholly under the caster's control, simple orders. Until sunrise; ends at once if the caster is killed or Unconscious. +2 SL: SL more | Core p. 256 |
| Reanimate, CN 8 | WP Bonus + SL dead bodies (as Zombies) or skeletons (as Skeletons) in range. Prone, same control, same end. +2 SL: as many again | Core p. 256-257 |
| Vanhel's Call, CN 6 | Int Bonus Undead get a free Move or a free Action now, one choice for all. +2 SL: Int Bonus more | Core p. 257 |
| Manifest Lesser Daemon, CN 8 | One Lesser Daemon at once, within WP Bonus yards, for WP Bonus Rounds. Opposed Channelling (Dhar) against its Willpower: won, it obeys one command to the letter, then vanishes; lost, it attacks at once | Core p. 256 |
| Creeping Menace, CN 6 | Each target is Engaged at once by a swarm of Giant Rats, Giant Spiders or Snakes (the plain profile and the Swarm trait), for WP Bonus Rounds. The caster's Action and a Challenging (+0) Charm Animal Test send one or more at someone else | Core p. 255 |
| Shadowsteed, CN 6 | One steed by the riding horse's rules, until the next sunrise. Out of sunlight it gains eight traits (the item and the page list them). Ride +20 with Arcane Magic (Shadow), else -20. A rider on it at the end falls | Core p. 253-254 |
| Summon Mount, CN 6 | An animal of the land, the GM's choice, not a monster, for WP Bonus hours. The caster rides it on Language (Magick). It fights for them but looks after itself | Winds of Magic, Beasts |
| King of the Wild | One wild animal that fits the land, acting as the caster wishes, for Fel Bonus Rounds | Core p. 227 |
| Howl of the Wolf | One White Wolf (Wolf with Frenzy, Magical and Size (Large)) that fights the caster's enemies for Fel Bonus Rounds | Core p. 227 |
| Overcasting | Spare SL buys from the table, each column once a cast; channelled power never overcasts | Winds of Magic |
| Initiative | Turns go from the highest Initiative down, so creatures of one profile come up together | Core p. 156 |
| Necromancer | The Human profile and Spellcaster (Necromancy). Any creature may take more traits, Skills, Talents or a Career | Core p. 310-311, 327 |
| Who can be raised | Not those laid to rest by Morr's rites | Core p. 327 |

## Decisions

**1. Which spells ("recc").** Everything that calls up a creature, in two builds. Build 1: the nine spells and prayers
in the table, the player's stuck button, the Necromancer sheet. Build 2: the creatures of the Winds of Magic rituals.

**2. Who runs a player's creatures. His words: "the player controls them".** Not the recommended answer (orders in
words, carried out by the DM). The player drags them and makes their attacks. The DM never moves one, attacks with one
or chooses for one: a `> Move:` or `> Attack:` line naming one is refused, as it is for a PC's mount.

**3. Turns ("recc").** A group from one cast acts together at the creature's own Initiative, and its blows are rolled
in one go. Each creature still has its own Move and its own blow.

**4. How many ("recc").** The book's number, and at most one extra batch, because each overcast column is bought once
a cast. What does not fit the area rises on the nearest free squares.

**5. Bodies for Reanimate ("recc").** The dead on the map within range, and any bodies the DM has already described
there. A dead player character can be raised unless given Morr's rites, and the DM warns the table first.

**6. Which creature ("recc").** A player names the daemon their character calls. The DM picks an NPC's daemon, and the
animal for Summon Mount and King of the Wild, whoever cast it.

**7. A daemon that breaks free ("recc").** It attacks its summoner first, then whoever is nearest, until the spell
ends.

**8. The end ("recc").** Code ends the spell at the moment the book gives and tells the DM. Skeletons and Zombies drop
as remains that stay on the map. Daemons, swarms and magical beasts vanish.

**9. Necromancer sheets. His words: "yes when a necromancer is called for".** Made on demand, never ahead of time.

**10. Big groups ("recc").** The player drags the ones they want to move, held to the book's Move limits. One button
makes every creature of the group that is in reach attack the foe the player targets, all blows rolled at once. One
alone can still attack.

**11. Exceptions to player control ("recc").** A daemon gets one command, in the player's words, and the DM plays it
out. A swarm changes target on the player's Charm Animal Test. Everything else is fully the player's.

**12. Outside a fight ("recc").** They follow the caster by themselves. The player can drag any of them or leave them.

**13. The queue ("recc").** At the end, after the builds already waiting for their PC tests.

## The design

**Built differently (12-31).** Files as built: `summon-engine.js` (pure: the table for both builds, the counts, the ends, the
words), `summon.js` (a cast brings them, the control tests, the end), `summon-fight.js` (a group's blows, a swarm's turn,
Vanhel's Call), `group-turn.js` (one turn for a group), `mount-spell.js` (steeds). What the brief left open:
- A player who leaves the game: their group holds its place on its turn, the DM is told, and the fight goes on.
- Control lost: that creature is everyone's foe, also its summoner's side. It is never neutral.
- Vanhel's free Action is one more blow, spent before the group's own.
- Reanimate's dead get up at once: the book puts the wait to the end of the Round only on Raise Dead.
- The rituals' own time, Ingredients and Sacrifice stay the DM's: code brings the creature once the cast has worked.

Taken from the book or the existing code, told to him, not asked: raised undead start Prone and rise at the end of the
Round (at once outside a fight); control tests are rolled in the open, a player's by the player.

### One table, one path (Build 1)

- New `summon-engine.js` (pure: the spell table, the counts, the squares, the ends, the words) and `summon.js` (the
  glue, in the table's Gamemaster window) in malus-narrator. The table holds, for each spell: the creature or how it
  is chosen, the count, when it comes, Prone or not, its side, its control, its duration, what ends it, what it
  leaves. A tenth spell is a new row, not new code.
- Both casts end there: `landOn` in `magic.js` and `applyCast` in `magic-pc.js` call it when the spell is in the
  table, after any dispel. The SL is what the dispel left. The answer line says what came, where, whose side and until
  when, in place of "No scripted effect".
- `needsTarget` asks the table: a spell in it waits for a target only when the book has one (Creeping Menace). The
  gold button then says what it does ("Raise Dead: click where they rise").
- **Where:** a player clicks the middle of the area on the map after the button, refused out of range. An NPC's line
  gains `at <place or token>` (the Scene Maker's place words). Code fills the free squares from the middle out, walls
  and other tokens respected, then the nearest free squares beyond (decision 4). A creature never stands on a taken
  square.
- **Which:** `, bring <creature>` on the NPC's line. A player picks their daemon, or the kind of swarm, on the button
  from the owned sheets the book allows. An animal is the DM's: the cast waits, the digest asks, and
  `> Do: summon animal <caster>, <creature>` brings it. A name with no owned sheet is refused with the ones there are.
- Sheets come through the one import path the module already has for mounts and vehicles, tokens unlinked, so nine
  Skeletons share one sheet and keep their own Wounds. Swarm, Frenzy, Magical and Size are the system's own trait
  items.
- The table state and the DM's roster say who holds what: "Nine Skeletons of <caster>, until sunrise".

### Whose they are

- The side is the caster's. An NPC's come hostile, friendly or neutral as the caster's token is, and the DM plays
  them.
- A player's get their player as Owner for as long as the spell lasts, the way `aboard.js` lends the controls of a
  craft (it writes the old level back, never "inherit").
- **The trap:** some code takes any actor with a player owner for a PC (`common-tongue.js`, `hand.js`, `looks.js`,
  `lights.js`, `fight-offers.js`). A lent creature carries a flag, and one shared test says "summoned, not a PC". The
  build greps every use of `hasPlayerOwner` and `testUserPermission` and settles each one. No Fortune, food, XP,
  wages, loot, corruption or spotlight count for a summoned creature.
- Its player away: it holds its place and defends itself. Nobody else moves it.

### In a fight

- They join the tracker as they rise and act from the next Round (a daemon, a swarm or a beast at its own Initiative
  in the Round it comes, if that has not passed). Fear and Terror start for newcomers through `psych.js`.
- One turn for the group: each creature keeps its own line on the tracker, so Conditions and Round-end losses still
  work, and code takes the whole group's lines as one turn. Their yards are counted from the start of that turn.
- The player's panel shows the group on its turn: how many, how many in reach of the target, **Attack with all**, and
  Done. The DM's line for an NPC's group is `> Attack: the Skeletons of <caster> on <target>`: the same run. Each blow
  is a normal Opposed Test through `fight.js`, told in one digest line for the group. One creature attacks from its
  own sheet.
- When one is attacked, code rolls its best defence at once. Its player gets no window for it.
- `move-limit.js` holds a lent creature to its own Walk and Run in a fight, refused in the player's window as their
  own character's is.
- **Vanhel's Call:** the caster picks Move or Action for all (`, move` or `, action` on an NPC's line). Code gives
  each one that much at once and nothing more, a player's creatures by their player's hand.

### Daemons and swarms

- **The control test** is rolled as the daemon appears: Opposed Channelling (Dhar) against Willpower, a player's owed
  on their gold button. Won: the player's next words to it are its command, the DM plays it to the letter, and
  `> Do: summon done <token>` sends it back. Lost: it turns hostile to everyone, attacks its summoner, then the nearest, and
  the digest says so.
- **A swarm** is placed beside its target and is Engaged with it at once. Code rolls its attacks on that target, on
  its turn. The caster's Action and Charm Animal Test (owed for a player, on the panel) send it at another.

### Steeds and beasts

- Shadowsteed and Summon Mount go through the mounts code (#111): the caster's own mount for as long as it lasts, no
  food, no care, no price. The Ride rules of each spell are added where `mount-fight.js` rolls Ride. The Shadowsteed's
  extra traits go on and off with sunlight. At its end a rider falls by the fall line.
- The beast of King of the Wild and the White Wolf are the player's to move and attack with.

### Raising bodies (Reanimate)

- A body is a token on this map, in range, that is dead and had flesh or bones: not a daemon, a swarm, a spirit or a
  construct. Raised dead that collapsed can be raised again. The nearest come first, up to the number.
- `> Do: summon bodies <N> [skeletons] at <place>` records bodies the DM has already described, before a cast.
  `> Do: summon rites <name>` marks one given Morr's rites.
- The dead token goes off the map the way the module's people do (kept, not deleted), and the Zombie stands up on its
  square, named for who it was.
- A dead player character is never taken silently. The answer names them, the DM warns the table, and
  `> Do: summon raise <name>` does it. Their own sheet is not touched.

### How it ends

- **Sunrise** is the 06:00 the food count uses. The DM Helper's clock pass and a hand on the calendar both end what
  falls due. **Rounds** end with the tracker's Round, or on the game clock outside a fight, as the standing modifiers
  do. **Hours** run on the game clock.
- The caster killed or Unconscious ends Raise Dead and Reanimate, because those two spells say so. The others run to
  their own end.
- `> Do: summon end <caster>[, <spell>]` ends one early (a persistent spell dispelled, the caster letting go).
- Undead: marked dead, left as remains, the player's ownership taken back. The rest: a short look from the effects we
  have, then off the map. Tokens and sheets are put away, never deleted (builds bin).
- **New maps:** they come along beside their caster as led animals do. One the player left stays behind and still ends
  on time, on whichever map it stands.

### A Necromancer when one is called for

- Scene Maker `cast {who: "Necromancer"}` or `"Daemonologist"` with no such actor in the world makes one: Core's
  Human, the Spellcaster trait with that Lore, and the Lore's own spells from the owned items, memorised.
  `spells: [...]` adds Arcane spells of that Lore by name. A name of its own (`as`) as with any cast.
- `career: 1 to 4` adds that level of Core's Witch career (p. 108) the system's own way, for the skills that make a
  real caster. The plain profile has Int 30 and no Language (Magick), so short of a Critical Casting it cannot reach
  CN 8 without channelling first; the answer says what the sheet can reach. The DM picks the level by feel, as for any
  made-up foe.
- Any other Spellcaster Lore works the same way ("Witch", "Chaos Sorcerer"); those two names are only the short forms.

### Build 2: the rituals of Winds of Magic

- The creatures of the Bloody Hidesman, the Jack O' Cinders, the Incarnate Elemental of Death, the Living Swamp,
  Create Construct (Minor Elementals with it), Invocate Daemon and Create Familiar. They are new rows of the same
  table.
- Code starts when the ritual has been cast. Its time, its ingredients and its sacrifice stay as they are now.
- What it adds: the book's control test where the ritual has one (Opposed Willpower against Strength), the
  uncontrolled one attacking the nearest creature, a lifespan in days on the clock (doubled where the book says), and
  no end for a construct or a familiar until it is destroyed.
- A construct and a familiar stay with their maker as a hireling does, and are moved by the maker's player.

## Out of scope

- Playing a familiar as a character, and the choices of building one (its own rules in Winds of Magic).
- New spells, new stat blocks, new art. A creature with no owned sheet is refused, never made up.
- What the law, the witch hunters and the townsfolk do about a necromancer: the DM's story.
- Corruption from daemons and Dhar: the Corruption build (#92) as it stands, called by the DM.
- Flock of Doom, Awakening of the Wood, Screaming Skull and other spells that call up no creature. Produce Small
  Animal: a rabbit in the hand, told in words.
- Practice players' (#100) use of the group button, unless it falls out for free.

## What it touches

- **New:** `summon-engine.js`, `summon.js`, `guide/magic/summoning.md` (an event for a cast in the table), one guide
  row, `tools/test/summon-engine.test.mjs`, `dm-kit/build-test/magic/test-summoning.mjs`.
- **Changed:** `magic-engine.js`, `magic.js`, `magic-pc.js`, `do.js` with its options list, `scene-maker.js` (the
  sheet maker), `combat.js` and `round-end.js` (joining, one turn, the end of a Round), `fight-attack.js` and
  `fight-offers.js` (the group's run, defences by code), `move-limit.js`, `mount.js` and `mount-fight.js`, `npc.js`
  and `routines.js` (following), the shared PC test in `party.js`, and `common-tongue.js`, `hand.js`, `looks.js`,
  `lights.js`.
- **Shares** the fights, `panel.js`, `combat.js`, `scene-maker.js` and `do.js` with builds that wait for their PC
  tests. It starts from main once those are on it. The magic files are also changed on `claude/project-thread-cfm96h`.

### To read in Foundry before coding (the PC step's probe)

1. How the system fills the `other` overcast column of Raise Dead and Reanimate, and what it costs with Winds of Magic
   overcasting on.
2. Whether an unlinked token's own sheet can be lent to a player and taken back without an error, for nine at once.
3. What adding a career level to an NPC does in WFRP4e 10.1.2 without opening a window.
4. Whether the system does anything of its own at 0 Wounds for Unstable and Daemonic.

## How to check it worked

**In the cloud:** the engine's tests (each row's count at several SL, channelled and not, one extra batch at most; the
squares, with overflow; the ends by Round, hour and sunrise; the refusals), the magic mocks for an NPC's and a
player's cast, the code checker.

**On the PC, on sandbox copies, no player in, music silent:**

1. An NPC's Raise Dead in a fight: the right number, Prone, at the end of the Round, on its side, one turn for the
   group, one digest line for its blows. The caster falls: all collapse at once and stay as remains.
2. A player's Raise Dead from the player window: the button asks for a place, not a target. They drag one, are refused
   past its Run, attack with all in reach, and attack with one. The DM's `> Move:` of one is refused.
3. A creature lent to a player shows in no PC list: no strip, no food, no token look, no Fortune offer.
4. Reanimate over three dead tokens and two described bodies, one given Morr's rites: the right ones rise. A dead PC's
   copy is named, not raised, until the DM's line.
5. Manifest Lesser Daemon won and lost: the one command, then gone; or hostile, on its summoner.
6. Creeping Menace: Engaged at once, the Charm Animal Test moves it, gone when its Rounds end.
7. Shadowsteed ridden past 06:00: gone, and the rider falls. Summon Mount waits for the DM's animal.
8. The clock passed over a sunrise with the caster on another map: all of it ends, on every map.
9. `cast {who: "Necromancer"}` at career 3: the sheet by the book, its spells on it, and `> Cast:` accepts them.
10. The Sandbox check still passes, and the campaign's characters are unchanged.

**What the PC test showed (12-31, seven runs, 3:50 to 5:00 AM ET).** `test-summoning.mjs` 61 checks, `test-rituals.mjs` 31, the ten
older tests they touch 437, the Sandbox check all green. The four things to read in Foundry:

1. The system fills Raise Dead's and Reanimate's own column ("Skeletons") by itself and spends nothing on it: the extra batch is
   code's count from the spare SL. Casting (Dhar) with Winds of Magic on doubles the spare SL, as that book has it.
2. A creature's sheet is lent and taken back without an error, six at once.
3. A career level goes on an NPC without a window.
4. At 0 Wounds the system marks a daemon Dead by itself and does no more.

Faults it found, mended: the owned Giant Rat's sheet carries the Swarm Trait switched off, so the swarm came without it (its
five times the Wounds with it); a Swarm now tests no Fear and frightens nobody by its Size (Core p. 342); undead fell one after
the other when their caster did; and after one of a group struck, the line named another of the same group as next, where it
says now that the turn is the group's still. One older fault came up beside them: a Fear overcome was not remembered for the
encounter (`psych.js` kept it under a name with a dot in it, which Foundry splits), since #91; mended here.

**His own look** goes on `project-files/playtest/sandbox-night.md`: a player's ten Skeletons in one fight, and whether
a turn with them is quick enough.
