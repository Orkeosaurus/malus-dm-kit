# Brief: effects you can see (hits, misses, blood, spells)

Status: Build 1 PASSED and LIVE (b04882e, 2026-11-23). **Build 2 PASSED and LIVE at 812e90f
(2026-11-28)** (thread "Build effects Build 2", Dustin's "work on the open ones" and "go"; first push
b305267, whose PC run found four things, fixed at 812e90f: see "Build 2, after the first PC run"
below). Second PC run, with the Gamemaster window covered the whole time: probe 13 PASS, test-magic
424 PASS, test-effects 124 PASS, no FAIL; Hysh reads white and Ulgu grey on screen. Dustin answered "okay reccomended to all" to the six questions of round 1
on 2026-11-23, 12:58 AM ET, so every recommended answer under "Decisions" is his decision: do not
re-ask. Spec issue: #50.
Thread: "Design effects you can see" (design, Fable, 2026-11-23).
Asked by Dustin 2026-11-23: "start work on effects you can see", idea 7 of the fifteen offered on
2026-11-21 ("Hits and spells you can see"). He also asked "are these effects made by claude": no,
every effect is a ready-made JB2A animation already on his PC; code only picks which one and when.
Build: an Opus cloud thread, then the PC step (workflow rules 1, 5, 8 and 9). Two builds.

## Goal

A fight on the map looks like a fight. Every attack shows a swing or a shot; a blow that lands
shows an impact; a blow that takes Wounds shows a little blood; a Critical Wound shows more and
shakes the screen. A miss looks like a miss. Later (Build 2) a spell shows a circle in the colour
of its Wind, a prayer a soft light, a miscast something ugly, and the DM can call one of about ten
named effects outside a fight.

No generated art, no new module, no sound. Generic: nothing in the code or the data knows a
campaign, a place, a PC, a player or a weapon by its book name. It costs no DM turn and adds no
wait to a fight.

## What is already there (read from the PC on 2026-11-23, files only, nothing changed)

- **Sequencer 4.3.0** (`sequencer`, verified Foundry 14), switched on. It plays an effect on every
  screen from one call. By its own typings an effect is hidden by walls unless `.xray()` is called,
  `.missed()` makes a swing or a projectile miss its target, `.canvasPan().shake()` shakes the
  view, `.forUsers()` limits who sees it, `Sequencer.Database.entryExists(key)` says whether an
  animation name exists.
- **JB2A free** (`JB2A_DnD5e` 0.9.4), switched on. Its database is in
  `modules/JB2A_DnD5e/scripts/jb2a_sequencer.js`; all 1,710 of its animation names are listed in
  `project-files/briefs/effects-jb2a-free-keys.txt` (read without running the file). What matters
  here:
  - melee swings: `jb2a.sword.melee.01.white`, `shortsword`, `greatsword`, `dagger.melee.02.white`,
    `rapier`, `scimitar`, `falchion`, `mace`, `club`, `greatclub`, `hammer`, `warhammer`, `maul`,
    `handaxe`, `greataxe`, `spear`, `halberd`, `glaive`, `quarterstaff`, and under
    `jb2a.melee_attack.*`: flail, battleaxe, sickle, scythe
  - natural attacks: `jb2a.bite.*`, `jb2a.claws.*`, `jb2a.melee_generic.creature_attack.{claw,fist,pincer}.*`,
    `jb2a.unarmed_strike.physical.*`, `jb2a.melee_generic.slash.*`
  - shots (each in 05, 15, 30, 60 and 90 ft lengths): `jb2a.arrow.physical.*`, `jb2a.bolt.physical.orange`,
    `jb2a.bullet.01.orange`, `jb2a.dagger.throw.01.white`, `jb2a.boulder.toss.*`,
    `jb2a.throwable.throw.{bomb,flask}.*`, `jb2a.throwable.launch.cannon_ball.*`
  - the rest: `jb2a.impact.001` to `012` and more, `jb2a.liquid.splash02.red` and
    `jb2a.liquid.splash_side02.red` (the blood), `jb2a.muzzle_flash.single.01.yellow`,
    `jb2a.smoke.puff.*`, `jb2a.explosion.*`, `jb2a.flames.*`, `jb2a.static_electricity.*`,
    `jb2a.lightning_strike.blue`, `jb2a.falling_rocks.*`, `jb2a.water_splash.*`,
    `jb2a.healing_generic.*`, `jb2a.bless.*`, `jb2a.sacred_flame.*`, and spell circles
    `jb2a.magic_signs.circle.02.<school>.{intro,loop,outro,complete}.<colour>` in blue, dark blue,
    yellow, dark yellow, pink, red, purple and green (each with a dark twin)
  - it has no javelin, throwing axe, sling stone, whip or net, and no sound
- **Automated Animations 8.0.6** (`autoanimations`, Foundry 14 only), switched on since the module
  batch of 2026-11-16, with nothing ever set up: the world's settings hold no entry of its own. Its
  code plays on the WFRP4e hooks `wfrp4e:rollWeaponTest`, `rollTraitTest`, `rollCastTest`,
  `rollPrayerTest` and `rollTest`, in the window of whoever rolled, at the roll, so before the
  opposed result exists. It matches by item name against a list of D&D labels (sword, dagger, bow,
  crossbow, mace, spear, greataxe, bite, claw, fireball and so on).
