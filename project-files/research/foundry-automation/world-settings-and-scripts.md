# What the Malus world has switched on, and the scripts its modules carry

Research for ticket #64, part of map #60 ("let the system do every rule it can"). 2026-11-25.
Read in the live world, in three PC steps on 2026-11-25 (the probe at ec4a786, fixed at 5395869
and a4befa3), with `dm-kit/build-test/foundry-automation/read-world.mjs` through the hidden Claude
login. The module counts in section 7 are from the third step, which builds each compendium entry
as a document. Nothing was changed by the read. Names and counts only: no script code and no book text here. Background:
`system-outside-attacks.md` (#61) and `helper-modules.md` (#63), beside this file. **(mine)**
marks this researcher's reading of a fact.

## Answer

1. **Versions:** Foundry 14.370, WFRP4e 10.1.2, warhammer-lib 3.5.1. That is the minimum #61
   read, so bugs 6 and 10 stand as #61 read them (and bug 10 showed in the trial, `round-end-trial.md`).
2. **Rules settings:** `extendedTests` is **off**, so #61's bug 3 does not apply today. The nine
   settings changed from their defaults are the ones Dustin chose (Winds of Magic Channelling,
   Overcasting and Influences; Up in Arms Bleeding, Crits and Shields) plus three the system keeps
   for itself. No house rule is on. Group Advantage is off.
3. **Tables:** all 13 `tableSettings` keys point at one table each that exists in the world, and the
   system's own lookup finds it. The miscasts are the Winds of Magic tables, the criticals the Up in
   Arms tables.
4. **GM Toolkit is on, and all six of its Advantage settings are on.** This is the overlap #63
   warned of: Advantage moved twice (by GM Toolkit and by `fight.js`), and a "Lose Momentum"
   window at each new round in the active GM's window, which is the hidden login (next point).
5. **The hidden Claude login is Foundry's active GM, and it is first in the user list.** With both
   GM logins in, `game.users.activeGM` is Claude, and the library's owner rule sends an NPC's
   owner-only scripts (and a sandbox copy's, with no player in) to Claude too. Dustin's Gamemaster
   window gets neither the system's round-end cards nor its NPC test dialogs. The hidden login is in
   whenever Malus runs (Start Malus starts it), so this is the case at every real table.
6. **Diseases:** 17 disease items in the owned modules; 4 can never start (#61 bug 9, #49): Blood
   Rot (Core), Pneumonia (Enemy in Shadows), Scurvy and Sea Sickness (Sea of Claws). Their
   incubation is a word ("Instant", "Instantaneous"), not dice; Sea Sickness also has no duration.
7. **Scripts in the modules:** 1,867 scripts on 1,316 of the 2,903 items in the nine modules, and
   451 of their 496 actors carry scripts. Most run when a test's dialog opens or when the item
   is added (dialog 474, immediate 399, addItems 187). Few run on the round: 15 items have an
   `endRound` script, 13 a `startTurn` script and 6 a `createToken` script (the one #61 bug 10
   runs twice). Hatred, Animosity and Frenzy are scripted; Prejudice is not. 121 of the 124
   Critical Wounds are scripted and 40 of them add a Condition. 38 of the 52 drug, poison and herb
   trappings are scripted, and 11 scripts add Poisoned. No script applies the armour
   penalty to casting: the 23 that name armour and casting are Aethyric Armour and the like.
8. **The world's own actors:** 218 actors and no world items. The three PCs and their three
   sandbox copies carry 4 to 6 scripts each, none on a round, turn or combat trigger. No world
   actor has a `createToken` script, none carries a disease, and there are no hirelings yet. Twelve
   `endRound` scripts sit on book actors (mounts, two Enemy in Shadows chapters, the Pandemonium
   Carnival): in a fight they would open dialogs in the hidden login, like Stunned
   (`round-end-trial.md`).

## 1. Versions and modules

| What | Version | On |
| --- | --- | --- |
| Foundry | 14.370 | |
| WFRP4e | 10.1.2 | |
| warhammer-lib | 3.5.1 | yes |
| wfrp4e-core | 8.0.1 | yes |
| wfrp4e-wom (Winds of Magic) | 8.0.0 | yes |
| wfrp4e-up-in-arms | 7.2.0 | yes |
| wfrp4e-dwarfs | 7.2.0 | yes |
| wfrp4e-tribes | 7.2.0 | yes |
| wfrp4e-middenheim | 7.2.0 | yes |
| wfrp4e-eis (Enemy in Shadows) | 7.3.0 | yes |
| wfrp4e-soc (Sea of Claws) | 7.2.0 | yes |
| wfrp4e-zoo (Imperial Zoo) | 7.2.1 | yes |
| wfrp4e-gm-toolkit | v9.2.0 | yes |

Also installed, from the WFRP4e family: wfrp4e-eis-maps 14.0.0, wfrp4e-generators 2.2.0,
wfrp4e-night-vision 1.3.2, wfrp4e-pursuits 1.0.1.

## 2. Every `wfrp4e` setting

World scope unless marked. "Hidden" settings are not in the settings window. **Changed** means not the
system's default.

| Key | Value | |
| --- | --- | --- |
| `advantagemax` | 10 | |
| `autoFillAdvantage` | true | |
| `automaticFailure` / `automaticSuccess` | 96 / 5 | |
| `capAdvantageIB` | false | |
| `criticalsFumblesOnAllTests` | false | |
| `customCursor` | true | |
| `displayRoundSummary` | true | does nothing (#61 bug 13) |
| `extendedTests` | **false** | #61 bug 3 does not apply |
| `focusOnTurnStart` | true | |
| `hideTestData` | true | |
| `initiativeRule` | default | |
| `limitEquippedWeapons` | true | |
| `playerBrowser` | false | |
| `playerExperienceEditing` | true | players may type in their XP |
| `rangeAutoCalculation` | true | |
| `SLMethod` | default | |
| `soundPath` | systems/wfrp4e/sounds/ | |
| `testAbove100` | false | |
| `testDefaultDifficulty` | false | |
| `throwMoney` | true | |
| `uiaBleeding`, `uiaCrits`, `uiaShields` | true | **changed** (Dustin's Up in Arms rules) |
| `useGroupAdvantage` | false | |
| `useWoMChannelling`, `useWoMOvercast`, `useWoMInfluences` | true | **changed** (Dustin's Winds of Magic rules) |
| `weaponLength` | true | |
| hidden: `tableSettings` | 13 table ids | **changed** (section 3) |
| hidden: `firstLoad` | true | **changed**, the system's own |
| hidden: `systemMigrationVersion` | 11 | **changed**, the system's own |
| hidden: `homebrew` | every house rule off | `advantageBonus` 10 and `uiaCritsMod` 10, the defaults |
| hidden: `compendiumWorldItems` | true | |
| hidden: `editionSettings` | 5e options off | |
| hidden: `groupAdvantageValues` | players 0, enemies 0 | |
| hidden: `grudges`, `tables`, `tableVisibility`, `packSourceConfiguration` | empty | |
| hidden: `bugReportName` | empty | |
| client, hidden: `tableRollMode` | empty | |
| client, hidden: `theme` | classic fonts on | |

The `homebrew` house rules read: the three channelling ones from #61 and every "Moo" rule
(advantage, difficulty, conditions, criticals, SL damage, ranged damage, magic, overcasting,
miscasts, penetrating, qualities, shield AP, range bands, size damage, item changes): all off.

## 3. The table keys

| Key | Table it points at (exists) | Other world tables with that key |
| --- | --- | --- |
| `species` | Species | none |
| `minormis` | Minor Miscast Table (Winds of Magic) | Minor Miscast Table, its "Moo" version |
| `majormis` | Major Miscast Table (Winds of Magic) | Major Miscast Table, its "Moo" version |
| `mutatephys` | Physical Mutation | five more, among them the four "Expanded Physical Mutations" of the Chaos gods |
| `mutatemental` | Mental Corruption | five more, among them the four "Expanded Mental Mutations" |
| `oops` | Oops! Table | none |
| `wrath` | Wrath of the Gods Table | none |
| `doom` | Dooming | Dooming (Alternate) |
| `critarm` | Arm Critical Wounds (Up In Arms) | Critical Hits - Arm |
| `critleg` | Leg Critical Wounds (Up In Arms) | Critical Hits - Leg |
| `crithead` | Head Critical Wounds (Up In Arms) | Critical Hits - Head |
| `critbody` | Body Critical Wounds (Up In Arms) | Critical Hits - Body |
| `grimoire-miscast` | Grimoire Miscast Table | none |

Each key holds one id, the id is a world table, and the system's `findTable` returns that same
table. So the one-click rolls (miscasts, mutations, criticals, Oops!, Wrath of the Gods) roll the
tables Dustin's optional rules call for (#61 open question 12: yes).

## 4. GM Toolkit

Enabled, v9.2.0. All six Advantage settings are **on** (their default):
`automateOpposedTestAdvantage`, `automateDamageAdvantage`, `automateConditionAdvantage`,
`promptMomentumLoss`, `clearAdvantageCombatJoin`, `clearAdvantageCombatLeave`.

**(mine)** With `fight.js` moving Advantage for attacks and round ends, the first two and
`promptMomentumLoss` move it a second time, as #63 read. `promptMomentumLoss` opens its window in
the active GM's window, the hidden login (section 5), where nobody can answer it. Switching them is
a settings change, so it is #65's to decide (#63: all six off is the safe state while `fight.js`
owns Advantage; the one rule only GM Toolkit does is clearing Advantage on a new Condition).

## 5. Which GM login gets what

| | Value |
| --- | --- |
| Users, in list order | 0 Claude (GM, in), 1 Gamemaster (GM, in), 2 Dustin (Player), 3 Riki, 4 Sable |
| `game.users.activeGM` | **Claude** |
| First online GM in the list | **Claude** |
| The library's owner rule for an NPC ('Crusher' Braugen) | Claude |
| The same for a sandbox copy (Gundrik (Tutorial)) with no player in | Claude |

So with both GM logins in, the hidden login gets everything #61 listed for "the active GM" (the
Condition cards, the Blinded and Deafened countdown, the start and end lists, GM Toolkit's prompt)
and everything for "the owner" of an NPC (Stunned, Fear and other `endRound` dialogs). Dustin's
Gamemaster window gets only what every client gets (the Fear reminder, #61 bug 7). The trial saw it
happen (`round-end-trial.md`). Our own code (the narrator module) picks the table GM as the first
active GM not named Claude, so our code and the system's pick different windows.

**(mine)** Why Claude wins, and what would change it, is for #65: Foundry chooses the active GM among
the GMs online, and Claude comes first here. Whether giving the hidden login a lower GM role would
hand the round end to Dustin's window, and what the hidden login would lose by it, is not checked.

## 6. Diseases (#61 bug 9, #49)

17 disease items in the nine modules. "Rolls" means the system's dice parser accepts the text and rolls it.

| Disease | Module | Incubation | Duration |
| --- | --- | --- | --- |
| Minor Infection | core | rolls | rolls |
| Packer's Pox | core | rolls | rolls |
| **Blood Rot** | core | **"Instant": not dice** | rolls |
| Ratte Fever | core | rolls | rolls |
| Itching Pox | core | rolls | rolls |
| The Black Plague | core | rolls (minutes) | rolls |
| The Bloody Flux | core | rolls | rolls |
| Festering Wound | core | rolls | rolls |
| Galloping Trots | core | rolls (hours) | rolls |
| Blackbelly Fever | dwarfs | rolls | rolls |
| Foaming Lungrot | dwarfs | rolls | rolls |
| Spotted Green Brain Pox | middenheim | rolls (hours) | rolls |
| **Pneumonia** | eis | **"Instantaneous": not dice** | rolls |
| Common Cold | eis | rolls (hours) | rolls |
| Purple Brain Fever | eis | rolls (hours) | rolls |
| **Scurvy** | soc | **"Instant": not dice** | rolls |
| **Sea Sickness** | soc | **"Instant": not dice** | **empty** |

These four never start through the system (#61 bug 9): the start rolls the text, fails, and every
later click fails the same way. No world actor carries a disease today.

**Correction and fix (#49, 2026-11-27).** Lingering does not land on the failure: the system makes
its Festering Wound or Blood Rot with incubation 0 and already active (`disease.js:285-291`), and
the duration is rolled on the first click. Blood Rot from a Critical Wound (Up in Arms' Internal
Bleeding) does fail. The narrator module's `disease-start.js` now starts an Instant disease at once,
its duration rolled by the system (Sea Sickness: marked active, not rolled, a note to the GMs).
PC step PASSED at 6ae1608 (2026-11-27): the real Internal Bleeding, Pneumonia, Scurvy, Sea Sickness.

## 7. Scripted effects in the owned modules

Counted from each compendium entry built as a document (`getDocuments()`), as opening the
compendium does. The first two steps read the compendium's raw index instead and found no script
in any module: the index holds only a few fields of each effect (id, folder, image, name, sort,
type), and the scripts come with the full document. "Scripts" counts every script on an item's
effects (an actor's: on its own effects and its items').

| Module | Items | Items with scripts | Item scripts | Actors | Actors with scripts |
| --- | --- | --- | --- | --- | --- |
| core | 1,564 | 656 | 894 | 62 | 60 |
| wom (Winds of Magic) | 428 | 241 | 320 | 21 | 21 |
| up-in-arms | 209 | 38 | 44 | 9 | 9 |
| dwarfs | 225 | 113 | 179 | 38 | 26 |
| tribes | 61 | 36 | 57 | 49 | 49 |
| middenheim | 12 | 7 | 12 | 40 | 40 |
| eis (Enemy in Shadows) | 154 | 101 | 139 | 154 | 134 |
| soc (Sea of Claws) | 199 | 91 | 160 | 52 | 41 |
| zoo (Imperial Zoo) | 51 | 33 | 62 | 71 | 71 |
| **all nine** | **2,903** | **1,316** | **1,867** | **496** | **451** |

### By part of play (item types, all nine modules)

| Part of play | Item type | Items | With scripts | Scripts |
| --- | --- | --- | --- | --- |
| Magic | spell | 703 | 437 | 541 |
| | rune (Dwarfs) | 68 | 53 | 75 |
| | chanty (Sea of Claws) | 7 | 6 | 7 |
| Religion | prayer | 106 | 66 | 81 |
| Fighting | critical | 124 | 121 | 263 |
| | weapon | 207 | 46 | 66 |
| | ammunition | 52 | 11 | 11 |
| | armour | 23 | 12 | 17 |
| | injury | 27 | 27 | 43 |
| Characters and creatures | talent | 218 | 184 | 241 |
| | trait | 217 | 148 | 193 |
| | template (Up in Arms, Tribes) | 21 | 12 | 16 |
| | skill | 157 | 2 | 5 |
| | career | 471 | 0 | 0 |
| Corruption and psychology | mutation | 132 | 91 | 111 |
| | psychology | 10 | 5 | 7 |
| Health | disease | 17 | 17 | 47 |
| Gear | trapping | 258 | 60 | 125 |
| | container, money | 29 | 0 | 0 |
| Ships (Sea of Claws) | vehicleMod | 37 | 18 | 18 |
| | vehicleTest, vehicleRole | 19 | 0 | 0 |

### By trigger

Item scripts, all nine modules, most used first: dialog 474, immediate 399, addItems 187, manual
121, prepareData 80, applyDamage 61, no trigger 59, prePrepareData 57, rollWeaponTest 43, update 40,
preTakeDamage 39, takeDamage 33, rollTest 30, APCalc 28, prepareOwned 19, deleteEffect 18,
preApplyDamage 17, prePrepareItem 17, **endRound 15**, rollChannellingTest 14, **startTurn 13**, and
27 more with 8 or fewer each, among them **createToken 6**, endTurn 3, startCombat 2, endCombat 2
and preUpdate 1.

- **Old and new names.** The stored names are the old ones: `update` 40, `addItems` 187 and
  `preUpdate` 1 on items, and no item or actor script is stored as `updateDocument`, `onCreate` or
  `preUpdateDocument`. The library renames them when it loads a script, so both name the same
  thing. **(mine)** Our own code that looks for a trigger by name has to look for the old names in
  the stored data and the new ones in a loaded script.
- **The old effect format.** 48 scripts on module actors are still in the effect format older than
  the script list (a trigger and a script in the effect's flags): 42 on Imperial Zoo actors (among
  them `preApplyDamage`, `applyDamage`, `oneTime`, `update`, `rollTraitTest`), 4 on Winds of Magic
  actors (`prefillDialog`), 2 on Middenheim actors. None on items.
- **On the round** (what the trial in `round-end-trial.md` is about): `endRound` on 15 items (core
  7, wom 3, eis 2, up-in-arms, tribes and zoo 1 each) and at least 61 actors (zoo 18, eis 12, core 9,
  tribes 9, wom 7, soc 4, middenheim 2); `startTurn` on 13 items (soc 6, wom 5, dwarfs and zoo 1)
  and at least 47 actors (zoo 28, soc 12, wom 6, tribes 1); `createToken` on 6 items (wom 4, core
  1, eis 1) and on none of the actors' most used triggers. The actor counts are a floor: the read
  lists each module's 25 most used actor triggers. Each of these runs in its owner's window, so for an
  NPC in the hidden login (section 5).

### What the system leaves to the modules (#61 open question 6)

| Rule | In the modules |
| --- | --- |
| Casting in armour | **Not scripted.** 23 scripts name armour and casting; all are spells or a prayer that give armour (the Aethyric Armour of each lore, Purple Pall of Shyish, Forge and Transmutation of Chamon, Shield of Myrmidia). None applies the armour penalty to a cast. |
| Lore attributes | In the system's config, not on items: 12 of the 13 lores (below). |
| Hatred | Scripted (on opening a test's dialog; the talent also when it is added): the Core psychology item, talent and trait. |
| Animosity | Scripted (dialog): the Core trait and psychology item. |
| Prejudice | **Not scripted**: the Core trait and psychology item carry no script. |
| Frenzy | Scripted (`computeCharacteristics` and `update`): the Core psychology item, talent and trait. |
| Weapon poisons | 52 drug, poison and herb trappings, 38 of them scripted (Heartkill, Black Lotus, Spite, Witchbane and the rest). 11 scripts add the Poisoned Condition: Heartkill and Black Lotus (core), the Venom and Breath traits (core), Breath (Brimstone Fire) (dwarfs), the Spider Venom Arrow (tribes), and five Imperial Zoo items (Fell Dagger, Kiss of da Black Pit, Spite, Witchbane, Tide Blood). |
| Critical Wound Conditions | 124 Critical Wound items (core 80, Sea of Claws 36, Up in Arms 8); 121 have scripted effects, 40 of them add a Condition, and 2 effects are a Condition themselves. |

What the system's own config holds, read the same way in all three steps:

- 2,112 shared scripts that effects name by id (`[Script.<id>]`), 13 lore attributes, 15 symptom
  effects, 24 system effects, 15 status effects (the Conditions).
- **Lore attributes:** 12 of the 13 lores have a script: beasts (on casting), death, fire, life,
  light, witchcraft and Tzeentch (immediate), heavens, metal and shadow (on the damage modifiers),
  the Great Maw (two, on the cast test and on any test) and the Big Waaagh (immediate). Hedgecraft
  has none.

## 8. The world's own actors

218 actors, grouped by folder. "Scripts" counts every script on the actor's effects and on its items' effects.

| Group | Actors | With scripts | Scripts | Most used triggers |
| --- | --- | --- | --- | --- |
| Party PCs (Gundrik 5, Lambert 4, Miri 6) | 3 | 3 | 15 | dialog 10 |
| Sandbox copies (the same three) | 3 | 3 | 15 | dialog 10 |
| Sandbox people | 30 | 26 | 73 | immediate 30, dialog 21 |
| Night of Blood | 14 | 12 | 60 | manual 18, immediate 18, dialog 10 |
| Enemy in Shadows chapters 1 to 4, 6 to 9 | 75 | 65 | 417 | dialog 194 |
| The Pandemonium Carnival | 16 | 16 | 84 | dialog 41, manual 18 |
| Town Troublemakers, Road Riffraff, Road Wardens, On The Road | 24 | 23 | 146 | dialog 82 |
| The Affair of the Hidden Jewel | 9 | 9 | 37 | dialog 16 |
| Mounts and Vehicles | 19 | 10 | 45 | immediate 18, dialog 12, **endRound 5** |
| Daemons | 3 | 3 | 35 | manual 12 |
| Pregens | 6 | 6 | 28 | dialog 15 |
| Appendices | 2 | 2 | 90 | dialog 51, casting 16 |
| Build bin | 10 | 10 | 10 | immediate 10 |
| Places: cast, Foundry MCP Creatures, no folder | 4 | 3 | 11 | dialog 7 |

- **No hirelings yet** (no Hirelings folder or flag). **No world items** at all.
- **No `createToken` script** on any world actor, so #61 bug 10 (`round-end-trial.md`: it runs twice)
  touches nothing in the world today.
- **`endRound` scripts on world actors: 12.** Mounts and Vehicles 5, Chapter 2 - Mistaken Identity 4,
  Chapter 9 - The Darkest Hour 2, The Pandemonium Carnival 1. None on the PCs. **(mine)** An NPC with
  one of these in a fight runs it in the hidden login; one that asks for a test opens a dialog there
  that nobody sees, and that holds back the round's cards (`round-end-trial.md`, B).
- Triggers seen on world actors, all groups: dialog, immediate, manual, prepareData,
  prePrepareData, prepareItem, prePrepareItem, prePrepareItems, computeCharacteristics,
  computeEncumbrance, calculateSize, APCalc, woundCalc, preWoundCalc, applyDamage, takeDamage,
  preTakeDamage, rollTest, preRollTest, rollWeaponTest, rollCastTest, rollChannellingTest,
  opposedDefender, getInitiativeFormula, update, endRound, and a few with no trigger. No old-format
  names, no `addItems` or `onCreate`.
