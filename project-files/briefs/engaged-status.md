# Brief: the Engaged status, by code

Status: READY TO BUILD. Dustin answered "recc" to all five round 1 questions (2026-11-28, 2:10 AM
ET) and "ok" to the three round 2 questions and the two readings put to him (2026-11-28, 4:29 AM
ET), so every answer under "Decisions" is his decision: do not re-ask. Queued at the end of the
build queue, after #82 (decision 8). Spec issue: #85.
Thread: "Automate the Engaged status in melee" (design, Fable, 2026-11-27).
Asked by Dustin 2026-11-27: "can melee combat engaged automation work".
Build: an Opus cloud thread, then the PC step (workflow rules 1, 5, 8 and 9). Two builds, below.

**Build 1 (2026-12-13, thread "Build engaged status Build 1", Fable): LIVE, PASSED in Foundry 2026-12-14** (main
292b595 to fcd471a; fifth PC run: `test-engaged.mjs` 77 of 77, `test-table-rules.mjs` 37 of 37, on sandbox copies,
campaign PCs untouched). See "Choices made in the build (Build 1)" at the end.

**Build 2 (2026-12-17, thread "Build engaged status Build 2", Fable): LIVE, PASSED in Foundry 2026-12-18 ET** (main
71c5db3 + b657bd7; first PC run: `test-engaged.mjs --b2` 44 of 44, the full run 104 of 104, `test-table-rules.mjs`
37 of 37, on sandbox copies, campaign PCs untouched). See "Choices made in the build (Build 2)" at the end.

## Goal

The table already keeps the book's record of who is Engaged with whom. Nobody can see it, and the
rules that hang on it are still worked out by hand. This build shows the record as WFRP4e's own
Engaged status on the tokens, and lets code do the rules that read it: no bow shots from inside a
melee, the Broken rally, outnumbering, and two creature traits.

Generic: nothing in the code knows a campaign, a place, a PC or a player.

## What the books say (Core Rulebook)

- **Engaged, p. 159.** "Whenever you attack an opponent, or are attacked, in melee combat, you count
  as Engaged ... If you don't attack each other for a full Round, you are no longer Engaged."
  Standing beside a foe is not Engaged.
- **Ranged attacks, p. 161.** "You cannot make ranged attacks whilst Engaged, unless you are armed
  with a ranged weapon that has the Pistol Quality." And: "If you use your Ranged Skill when you are
  Engaged with your target, the target may Oppose your attack with any Melee Skill."
- **Combat Difficulty, p. 161.** "Attacking an Engaged opponent in the sides or rear" +20.
- **Shooting into Melee, p. 162** (optional, ON at this table since 2026-11-27): -20 against an
  Engaged target; a miss the -20 alone made hits one of the target's Engaged opponents at random.
- **Outnumbering, p. 162.** 2 to 1 is +20 to hit in melee, 3 to 1 is +40. "Outnumbering is generally
  determined by how many Characters are Engaged with each other; if there is any doubt, the GM
  decides who is outnumbering whom."
- **Losing Advantage, p. 164.** "if you have accrued no Advantage for the Round, or end the Round
  outnumbered, you lose 1 point." One point, not one for each reason.
- **Charging, Disengaging, Fleeing, p. 165.** Already in code (NPC movement Build 1).
- **Grappling, p. 163.** One who breaks a Grapple with higher Advantage does "not count as being
  Engaged for your Move".
- **Broken, p. 168.** "You cannot Test to rally from being Broken if you are Engaged with an enemy."
- **Talents.** Relentless p. 142 (in code already). Step Aside p. 145: win a Dodge, move 2 yards,
  "no longer count as Engaged".
- **Traits.** Size p. 341 (a larger creature ignores Disengage; in code). Swarm p. 342: "All
  opponents Engaged with a Swarm automatically lose 1 Wound at the end of every Round"; a Swarm
  ignores the Engaged rules when it moves (in code). Unstable p. 343: "Whenever it ends a Round
  engaged with any opponents with higher Advantage ... It loses as many Wounds as the difference
  between its Advantage, and the highest Advantage engaged with it."