- **Token Magic FX 0.8.4** and **Dice So Nice 6.4.5** are on and are not part of this.
- **The fight engine** (`malus-narrator/fight.js`, issue #32, live since 2026-11-23) resolves every
  attack in the table GM's window and knows, when `settle()` finishes: attacker and defender,
  the weapon or trait, melee or ranged, who won, whether there was a defence and with what, the hit
  location, the Wounds lost, each Critical Wound, a fumble, and a defender put down. It already
  calls one hook there, `malusMeleeResolved`, for the NPC movement build.
- **WFRP4e 10.1.2** has these weapon groups (`game.wfrp4e.config.weaponGroups`): basic, cavalry,
  fencing, brawling, flail, parry, polearm, twohanded (melee); blackpowder, bow, crossbow,
  entangling, engineering, explosives, sling, throwing, vehicle (ranged). Its magic lores
  (`config.magicLores`) start petty, beasts, death, fire, heavens, metal, life, light, shadow,
  hedgecraft, witchcraft, daemonology. A cast test carries `result.castOutcome`, `result.minormis`
  and `result.majormis`; a prayer test carries `result.outcome` and `result.wrath`.
- The system can play its own weapon sounds from a folder (`soundPath` setting). Not used, not
  touched here.
- Dead and defeated NPC tokens already turn into a bloodsplat (Monk's Bloodsplats, DM guide
  "Foundry tools"). That stays as it is.

## Decisions

Dustin's, 2026-11-23 ("okay reccomended to all"; do not re-ask):

1. **What gets an effect: two builds.** Build 1 is fights: a swing or a shot for every attack, an
   impact when it lands, a small red splash only when Wounds are lost, a bigger one on a Critical
   Wound. Build 2 is magic: a circle under the caster in the colour of their Wind on a successful
   cast, a soft light for a prayer, something ugly for a miscast.
2. **Our own code plays them**, because only the fight engine knows a hit from a miss. It picks by
   WFRP weapon group and by words in the item's name, so it works for any weapon in any campaign.
   Automated Animations is switched off and stays installed, so nothing plays twice.
3. **Screen shake** only on a Critical Wound and on a blackpowder shot. Every player has their own
   switch for shake and for all effects.
4. **Hidden things stay hidden.** No effect is ever drawn at a hidden token, and a player sees an
   effect only where their PC could see it.
5. **Effects outside a fight: yes, in Build 2.** A short list of about ten the DM calls by name
   (fire, smoke, an explosion, a flash and the like), used lightly under the guide's existing "one
   effect per beat" rule.
6. **No sounds.** Easy to add later if he asks.

Told to him as mine to decide, no objection:

7. Effects never slow a fight: they play alongside and nothing waits for them.
8. Tokens that die still turn into bloodsplats as now.
9. Only Ablaze shows as a lasting effect on a token (Build 2).

Mine, made while writing this brief (the build may change one with a reason in "Choices made in the
build"):

10. **An attack's effect plays once, when the result is final.** One sequence at the end of
    `settle()`: swing or shot, then impact, then blood. Nothing is shown at the roll, so the screen
    never shows a hit that a Fortune reroll then turns into a miss. When a PC holds a reroll for
    15 or 30 seconds, the blow lands on screen when they take it or the time runs out.
11. **With the fight engine off, attacks show nothing.** The engine is the only source of the
    truth about a hit.
12. **The data is a table, not code**: `effects-data.js` maps name words, weapon groups, trait
    names, lores and effect names to JB2A database names. A new weapon or lore is a line of data.
13. **The nearest fit, never nothing odd.** A weapon with no match in the free pack uses the
    nearest plain one (a sling stone flies as the small boulder, a javelin or throwing axe as the
    thrown dagger, a whip as the plain slash). Entangling and vehicle weapons show only the impact.
14. **Sequencer's database names, never file paths**, so a JB2A update that moves files breaks
    nothing, and the probe can ask Sequencer whether each name exists.

## Design

### Build 1: fights

#### 1. One hook in the fight engine (`malus-narrator/fight.js`, a few lines)

At the end of `settle()`, after the Wounds, the Critical Wounds and `atZero` are done and before
or beside `tellDM`, the engine calls `Hooks.callAll("malusFightSettled", info)` inside a try, as
`meleeResolved` does. Nothing is awaited. `info`:

```
{ handlerId, sceneId,
  attacker: {tokenId, hidden}, defender: {tokenId, hidden},
  item: {name, type: "weapon" | "trait", group, ranged},      // group: system.weaponGroup.value, "" for a trait
  winner: "attacker" | "defender",
  defence: "" | "melee" | "dodge" | "other",                 // what the defender rolled, "" when unopposed
  wounds: N,                                                 // Wounds the defender lost, 0 when none
  crits: [{on: "defender" | "attacker", death: bool}],       // Critical Wounds this attack caused
  fumble: bool, down: bool }                                 // down: the defender ended at 0 Wounds or dead
```

A `> Damage:` line (`namedDamage`, harm with no attack: a fall, a fire) calls the same hook with
`item: null`, so the token shows blood when Wounds are lost and nothing else.

The fight's own behaviour does not change: same numbers, same line to the DM, same timing.

#### 2. The effects player (new: `malus-narrator/effects.js`, loaded by `narrator.js` like its neighbours)

Pure parts, exported and tested in the cloud:

- `pickAttack(item, data)`: the animation for a weapon or trait. First the trait's name (bite;
  claw or talon; fist; pincer; anything else is the plain slash). Then words in the item's name,
  first match in the table's order (dagger or knife; rapier or foil; great axe; halberd; spear,
  pike or lance; staff; flail; warhammer; hammer or pick; mace, club or cudgel; axe; great sword or
  zweihander; sword; shield; longbow, shortbow or bow; crossbow; pistol, handgun, blunderbuss or
  rifle; sling; javelin, dart, throwing; bomb; and so on). Then the weapon group (basic: sword;
  cavalry: spear; fencing: rapier; brawling: unarmed strike; flail: flail; parry: dagger; polearm:
  halberd; twohanded: greatsword; blackpowder and engineering: bullet with muzzle flash and smoke;
  bow: arrow; crossbow: bolt; explosives: thrown bomb with an explosion; sling: small boulder;
  throwing: thrown dagger; entangling and vehicle: none). The words are matched whole and lower
  case. The table lives in `effects-data.js`.
- `planFor(info, data)`: the pieces to play, in order, from the hook's `info`:
  - melee, attacker won: swing, impact at the defender; `wounds > 0` adds the red splash, turned
    away from the attacker (`splash_side02`); a Critical Wound on the defender uses the larger
    splash and adds the shake.
  - melee, defender won: the swing with `missed`; when `defence` is "melee" a small spark at the
    defender (a parry), otherwise nothing more.
  - ranged: blackpowder and engineering add the muzzle flash, a smoke puff and the shake at the
    shooter; then the projectile, `missed` when the defender won; on a hit the impact, and blood
    and Critical as for melee. Explosives end in the explosion where they land.
  - a Critical Wound on the attacker (the defender's double, Core p. 160): the splash at the
    attacker.
  - `item: null`: the splash at the token when `wounds > 0`, nothing otherwise.
  - a fumble adds nothing. `down` adds nothing (the bloodsplat is Monk's).
  - **hidden**: every piece that sits at, starts at or ends at a hidden token is dropped. A hidden
    archer's arrow is not drawn; the impact and the blood on a visible target still are. A hidden
    defender shows nothing at all.
- `build(plan, tokens, Sequence)`: turns the plan into one Sequencer sequence. It never calls
  `.xray()`, `.screenSpace()` or `.aboveLighting()`, so walls and darkness hide an effect as they
  hide a token. The projectile picks its length by distance, which Sequencer does itself for
  names that end in a range (`.stretchTo(target)`). Shake is its own section, limited with
  `.forUsers()` to the users who have not switched shake off.

Running parts:

- On the table GM's client only (the same "engine" test as `fight.js`), `malusFightSettled` runs
  `planFor`, `build` and `.play()`, in a try, with nothing awaited. One attack, one sequence.
- The settings: world "Fight effects" (on by default); client "Show effects on my screen" and
  client "Shake my screen on a Critical Wound and a gunshot" (both on by default, each player's
  own, like "Mute my options note" in `options.js`). The GM's client cannot read another client's
  settings, so each window writes its two switches to a flag on its own user
  (`flags.malus-narrator.effects = {off, noShake}`) at "ready" and when a switch changes, and the
  player reads `game.users` to build `.forUsers()`. If the probe finds that Sequencer's own
  per-client effects switch already does the first of the two, use it and keep only the shake
  switch.
- At `combatStart` (and when a token joins a fight) it preloads the files that fight's weapons
  will use with Sequencer's preloader, so the first swing is not late.
- `globalThis.MalusEffects = { last, play(info), names() }` for the PC test: `last` is the plan of
  the newest sequence played, with the time it took to start.

Sizes: the build sets each piece's size from the token's size on a gridless map at 2 yards per
100 px, and the PC step looks at a swing between two human-sized tokens and between a large
creature and a human.

#### 3. Automated Animations is switched off

A one-off change by a script on the hidden Claude login (a module switch, so World CLI cannot do
it; the script's header says so): after a world backup, set `autoanimations` to off in the world's
module list, and reload. The module stays installed. The probe first writes down whether it has
ever had anything set up and whether any animation plays today for a weapon test, for the record.
If Dustin later wants it back, it and this build's "Fight effects" switch must not both be on.

#### 4. What the DM is told (`dm-kit/CLAUDE.md`, two short lines; keep the guide no longer than needed)

In "Combat", beside the fights-by-code lines: hits, misses and blood are shown on the map by code;
never describe an animation, never ask for one for an attack, and the story still tells the blow
in words.

### Build 2: magic, the DM's named effects, Ablaze

#### 5. Spells and prayers

The table GM's client reads each new chat message that carries a cast test or a prayer test (the
build's probe confirms the fields on a real cast in the sandbox, as the fights probe did):

- a successful cast: a circle under the caster for about three seconds, below the tokens, in the
  colour of the spell's lore. The table (in `effects-data.js`, by `spell.system.lore.value`):
  fire: red; heavens: blue; metal: yellow; beasts: dark yellow; life: green; light: the pale blue
  circle (the pack has no white); death: purple; shadow: dark purple; petty and hedgecraft: the
  small plain cast (`jb2a.cast_generic.*`); witchcraft, daemonology, necromancy and any Chaos or
  unknown lore: dark green. **Check each Wind's colour against Core's magic chapter in the book
  library before fixing the table**; the colours come from the book, not from memory.
- a miscast (`minormis` or `majormis`): crackling at the caster (`jb2a.static_electricity.*`), and
  for a major one the explosion as well. No shake (decision 3).
- a failed cast with no miscast: nothing.
- a successful prayer: the soft light at the one praying (`jb2a.bless.*`); Wrath of the Gods
  (`result.wrath`): the lightning strike at them.
- a spell or prayer with targets adds a small impact in the lore's colour at each visible target.
  Damage a spell does is not this build's: when the fight engine settles it as an attack, the
  blood comes from Build 1.
- A caster who is a hidden token shows nothing.

#### 6. Effects the DM calls by name

A new action on the "DM Tools" macro (`foundry-macros/dm-tools.js`):
`{action: "effect", name: "<name>", at: "<token name>" | "x,y", to?: "<token name>" | "x,y"}`. It
calls `MalusEffects.named(...)` and answers in one line. About ten names, each one JB2A animation
from the table: fire, smoke, explosion, flash, lightning, sparks, rockfall, splash, blood, glow.
`names()` lists them, and an unknown name answers with the list.

- `at` a hidden token is refused with one line ("that token is hidden: reveal it first, or give a
  spot"), and so is a name the table does not have.
- It never moves, hurts or changes anything: it is a picture. Harm is a `> Damage:` line.
- One row in the guide's "Foundry tools" table, under the rule already there ("one effect per
  beat, never as a substitute for narration, and never to speak or act for a PC").

#### 7. Ablaze

While a visible token has the Ablaze Condition, a small looping flame is attached to it
(`jb2a.flames.*`, `.attachTo(token)`, `.persist()`, named by the token's id). It ends when the
Condition goes, when the token is hidden or deleted, and when the scene's fight ends with the
token no longer Ablaze. At "ready" the GM's client ends any such flame whose token is no longer
Ablaze, so none is left burning after a crash.

## Usage

None in a fight: Build 1 adds no DM turn, no model call and two short lines to the guide. Build 2
adds one table row to the guide and one cheap macro call when the DM chooses to use an effect.

## Meets other designs

- **Fights by code (#32, live) and the fight desk (#33)**: Build 1 adds one hook call to
  `fight.js` and changes nothing else in it. The thread "Build the Haiku usage cuts" holds
  `fight.js`, `combat.js`, `bridge.py` and `panel.js` until its PC steps are done: Build 1 starts
  after it lets `fight.js` go. Build 1 touches no `bridge.py`, `panel.js` or `combat.js`.
- **NPC state and movement (#24)** hangs on `malusMeleeResolved`. That hook stays as it is;
  `malusFightSettled` is a second one beside it.
- **DM in normal chat (#25), session opening (#27), handouts (#28)**: no shared code. Build 2 and
  each of them add lines to `dm-kit/CLAUDE.md`: one build at a time in that file.
- **Lights that burn down** (thread "Design lights that burn down", design started 2026-11-23):
  torch and lantern light is that design's. Ablaze's flame here adds no light source.
- **The sandbox**: effects work the same on sandbox and campaign scenes; nothing is written to
  either. A sandbox reset needs to do nothing for Build 1; for Build 2 it ends any Ablaze flame on
  a sandbox scene.
- **The trailer** (`project-files/trailer/trailer-plan.md`, filmed in the sandbox): if Build 1 has
  passed before the fight shots are filmed, they will show it. It waits for nothing here.

## Out of scope

- Sounds of any kind, the system's own `soundPath` sounds included.
- Generated art, JB2A's paid pack, any new module.
- Token Magic FX filters, and lasting effects for any Condition but Ablaze.
- Effects for skill tests, Fear, Corruption, Fortune or Fate.
- Spell templates and areas of effect drawn on the map.
- Changing what a fight does, what the DM is told about it, or how long it takes.
- Effects placed by room name (that waits for token placement, #2).

## Touches

Build 1:
- new `dm-kit/voice/foundry-module/malus-narrator/effects.js` and `effects-data.js`
- `malus-narrator/fight.js` (the hook call in `settle()` and in `namedDamage`), `narrator.js`
  (one import line and the settings)
- new `tools/test/effects.test.mjs`
- new `dm-kit/build-test/effects/` (`probe.mjs`, `test-effects.mjs`, `switch-off-aa.mjs`)
- `dm-kit/CLAUDE.md` (two lines in "Combat")
- the world: the module list (Automated Animations off), after a backup

Build 2:
- `effects.js`, `effects-data.js`, `tools/test/effects.test.mjs`, `dm-kit/build-test/effects/`
- `foundry-macros/dm-tools.js` and `foundry-macros/macros.json` (the `effect` action; loaded with
  `tools\deploy.ps1`)
- `dm-kit/CLAUDE.md` (one row in "Foundry tools")
- `dm-kit/hand/do.json` (the `effect` action as a `> Do:` line; added in the build, see its choices)

## How to check it worked

In the cloud, before the push:
- `node --test tools/test/effects.test.mjs`:
  - every weapon group the system has gets a pick or a stated "none"; made-up names ("Notched
    Hand Axe", "Elf Bow", "Hochland Long Rifle", "Dagger", a "Bite" trait, a "Weapon" trait) get
    the expected one; a name with no word in the table falls back to its group
  - every database name in `effects-data.js` is in `project-files/briefs/effects-jb2a-free-keys.txt`
  - `planFor`: a miss has a missed swing and no impact; a parry has the spark; a hit with no
    Wounds has an impact and no blood; a hit with Wounds has blood; a Critical has the large
    splash and the shake; blackpowder has flash, smoke and shake; `item: null` with Wounds is
    blood only
  - hidden attacker: no swing, no projectile, the visible defender's impact and blood stay;
    hidden defender: nothing
  - `build` against a mock Sequence: one sequence per plan; never `xray`, `screenSpace` or
    `aboveLighting`; the shake section is limited to the users who allow it
- Build 2, in the same file: `magicFacts` reads a cast, a channelling and a prayer card (the
  set-aside targets, a sheet roll with no token, an ingredient that took the miscast); every lore
  the system has gets one of the table's looks, plural and case aside; the colours are the books';
  `planMagic`: a cast's circle or plain cast and a mark per target, the filters on Hysh and Ulgu,
  a minor miscast's crackle, a major's crackle and blast, a channelling's miscast, a prayer's
  light and the Wrath's lightning, a hidden caster nothing, a hidden target no mark; `viewers` for
  a public, whispered and blind card; `ablazeChanges`; the ten names, a spot in yards, a line and
  the refusals; `build` with a circle, a kept flame and a spot; the glue with a fake Foundry
  (`playMagic`, `namedHere`, `syncAblaze`) and the DM Tools macro's `effect` action.
- `node --test tools/test/fight.test.mjs` still passes; `node --check` on each changed script.

On the PC (the PC step, Foundry open, no player in the game, in the sandbox):
1. Probe (read only): Sequencer's version; `Sequencer.Database.entryExists` is true for every name
   in `effects-data.js`; the system's weapon groups equal the table's; whether Automated
   Animations has anything set up and whether Sequencer has its own per-client switch. Write the
   answers under "What the probe found".
2. After a backup, Automated Animations is off and the world loads with no new console error.
3. A quiet test fight with set dice (as `fight-engine/test-fight.mjs`): a melee hit with Wounds,
   a melee miss, a parry, a bow hit, a bow miss, a blackpowder shot, a Critical Wound.
   `MalusEffects.last` shows the expected pieces for each, exactly one sequence per attack, and no
   console error.
4. A hidden attacker and then a hidden defender: no piece at the hidden token.
5. Time: from the opposed result to the DM's `[Fight ...]` line is no longer with "Fight effects"
   on than off (within 100 ms over five attacks), and `play-fight.mjs` still passes with its
   requests per fight turn unchanged.
6. "Fight effects" off: nothing plays. The fight engine off: nothing plays.
7. A screenshot of the map taken by the test in the middle of a swing and of a splash, read by
   the build thread: the swing reaches from attacker to target and the sizes are sane for a
   human-sized pair and for a large creature against a human.
8. Build 2: a successful cast per lore shows its circle; a miscast the crackle; a prayer the
   light; `effect` plays each of the ten names, refuses a hidden token and an unknown name; an
   Ablaze token burns and stops when the Condition goes, and none is left after a reload.
   After deploy.ps1 (it loads the DM Tools macro) and reload-gm.mjs: `probe.mjs` first (its
   Build 2 lines), then `node dm-kit/build-test/effects/test-magic.mjs` (checks 8a to 8k, written
   in its header; `--no-shots` skips the pixel counts, `--no-reload` asks for the load's clean-up
   in place of reloading the engine's window, `--keep` skips the sandbox reset). It reloads the
   engine's window once itself, through reload-lib.mjs, for 8j.

Last, and only real play can prove it: Dustin and one player look at a fight at the next sandbox
night (do the effects fit, are they too much, does a player behind a wall see nothing). That goes
on a `ready-for-human` issue when Build 1 has passed.

## Choices made in the build

Build 1 (2026-11-23, thread "start 50"):
- **The hook fires in three places, not two.** `settle()` and `namedDamage` as the brief says, and
  `onFailedShot` too: a failed ranged roll has no opposed test and never reaches `settle()`, so a
  bow miss would show nothing. There it says `winner: "defender"`, `defence: ""`, and the key is
  the attack message's id (`messageId`), as `settle()` has `handlerId`. The info is made by a pure
  `settledInfo()` in `fight.js` (tested in `fight.test.mjs`), and `defenceKind()` reads what the
  defender rolled: a melee weapon or trait, a shield or a Melee skill rolled from the sheet is
  "melee", the Dodge skill "dodge", anything else "other". The hook is handed a function that
  makes the facts, inside its try, so a fact that cannot be read costs the effect, never the line.
- **Hidden hides the direction too.** A splash is turned away from the attacker only when the
  attacker is seen; with a hidden attacker it falls at a random angle, so it never points at them.
  The gun's flash, smoke and shake belong to the shooter and go with them.
- **A missed bomb lands beside the target**, one token's width away at a random angle, and the
  explosion goes off there. Sequencer's `missed()` would put the explosion nowhere near it.
- **A parried or shield-blocked shot sparks too** (a ranged attack defended with "melee").
- **An explosive's hit is the explosion**, in place of the impact (it is the bomb's impact). A
  miss explodes beside the target, as above.
- **A Critical Wound from a `> Damage:` line** (a fall that breaks a leg) plays the large splash and
  the shake, as every Critical Wound does by decision 3, and not only the small splash.
- **Name words come before the group, as the brief orders them**, so a whip in the entangling group
  is the plain slash, and a vehicle-group weapon whose name says cannon, mortar or bombard shows the
  cannonball with its shake. A vehicle or entangling weapon with no word in its name shows only
  the impact.
- **Bite and claws play on the target** (the JB2A pieces are made that way); every other melee
  attack is a swing from the attacker to the target.
- **Fallbacks.** A trait with no word in the table: the plain slash in melee, the arrow at range;
  breath, spit and web show only the impact. A weapon with no word and no group: the sword in
  melee, the arrow at range.
- **Our own two switches, not Sequencer's.** Sequencer's per-client switch hides every Sequencer
  effect, the Scene Maker's moving fire pits included, not only the fight's. The probe still
  writes down whether Sequencer has one.
- **Nothing plays when the Gamemaster window is on another scene** than the fight (the plays
  list says "this window shows another scene"): the tokens it would draw at are not on its canvas.
  At the table the GM window follows the players' scene, so this only shows when Dustin looks
  elsewhere mid-fight.
- **Never in the fight's way.** The hook only starts a timer (`setTimeout 0`), so `settle()`
  returns before anything is built; Sequencer plays it for everyone from the table GM's window.
- **A rerolled result plays again.** Fortune makes a new result, which the engine settles again,
  so the new swing shows; the first one has long finished by then.
- **Sizes.** Swings and shots take their length from Sequencer (`stretchTo` on the JB2A ranged
  entries); impact, spark, splash and explosion are scaled to the token (`scaleToObject`, the
  factor in `effects-data.js`), so a large creature gets a larger splash. Overlaps are set in the
  table too (`TIMING`): the impact lands as the swing arrives.
- **Preloading** happens when a fight starts, at each new round and when a combatant joins: the
  files for the equipped weapons and damaging traits of everyone in it, each file once per window
  load.
- **The PC test's channel.** `MalusEffects.ask("state" | "reset" | "play")` goes over the module
  socket to the table GM's window, as `MalusFight.ask` does, and answers GM logins only.
  `MalusEffects.plays` keeps the last 40 plans with their users and the time each took to start.
- **Automated Animations left on is warned about** in the console at load, and the "Fight
  effects" setting's hint says the two must not both be on.

### What the probe found

First PC step, 2026-11-23 09:18 to 09:40 UTC, at 3e212d4:
- Foundry 14.370, WFRP4e 10.1.2. Sequencer 4.3.0, JB2A free 0.9.4 and Token Magic FX 0.8.4 are on.
  Every one of the 44 database names in `effects-data.js` is in Sequencer's database, every call
  the effects make is there, and so is the preloader.
- **The system has 18 weapon groups, not 17:** `catapult` as well (it comes with the premium
  modules). The table now gives it the boulder.
- **Automated Animations 8.0.6 was never set up.** It had no world settings, no auto-recognition
  labels and no items with an animation of their own, so it would have played nothing for the
  sandbox copies' or a Core Human's weapons. `switch-off-aa.mjs` switched it off and kept it
  installed, after a world backup (`Backups\malus-world-change\malus-20261123-091821`). The
  world loads with no new console error: 87 errors on the load before, all old, and 54 after.
- **Sequencer has its own per-client "Enable Effects"** (`effectsEnabled`). We keep our own
  switch, as recorded above.
- The Malus settings start on. Each user's switches reach their flag once their window has
  loaded the module (Claude and Gamemaster had them; the players' logins had not loaded it yet).
- The weapons looked at: the copies' Dagger plays the dagger, Gundrik's Hand Weapon the sword, and
  the Core Human's "Weapon" trait the sword. The probe's line passed the Human's "Ranged (50)"
  trait in as a melee weapon (sword); it now passes each item as the hook carries it, so a
  ranged trait is the arrow.

Later PC steps, 2026-11-23 (steps 2 to 4, up to cd3b037):
- Every check of the plans passed by step 3 (hit, miss, parry, bow, pistol with flash, smoke and
  shake, Critical, hidden attacker and defender, both switches, no console error, 244 ms with the
  effects on against 269 off), but **the screenshots showed the blood and never the swing or the
  impact.** Sequencer said each one was shown and playing.
- **The cause (draw-probe.mjs, step 4): the tokens were drawn over the effects.** Every token's
  art was drawn at elevation 1 while its document said 0. Sequencer takes the height from the
  document, so the effects sat at 0, under the tokens, and only the parts beyond a token showed.
  With every token hidden the swing put 16,690 px on the map against 4,494; with `.elevation(1)` it
  put 17,513. `.sortLayer(900)` and `.xray()` changed nothing, and the vision mask hid nothing.
  After Foundry was restarted (step 5) the art was at 0 again; why it was at 1 is not known.
- **The fix:** `build()` gives every piece the height the two tokens' art is drawn at
  (`drawnHeight`, the higher of the two meshes), absolute. Sequencer's layer for effects (800) is
  above the tokens' (700) at one height.
- **Check 7 now judges itself:** `fx-lib.mjs` draws the map twice in one instant, with and without
  one effect, and counts the pixels that differ. Each piece the engine planned must put pixels on
  the map, as many as with the tokens hidden (half at least), the swing must reach the one
  attacked, and a splash must sit on it at a sane size. Screenshots stay for a person.
- The pistol threw "reading 'corruption'" in the engine's window only while it was unloaded (step
  1); loaded, it never did. The stack did not cross from the engine's window, so where it is
  thrown is still open (the Haiku usage cuts thread has it).
- **Step 5, 2026-11-23 from 10:30 UTC, at b04882e: PASSED.** test-effects 115 PASS and
  test-fight 58 PASS, no FAIL. Every piece drew over the tokens: the human pair's dagger 5,587 px
  of 6,146 with the tokens hidden, the impact 7,308 px (0.70 x the token), the blood 7,219 px
  (0.85 x); the Ogre's slash 19,099 px, its impact 5,880 px, the Critical's splash 22,551 px (1.35
  x). Each piece played 1 to 42 ms after the engine's hook; a hit took 355 ms with the effects on
  and 351 ms off. The engine's window was Dustin's Gamemaster window, reopened after the push.

### Build 2 (2026-11-27, thread "Build effects Build 2")

- **The colours are the books'** (Core pp. 230 to 232, then Winds of Magic, on Dustin's word "you
  might want to consult the winds of magic book"): Aqshy red, Azyr blue, Chamon gold, Ghur amber,
  Ghyran green, Hysh white, Shyish purple, Ulgu grey. **Ulgu is grey, not the dark purple the
  brief had.** The free pack has no white or grey circle, so Hysh is the blue circle and Ulgu the
  dark purple one with Sequencer's ColorMatrix filter taking the colour out (`FILTERS` in
  `effects-data.js`: white brightened, grey kept dark). Each Wind's own mark at a target is in the
  table too; each entry names its Wind (`wind`), for the reader.
- **Lores with no Wind of their own.** Petty magic and hedgecraft show the small plain cast. An
  Arcane spell (no lore on the spell) takes the Wind of the caster's "Arcane Magic" talent (the
  words in brackets in its name: a lore, "Lore of" a lore, or a Wind's own name such as "Aqshy");
  with none, or only "Any" or "Arcane Lore", it is the plain cast.
  Witchcraft, daemonology, necromancy, the Chaos lores and any lore a later book adds are Dhar's
  dark green.
- **Miscasts on a channelling too**, not only on a cast. A catastrophic one shows as a major one
  (the crackle and the blast). One an ingredient took (the system's `nullminormis` and the rest)
  shows nothing.
- **Nothing for nothing.** A failed cast with no miscast and an unheard prayer with no Wrath play
  nothing and leave no record. A fumbled prayer shows the Wrath's lightning alone; a prayer heard
  by a sinner shows the light and the lightning.
- **Who sees it is who may read the card.** A public card: everyone with effects on. A whispered
  one (a private or self roll): those it is whispered to and the GMs. A blind one: the GMs only.
- **The dice first.** With Dice So Nice on and real dice on the card, the effect waits for that
  card's `diceSoNiceRollComplete` (4 seconds at most), so the circle never tells the result
  before the dice do.
- **Where the caster is.** The card's token; for a roll from the sheet of a linked actor (no token
  on the card) the actor's token on the map, a seen one first. Targets are read from the card's
  set-aside targets: a cast or prayer clears its targets so that no opposed test starts.
- **One switch for every effect.** The world setting keeps its key (`fightEffects`) and is now
  named "Effects on the map": spells, prayers, Ablaze and the named effects go with it, and each
  player's two switches cover them too.
- **Ablaze is a sync, not a toggle.** On any change that can matter (an Ablaze effect made,
  changed or taken off; a token hidden, shown, made, deleted or given another actor; a fight
  ended; the scene drawn; Sequencer's kept effects back after a load; the setting; the load
  itself) the table GM's window, 150 ms later, makes the flames on its scene what the tokens say:
  one Sequencer effect named `malus-ablaze-<token id>` on each seen token that is Ablaze, none on
  any other. Other Sequencer effects are left alone. Running it twice changes nothing, so no
  flame is ever doubled, and a flame a crash left behind goes at the next load. A sandbox reset
  needs nothing more: a deleted token's flame goes with it.
- **A flame is started, never waited on.** Sequencer's play() of a kept effect may settle only when the effect
  ends, so the sync never awaits it: it waits until Sequencer shows the flame (4 seconds at most) and looks again 3
  seconds later when it has not (five times at most). A flame Sequencer keeps in a token's flags but has not put back
  on the canvas yet (just after a load) counts as burning, so a load never lights a second one.
- **A player's own switch reaches a burning flame.** A flame is drawn for the users who showed effects when it
  started; when one of them changes their "Show effects on my screen", every flame starts again for those who show
  effects now.
- **A card changed in place plays then.** A Fortune point's +1 SL turns a failed cast into a success on the same
  card, so a card that changes and only then shows something plays once, with no dice to wait for. A reroll is a
  new card. A card with no spell data on it reads the caster's own spell for the lore.
- **The flames are those of the scene the table GM's window shows.** A token Ablaze on another
  scene gets its flame when that scene is drawn there.
- **Named effects play from the table GM's window**, which shows the players' scene; another GM
  login's call goes there over the socket, as the PC test's channel does. When that window shows
  another scene than the players' it refuses ("this window shows X, the players are on Y").
- **A spot is yards from the map's top-left**, as the DM Helper's cast takes it, and an effect
  there is sized on the grid square (at a token, on the token).
- **With `to`, lightning is a bolt** from `at` to `to`; any other effect is turned towards `to`.
  A hidden `to` is refused as a hidden `at` is.
- **Answers** start with "Refused", "no ..." or "FAILED" whenever nothing played, so a `> Do:`
  line reads them as failures. Two tokens of the one name are refused as no single token.
- **`effect` is a `> Do:` line too** (`dm-kit/hand/do.json`: name, at, to), as `card`, `fx` and `say` are:
  a picture changes nothing in the world, and a line costs the DM no tool call. The brief named only the
  guide's row; the code review found the line missing, and the guide's two lists of line actions name it.
- **The ten names** come from `MalusEffects.effects()`; `names()` stays Build 1's list of every database
  name the effects use, which the probe checks.

### Build 2, after the first PC run (2026-11-27, same thread)

The first PC run at b305267 passed 380 of test-magic's checks and found six failures, with four causes:

- **Every piece after the first came late, on every screen.** Sequencer times a sequence's pieces
  with the page's own timers, in the window that plays it, and sends each piece to the other screens
  as it starts (it also waits 3 ms between pieces). The engine's window is Dustin's Gamemaster window,
  covered or minimized at the table, and a covered, silent window runs chained timers about once a
  minute (#52, `hidden-window-timers.md`). So a spell's mark, a blow's impact and blood came seconds
  late or not within the test's count (test-effects check 7, which passed on 2026-11-23 with that
  window in view; test-magic 8i's fire mark, seen later in the next screenshot). Sequencer's own
  `play({ remote: true })` would have each screen time it, but it does not reach other players in
  4.3.0 (its 4.3.1 changelog fixes that). **So the effects do it themselves: the engine decides
  what plays, where and for whom, and sends it to every window over the module's socket; each
  window plays its own copy, for its own user alone (`forUsers` with that one user, so Sequencer
  sends nothing on), in its own time.** A window that is not seen plays nothing (its timers are held
  back too, and the pieces would all come at once when it is looked at again). The tokens go by id
  and each screen finds its own; one seed puts a missed bomb's spot in the same place everywhere. A
  user Sequencer does not let play an effect (`permissions-effect-create`, 0 by default, so every
  player may) gets it the old way from the engine's window. The Ablaze flames stay the engine's:
  one kept effect each, which Sequencer itself keeps and puts back.
- **The Arcane Magic talent's lore is in its name.** WFRP4e 10.1.2's talents have no specification
  field (`TalentModel`); the specification is the words in brackets ("Arcane Magic (Fire)"). The
  test had set a field that does not exist, and the code read it first. Now only the name is read,
  and a Wind's own name counts too.
- **A GM's own switch.** Sequencer shows a GM a faded, grey copy of any effect played for other
  users. A GM whose own "Show effects on my screen" is off is left out of a flame's users and still
  saw that copy; the effects now hide it on that screen (`hideNotMine`). Everything else is played
  by each screen for itself, so no other copy reaches a GM.
- **Where Sequencer keeps a kept flame.** Not on the token (the probe read `null` there): Sequencer
  keeps them in its own database, a journal entry named `sequencerDatabase` (flags keyed by the
  token's uuid). `keptFlames` reads both, and only until Sequencer says it has put them back
  (`sequencerEffectManagerReady`), or 15 seconds after a load: after that the canvas is the truth.
- **From the code review of that fix.** A screen plays an effect only from a GM's window (the
  message says who sent it, as the PC test's own channel does). A screen whose tokens are not on
  its map plays nothing and says so. The engine's own copy failing never stops the old-way copy
  for a user Sequencer does not let play one. A talent's placeholder in other words ("Any Arcane
  Lore") is no lore. Known limit: the module's socket goes to every window, so the plan of a
  whispered or blind card reaches every player's window too (only those it is for play it);
  nothing on the screen or in the chat shows it.
- **The second PC run (2026-11-28, 812e90f) passed every check** with the engine's window covered
  (`visibility: hidden`). Every play's own copy came from the hidden login's own window: a spell's
  mark about 830 ms after its circle, a blow's impact and blood about 940 ms after the swing, a
  large creature's about 250 ms (last run: not within 2.6 s). The circles counted 2 to 3 times last
  run's pixels. 8g showed the hidden GM copy of the flame as `visible: false`. The probe found
  `permissions-effect-create` 0 and Sequencer's database journal in the world (no kept flame then).
  The fire mark peaks near 1 s, so the screenshot near the circle's peak (2.6 s) does not show it;
  its pixel count does (6595 px on the copy).
- **The tests**: 8b names the talent "Arcane Magic (Fire)"; 8g judges what this screen shows; 8j
  expects the Bandit's flame once on the hidden login's map, not none; every play also checks that
  the hidden login played its own copy, once; check 7 and 8i print when each piece was made there
  and whether the engine's window was seen; the probe reloads the hidden login when it runs an older
  build, and checks `permissions-effect-create`.