## What is already there (so nothing is built twice)

- **The record** (NPC state and movement Build 1, #24, live at d7d5cf2). `npc.js` keeps on the Combat
  the flag `world.malusEngaged`: for each pair, the Round of the last melee attack between them.
  `fight.js meleeResolved` feeds it from every melee attack, an NPC's line or a player's own roll.
  `MalusNPC.engagedWith(token)` answers who a token is Engaged with now: a melee attack this Round or
  last, and still in reach. Reach is 2 yards between token edges (`npc-rules.js` `REACH_YARDS`,
  `inReach`).
- **Leaving.** An NPC's move out of a foe's reach needs `disengage` or `flee` on its `> Move:` line,
  and a charge is refused while Engaged. A PC who drags out of a foe's reach is never blocked: the DM
  gets one quiet fact. The word `not engaged` on a Move line overrides the record for that move.
- **The turn sheet** names "Engaged with: ..." for each NPC before its Turn.
- **Shooting into Melee** (brief `deathblow-shooting-into-melee.md`, live). `fight.js afterSetup`
  runs on every weapon roll at a target. If the test's `preData.options.engagedModifier` is already
  set it does nothing. Otherwise, when `MalusNPC.engagedWith(target)` without the shooter and the
  fallen is not empty, it takes 20 off and sets that field itself. The stray hit is read from the
  same field. Nothing there sets or clears the status.
- **Still by hand today:** outnumbering (the DM writes it in the line: `dm-kit/CLAUDE.md`,
  `digests/foundry-auto-modifiers.md` list C), whether a Broken fighter may rally
  (`round-end-engine.js`: "Cool, not if Engaged"), Swarm's and Unstable's Round-end Wounds.

## What WFRP4e 10.1.2 does with the status

Read from the installed `systems/wfrp4e/wfrp4e.js` on 2026-11-27. Not run yet: the PC step's probe
confirms each line before anything is built on it.

- A status `engaged` exists (`icons/conditions/engaged.png`). **Nothing in the system ever sets it.**
- **On the target:** a ranged attack gets -20 ("Target engaged in melee") and
  `context.engagedModifier = -20` (`_computeTargets`). A roll that failed only by that -20 gets the
  note `ROLL.HitAnotherEngagedTarget`. The system picks nobody and applies nothing.
- **On the shooter:** the status carries a dialog script. A ranged weapon without Pistol sets
  `args.abort` and shows `EFFECT.ShooterEngagedError`. With a Pistol the roll goes on, and range
  counts only as a penalty, never a bonus (`_computeRangeModifiers`: no +40 for Point Blank).
- **On a dragged token:** the ruler's waypoint label shows "Restricted" with the status icon.
- GM Toolkit's "a Condition clears Advantage" skips Engaged. The system has no outnumbering code.
- No module does this for WFRP4e on Foundry 14 (two web searches 2026-11-27, and the earlier
  searches in project memory `module-search-v14.md`, `module-vetting.md`).

## Decisions

Dustin's, 2026-11-28 ("recc" to all five):

1. **The Engaged icon shows on tokens, for everyone.** Code puts it on and takes it off from the
   record: off when the Round runs out, when the two move apart, when the foe drops, when the fight
   ends.
2. **The system refuses an Engaged character's bow or crossbow shot.** A player gets the system's
   red error instead of a roll. Pistols still fire.
3. **Code owns the icon.** The DM changes it only by a ruling in words. A click on the token that
   disagrees with the record is put back.
4. **Outnumbering is worked out by code,** the +20, the +40 and the Round-end Advantage loss, as a
   second build after the status.
5. **Broken:** code stops offering the rally test to someone who is Engaged.

Dustin's, 2026-11-28 4:29 AM ET ("ok" to the three as recommended):

6. **How outnumbering is counted.** For the fighter being attacked, count the foes Engaged with it
   against itself plus its friends who are fighting any of those same foes. Twice as many is +20,
   three times as many is +40. The same count decides who ends the Round outnumbered. An attacker who
   is just joining counts itself. Fighters who are down do not count. The DM's word on the line wins.
7. **Swarm and Unstable at Round end** are done by code in Build 2, unless the probe finds that the
   system's own trait already does it.
8. **Queue:** both builds at the end, after Fallen to Chaos (#82).

Left out, told to Dustin in round 1: the +20 for the sides or rear (p. 161). Tokens have no facing;
it stays the DM's call.

## How it works

### 1. One definition of Engaged

`MalusNPC.engagedWith` stays the only answer, with two changes so every rule reads the same thing:

- **A fighter who is down is Engaged with nobody,** and nobody is Engaged with it: defeated on the
  tracker, Dead, or Unconscious. (Today only a token that was put away is skipped.) This also means
  an NPC needs no Disengage to walk away from a fallen foe. It matches Shooting into Melee, which
  already leaves the fallen out.
- **Reach on a square grid: done by the square grid build (#83), check it is there.** Brief
  `square-grid.md` part G, "Reach on squares" (taken in on 2026-11-28 after this thread told it): on
  a square scene in reach means a neighbouring square, corners included (the gap between token edges
  is under half a square, any token size); a gridless scene keeps 2 yards between edges. `inReach`
  takes the scene's grid type and square size. #83 is queued ahead of this build. If this build
  somehow runs first, it makes that change itself, exactly as part G has it.

### 2. The status follows the record

New pure function in `npc-rules.js`: from the record, the Round, who is in reach of whom and who is
down, the set of tokens that are Engaged now. New in `npc.js`: `syncEngaged(combat)`, run on the
table GM's window (the Claude login when it is the only GM, as the rest of the module does). It
compares that set with the tokens that carry the status and changes only the difference, with the
system's own `actor.addCondition("engaged")` and `removeCondition("engaged")`.

It runs, gathered into one pass a moment later (timers from `clock.js`), after:

- a melee attack is resolved (`malusMeleeResolved`);
- a token of the fight's scene moves, appears, is put away or is deleted;
- the tracker's Round or Turn changes (a pair lapses when a full Round has passed);
- a combatant is defeated, joins or leaves, or gains or loses Dead or Unconscious;
- a ruling line (part 3);
- the fight ends or its Combat is deleted: every token of it loses the status;
- the world loads: a status left on an actor with no fight running is taken off.

A world setting `malus-narrator.engagedStatus`, default on, turns the status off (the record and
everything built on it before this brief carry on).

A linked PC's status sits on its actor, so it shows on every token of that PC. A sandbox copy is its
own actor. Each change is marked as code's own (an option on the call), so the next two points can
tell code's changes from a hand's.

**A hand's click is put back (decision 3).** A status added or removed by anyone else, Dustin's GM
login included, is set right by the next pass, which that change itself starts.

**Engaged is not a Condition.** The book's list of Conditions (pp. 167 to 169) does not have it; it
is the system's marker. The places in our code that react to every Condition must skip it:

- `fight.js advantageLoss` (`condsNow`): a gained Condition takes all Advantage. Engaged must not,
  or every first blow would cost both fighters their Advantage.
- `watch.js onEffect`: every Condition a PC gains or loses goes into the DM's digest. Engaged must
  not: the DM already has "Engaged with" on the turn sheets, and each event would cost DM usage.
- `do.js` form `condition`: refuses `engaged` and names the ruling lines of part 3.
- Checked and already safe: `rounds-engine.js` `TICKING` does not list it; `round-end-engine.js
  markFix` handles only Blinded and Deafened. The build greps for other `isCondition` and
  `createActiveEffect` uses (effects.js, rounds.js, looks) and leaves a note for each in "Choices
  made in the build".

### 3. The DM's rulings (decision 3)

Two Do lines, in `do.js`, `dm-kit/hand/do.json` and `panel/do_lines.py`:

- `> Do: engaged <A> with <B>`: writes the pair into the record at the current Round. For what the
  record cannot see: a Tongue Attack that drags a target in (p. 343), a grab, a fight the DM rules
  has been going on. Refused when the two are not in reach, with the distance.
- `> Do: not engaged <A>` or `> Do: not engaged <A> with <B>`: takes A's pairs, or that one pair,
  out of the record. For Step Aside (p. 145), a Grapple broken by Advantage (p. 163), or "those two
  are not really fighting". The next melee attack between them makes them Engaged again.

Both need a fight on that scene, answer with who is Engaged with whom afterwards, and start a pass.
The word `not engaged` on a `> Move:` line stays as it is, for that one move.

### 4. No bow shots from inside a melee (decision 2)

A player's roll from the sheet is refused by the system's own dialog script. Code makes the other
ways in say the same thing instead of failing:

- An NPC's `> Attack:` with a ranged weapon without Pistol, while it has the status: refused before
  any setup, with the reason and what would work: "it is Engaged with <names>: no ranged attack
  without a Pistol (Core p. 161). Disengage first, attack in melee, or `not engaged` if you rule
  otherwise."
- `> Test for <PC>: Attack on <token>` with such a weapon: the same answer to the DM, and nothing is
  sent to the player's window.
- The system's abort must never reach `setupWeapon` from our code: an aborted setup is the path that
  threw "reading 'corruption'" for unloaded weapons (project memory `fights-by-code-build.md`).

**A Pistol shot at a foe the shooter is Engaged with can be opposed with a Melee skill (p. 161).**
Today `fight.js` treats every shot without a shield as undefended. With the status known, that one
case is defended: a PC target gets its Defend offer with its Melee skills, an NPC target defends as
it does against a blow. Shots at anyone else stay as they are.

**Kept as the system has it:** an Engaged shooter's Pistol gets no bonus for range (no +40 at Point
Blank). The book says nothing either way; the weapon ranges brief (#81) already shows it that way.

### 5. Shooting into Melee

No change to its code. Once a target carries the status, the system's own -20 sets
`engagedModifier` and `afterSetup` stands back. The check: a shot at an Engaged target is -20 once,
with the status on and with the setting off.

One difference to settle in the build: the system's -20 applies to any target with the status, also
when the only one it is Engaged with is the shooter. That case cannot arise for a bow (part 4), but
it can for a Pistol. The book's rule is about hitting your friends; a Pistol shot at your own
opponent has no one else to hit. So when the target is Engaged only with the shooter, code takes the
system's -20 back out (and clears `engagedModifier`), as `afterSetup` already reads it.

### 6. Broken (decision 5)

`round-end-engine.js`: a Broken fighter who is Engaged is left out of "May test", and the line says
why once: "<name> is Broken and Engaged: no rally test (Core p. 168)". An NPC's rally test that code
rolls is skipped the same way. The Difficulty stays the DM's.

### 7. Build 2: outnumbering (decisions 4 and 6)

Pure function in `npc-rules.js`, from the same Engaged pairs:

- `F` = everyone Engaged with the target X who is not down. An attacker not yet Engaged with X
  counts itself in `F` for its own attack.
- `A` = X, plus everyone who is Engaged with a member of `F`, is not in `F`, and is not down.
- `F >= 3 x A`: +40. `F >= 2 x A`: +20. Else nothing.

It reads only the record, so it needs no sides and works for PC against PC. Examples for the tests:
two on one is +20; five goblins on one PC is +40; if a second PC is fighting one of those five it is
5 against 2, +20; two PCs on one orc while a second orc fights one of those PCs is 2 against 2,
nothing for anyone.

Where it is applied:

- **To hit:** in `fight.js afterSetup`, for every melee weapon test at a target in a fight (an NPC's
  line, a PC's gold button, a roll from the sheet): the bonus goes on the test with its reason
  ("outnumbering 2 to 1"), so the roll's card shows it. The words `outnumbering 2 to 1`,
  `outnumbering 3 to 1` or `not outnumbered` on an `> Attack:` or `> Test for` line are the DM's
  ruling and replace code's count. Foundry does not cap bonuses at +60 (auto-modifiers digest);
  that stays as it is today.
- **Round end:** `decayAtRoundEnd` takes the fighters who end the Round with `F >= 2 x A`. One who
  gained no Advantage and is outnumbered still loses 1, not 2 (p. 164). The Round-end line names it:
  "<name> is outnumbered 2 to 1: -1 Advantage".
- **The turn sheet** adds "Outnumbered 2 to 1 by ..." or "Outnumbers ..." for the NPC whose Turn it
  is, so the DM plays it knowing.

### 8. Build 2: Swarm and Unstable (decision 7)

The probe first reads whether the Swarm and Unstable trait items in the owned modules carry a script
that already does this (count from built documents, never the raw index). If one does, leave it and
say so in the brief. If not, in the Round-end engine:

- **Swarm (p. 342):** every fighter Engaged with a Swarm at the end of the Round loses 1 Wound, no
  Toughness or armour. An NPC's is applied; a PC's is applied too, as Bleeding's is, and named in
  the Round-end line.
- **Unstable (p. 343):** a creature with the trait that ends the Round Engaged with a foe of higher
  Advantage loses the difference to the highest in Wounds. At 0 Wounds the line tells the DM; the
  trait's "it is destroyed" is the DM's to play.

## The two builds

**Build 1: the status.** Parts 1 to 6: the one definition and the grid reach, the status and its
pass, the two ruling lines, the ranged rules, the Shooting into Melee check, Broken, the guide text
and the sandbox pieces.

**Build 2: what the count feeds.** Parts 7 and 8.

## Out of scope

- The +20 for the sides or rear (p. 161): no facing on tokens.
- Blocking or moving back a PC's token. The NPC movement design settled that it never happens.
- Defending any other shot (Point Blank, Dodge; p. 160). Only the Engaged Pistol case of part 4.
- Group Advantage (Up in Arms): off at this table.
- Mounted combat, Corrosive Blood (p. 339), and spells that name Engaged (their Surprised effects).
  The DM rules them with the record in front of it.
- A new module. None exists, and none is installed.
- Changing who rolls anything: a PC's tests stay the player's.

## What it touches

Shared files, so each build runs alone in them (CLAUDE.md, "A build stays out of the files another
running build is changing").

- `malus-narrator/npc-rules.js`, `npc.js`: the definition, the grid reach, `syncEngaged`, the
  rulings; Build 2 the count and the turn sheet's words.
- `malus-narrator/fight.js`: `advantageLoss`, the ranged refusals, the opposed Pistol shot, the
  lone-opponent -20; Build 2 `afterSetup`'s bonus and `decayAtRoundEnd`.
- `malus-narrator/watch.js` (skip the status), `round-end-engine.js` and `round-end.js` (Broken;
  Build 2 Swarm, Unstable, the outnumbered line), `do.js`.
- `dm-kit/hand/do.json`, `dm-kit/panel/do_lines.py` and its tests: the two ruling lines.
- `dm-kit/CLAUDE.md`: the fight sections that say Engaged and outnumbering are the DM's to name
  (near "what you must write in the line (outnumbering", "ending a round outnumbered", "a Cool Test
  if they are not Engaged", and the Do line table). The fight desk's guide is cut from it: check
  `panel/fight-config.json` still cuts the right pieces. `dm-kit/digests/foundry-auto-modifiers.md`:
  the Engaged -20 moves from "from the code" to measured; Build 2 moves outnumbering from list C to
  A2. `dm-kit/table-rules.md` if a line there names who counts outnumbering.
- The sandbox: `dm-kit/sandbox/tests.md` and `check.json` (a check line for each new line the DM can
  write). `SANDBOX.md` is at its 8 KB limit: add nothing to it, or trim as much as is added.
- Tests: `tools/test/npc-rules.test.mjs`, `round-end.test.mjs`, the do-line tests; a build-test
  folder `dm-kit/build-test/engaged/`.
- The world: one setting. No world change file: nothing one-off is changed in the world.

## How to check it worked

### In the cloud, before the push

- `node --test tools/test/*.test.mjs`: the Engaged set (a pair that only stands beside each other is
  not in it; a pair lapses after a full Round; a fighter who is down drops out and takes its pairs
  with it; gridless reach and square-grid reach, including the one-empty-square case); the two
  rulings; Build 2 the count's examples above and the Round-end set.
- The panel's Python tests for the two lines; `node --check` on each changed script.

### The PC step

A world backup first. Sandbox copies and a "zz" test scene only, set dice, the quiet way
(`MalusFight.ask`), as `build-test/fight-engine/test-fight.mjs` does. No player in the game.

Probe first (`probe.mjs`, read only except on a scratch NPC):

1. The status is a Condition to the system (`isCondition`), not numbered; adding it posts no chat
   card; note whether it scrolls text over the token.
2. A second login (the player test login) sees the icon on an NPC's token and on a PC's.
3. The ruler shows "Restricted" when a token with the status is dragged, in a player's window.
4. A bow roll from a sheet with the status on is refused with the system's error, and nothing
   throws; a Pistol roll goes through with no range bonus.
5. GM Toolkit leaves Advantage alone when the status is gained.
6. Build 2: whether Swarm and Unstable carry a Round-end script.

Then the test, each a check with its number in the output:

- A melee attack puts the status on both tokens within a second; standing beside a foe does not.
- No attack for a full Round takes it off both. Moving one out of reach takes it off; moving it back
  inside the same Round puts it on again.
- The foe drops to 0 Wounds: both lose it. The fight ends: nobody has it. A reload in the middle of
  a fight leaves it right.
- Advantage is unchanged by gaining or losing the status. No "condition" event reaches the DM's
  digest for it.
- A hand's click that adds or removes it is put back.
- `> Do: engaged`, `> Do: not engaged`, and the refusal when not in reach.
- An Engaged NPC's bow `> Attack:` is refused with the reason; its Pistol shot at its own opponent is
  opposed and carries no -20; a third fighter's shot at an Engaged target is -20 once, and a miss by
  that -20 strays as before.
- A Broken, Engaged fighter is not offered the rally test; unengaged, it is.
- With the setting off: no status anywhere, and Shooting into Melee still takes its -20 once.
- Build 2: two on one gives +20 on the card with its reason, three on one +40; the DM's word on the
  line replaces it; the outnumbered fighter loses 1 Advantage at Round end, once; Swarm and Unstable
  as the probe decided.

A build is finished when this has passed on the PC and the reply says what was checked. The real
fight with the DM and the fight desk in the loop belongs with the future fight test, issue #79: add
an "Engaged" group there.

## Readings told to Dustin, not asked

- By the book, standing next to a foe is not Engaged. The coordinator's first summary ("when they
  are in melee reach") was corrected in the thread; reach only ends it.
- On a square grid, in reach is a neighbouring square, corners included.
- Told with the draft, and covered by his "ok": a fighter who is down is Engaged with nobody; a
  Pistol shot at the shooter's own lone opponent carries no -20 and can be opposed with a Melee
  skill (p. 161).
- Chosen in the design, not told: an Engaged shooter's Pistol keeps the system's "no range bonus";
  a ruling to make two fighters Engaged is refused when they are not in reach.

## Choices made in the build (Build 1, 2026-12-13)

- **Where the code is.** The pass, the rulings and the setting are a new file, `malus-narrator/engaged.js`
  (npc.js stays the record's home; `isDown` and the two changes to `engagedWith` are there). The pure parts are
  in `npc-rules.js`: `engagedPairs`, `engagedSet`, `statusDiff`, `forgetPairs`, `engagedWords`.
- **Down** is defeated on the tracker, Dead or Unconscious. A PC at 0 Wounds who is awake (Prone, p. 172) is not
  down: its player still fights.
- **The setting off** turns the whole build off: no status, no bow refusal, no opposed Pistol shot, and the
  Round end says "Cool, not if Engaged" as before. The record, the rulings and Shooting into Melee carry on (a
  ruling's answer says the status is switched off).
- **The bow refusal** covers every ranged weapon without Pistol, and also fires when the status alone is on the
  actor (a pass not run yet), so our code never reaches the system's own abort. A `> Test for <PC>: Attack on`
  with such a weapon is told to the DM by the engine (`pollDM`), gets no gold button (`panel.js trackPending`),
  and a preset roll is stopped with the same words.
- **Code's own mark** is kept in memory while the change is made (`changing` in engaged.js), not as an option on
  the call: `addCondition("engaged")` is called plain, as the system expects.
- **Broken.** No code rolls an NPC's rally test today (it is the DM's Cool Test), so there was nothing to skip:
  the Round-end line leaves the Engaged out of "May test" and says why.
- **Do lines.** `dm-kit/hand/do.json` is unchanged: the short forms live in `panel/do_lines.py`. `not engaged`
  with no fight running answers ok ("nobody is Engaged"), so the sandbox check can send it without a fight;
  `engaged <A> with <B>` has no sandbox check line (it needs a fight). The guide has no new row in the Do-line
  table (the 149,000-byte cap): the two lines are in the Rules bullet "Engaged is code's".
  After the rebase on Fallen to Chaos Build 1 (12-13) the guide had 10 bytes spare, so that bullet is two lines:
  the opposed Pistol shot and the Broken rule are told by the fight line and the Round-end line, not the guide.
- **Other users of every Condition, checked:** `options.js` (only the book's Conditions), `rounds.js` (its
  ticking list), `stack.js` and `pick.js` (dead only), `effects.js` (Ablaze), `ranges.js` (already reads the
  status to mark the actor) are safe as they are. `practice.js` writes every status into a practice night's
  trace; left alone (practice players Build 2 is changing that file), so a practice report may list "engaged".
- **Sandbox.** A test card line `engaged`, its `tests.md` entry, one `check.json` line, and an entry in
  `practice/not-practiced.json` (no practice scenario yet). `SANDBOX.md` is untouched.
- **The PC test** is one script, `dm-kit/build-test/engaged/test-engaged.mjs` (`--probe` runs the probe alone).
  It uses the sandbox hub and fight-lib's fight, not a "zz" scene. Not in the script: the ruler's "Restricted"
  label (a look), and the DM's digest (watch.js skips the status in one line; its queue cannot be read from
  another window). `fight-engine/test-table-rules.mjs` is run in the same PC step as the Shooting into Melee
  check with the status on.
- **Still to do after the PC step:** add an "Engaged" group to the future fight test, issue #79.

**What the PC runs showed (2026-12-14):** the system's -20 for a target with the status lands in
`preData.options.engagedModifier` and on the card's list of modifiers; when code takes it back (a Pistol at its own
lone opponent, Shooting into a Group) the line leaves the list too. A bow rolled from an Engaged fighter's sheet
gets the system's own error and no card. The fight tests place tokens with a move that ignores walls
(`ft.place`, `freeBlock` in fight-lib.mjs): on Foundry 14 a plain change of x and y is stopped by walls.

## Choices made in the build (Build 2, 2026-12-17)

- **Where the code is.** The count is pure, in `npc-rules.js`: `outnumbering`, `outnumberedAll`, `outnumberWord`,
  `swarmLosses`, `unstableLosses`. `engaged.js` reads it off the fight (`outnumberFor`, `outnumberedOf`,
  `roundEndMelee`, all on `MalusNPC`). `fight.js afterSetup` puts the bonus on a melee test (`meleeOdds`, mark
  `malusOutnumber` in the test's options, a line on the card's list of modifiers) and takes the Round-end point;
  `round-end.js` takes Swarm's and Unstable's Wounds and words the line; `npc.js` gives the turn sheet its words.
- **It reads the record, not the icon.** With the setting `engagedStatus` off the count still works (the record
  carries on), so the guide can say "never add it yourself" either way.
- **The DM's word.** `outnumbering 2 to 1`, `outnumbering 3 to 1`, `not outnumbered` on an `> Attack:` line or a
  `> Test for <PC>: Attack on <token>` line replace code's count. The old way of writing it, `+20 outnumbering
  2 to 1`, is read as the same ruling and added once, so a line written from habit never doubles the bonus.
- **No note on the fight line.** The bonus is in the roll's target and on its card; a note would make every
  outnumbered blow "not routine" (#88) and send it to the Sonnet DM.
- **The Round's end.** `fight.js` (the table GM's window) takes the point and writes who lost it while outnumbered on
  the Combat (flag `world.malusOutnumbered`: the Round and the token ids); `round-end.js` (Foundry's active GM, maybe
  another window) reads it for its line: "<name> ended the Round outnumbered 2 to 1: -1 Advantage". Someone
  outnumbered who held no Advantage is not named. The pairs are read at the Round that ended, after the tracker moved.
- **Swarm.** 1 Wound for each Swarm a fighter is Engaged with (two Swarms, 2 Wounds); another Swarm is an opponent
  too. Unstable reads Advantage as it stands when the Round ends, before that Round's own -1 for being outnumbered.
  Both are plain Wounds off (no Toughness, no armour), a PC's too, and losing Wounds then costs all Advantage as
  any lost Wound does (p. 164).
- **Decision 7, without waiting for the probe.** Code looks at the creature's own trait item when the Round ends:
  if one of its effects carries a script that runs at a Round's end, code stands back for that creature. The PC
  test's check 25 prints what the Core Swarm and Unstable traits carry (P6) and checks whichever way it is.
- **The guide.** No new line in `dm-kit/CLAUDE.md`: its "what you must write in the line" lost the word
  "outnumbering". The how-to is one bullet in `guide/fights/engaged-advantage.md`: the fight-start parts together
  have an 8,192-byte cap and stood at 8,078 after the combat move limit (#115), so Swarm and Unstable have no guide
  line (the Round-end line says what code did). `digests/foundry-auto-modifiers.md`: outnumbering moved from list C to A2.
- **Left alone:** `practice_checks.py` still looks for the word "outnumber" in a practice night's records for the
  outnumbering scenario; the turn sheets now carry it. The +60 cap is not enforced, as before.
- **The PC test** is the same script, `dm-kit/build-test/engaged/test-engaged.mjs`: checks 19 to 25 run between 16
  and 17, and `--b2` runs the probe and those alone.

### What the PC run showed (Build 2, 2026-12-18 ET, WFRP4e 10.1.2)

- The card's modifier list reads "Outnumbering 2 to 1 (+20 Modifier)" (and 3 to 1, +40).
- Core's Swarm trait carries two scripts (woundCalc and a dialog one) and Unstable one ("Dead at 0 Wounds", on
  update): neither acts at a Round's end, so code takes both sets of Wounds (decision 7).
- The Round-end line came out as designed, for example "lost 1 Wound to the Swarm on them (Core p. 342) (19 left);
  ended the Round outnumbered 2 to 1: -1 Advantage" and "lost 3 Wounds to Unstable (Core p. 343) (17 left)".
- Still owed: Dustin's own look at a sandbox night.
