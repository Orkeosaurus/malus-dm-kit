# Port list: what WFRP4e 10.2.1 would need

Thread "List what WFRP4e 10.2.1 would need" (Fable 5.2, 2026-12-28), outage plan item 12. It goes with
`wfrp4e-10-2-hold.md`: that brief's step "go through the files against the new code" is done here, ahead of time.

**Status: a list, not a build. The hold on 10.1.2 stays (Dustin, 2026-12-22). No code was changed.** Nothing here was run in
Foundry: the PC has no power. Every line below comes from reading the two versions of the system's code side by side.

## The short of it

- The update is smaller than feared. Of the 31 files of the narrator module that name 10.1.2 today (18 when the hold was
  set), **3 need a change, 2 should get a small one, 26 need none**: what they lean on is the same code in 10.2.1.
  Nine more files that name no version need a touch: two must, seven small.
- **Two things break with no error on screen**, and the hold brief's `grep` for "10.1.2" finds neither:
  1. **A creature's attack stops being an attack.** 10.2 moved a trait's "this does damage" mark. Our code asks the old
     mark in four places, so after the update a wolf's Bite or an Orc's Weapon is no attack to the fight engine.
  2. **The adventure loader writes a monster's damage where 10.2 no longer reads it.** A loaded stat block would hit with
     the compendium's number, not the book's.
- **One thing breaks loudly:** in 10.2.1 the system's own damage code throws when a vehicle reaches 0 Wounds. That is a
  fault in 10.2.1 itself, still there on the system's main branch on 2026-12-27.
- The first time a Gamemaster opens the world on 10.2 the system rewrites every sheet and item once (a migration). That
  needs the world backup first and one Gamemaster window, not two.
- Three other packages move with it: Warhammer Library 3.5.1 to 3.5.2 (required), and the Core Rulebook module, which
  has an 8.0.2 from the same weeks (the PC has 8.0.1).
- A newer system than 10.2.1 is likely by the time the hold lifts: its main branch has a month of unreleased work. The
  last section says how to run this comparison again in a few minutes.

## How this was made

- The system's code at tags `10.1.2` (2026-10-18), `10.2.0` (11-26) and `10.2.1` (11-28) of its public repo
  `moo-man/WFRP4e-FoundryVTT`, compared with `git diff`: 117 files, about 2,000 lines added. Most of it is the 5th
  edition's own code, styling and sheets. Warhammer Library the same way, tags `3.5.1`, `3.5.2`, `3.5.3`.
- Our side: every line in the repo that names 10.1.2, and a search of the whole module for each name that changed in
  the system (`rollable`, `specification`, `critModifier`, `lore`, `getSkillToUse`, `applyDamage`, `wfrp5e`, and so on).
- For each of our 31 files: the system function it names, and whether that function's file changed.

## What changed in the system, in our terms

| Change in 10.2 | Does it touch us |
| --- | --- |
| **Traits rebuilt.** `system.rollable` (value, damage, skill, rollCharacteristic, bonusCharacteristic, dice, attackType) gives way to `system.test.self`, `system.attack.type` and `system.attack.damage` (value, characteristic, dice, SL). New getters `isAttack`, `isRollable`. An attack trait's number leaves `specification.value` for `attack.damage.value`. `item.rollable` is gone. | **Yes, most of the work.** |
| **Edition settings split.** `editionSettings.use5e` is gone; seven switches instead (tests, careerAdvancement, advancementCosts, armourCriticals, darkDeals, resilienceResolve, ambitions), all defaulting to 4th edition ways. `game.wfrp5e` is now always an object; ask `game.wfrp5e.tests`. | No: our code never reads either. Another module that asks `if (game.wfrp5e)` would now think it is 5th edition. |
| **A Critical's modifier at damage time.** `applyDamage` hands its scripts a `critModifier` and builds the Critical link in a new function, `system.computeCriticalAt`. The link always carries a modifier now ("+0"). | Yes: vehicles (below), and one reading of ours. |
| **Healing from a test card only once** (`test.context.healingApplied`). | No: our healing never presses that button. |
| **A card drawn again keeps its author's view**, not that of whoever redraws it. | Yes, a gain: it is the fault `magic-pc.js` works around. |
| **Using an item.** A click on a trapping's, talent's or trait's picture on the sheet now "uses" it: it rolls its test, or posts a new kind of chat card (`item-use`) with the item's description, and can spend Advantage. | Small: the Book of Grudges, and Advantage spent outside the fight engine. |
| `WeaponModel.getSkillToUse`: the fallback "any skill with the weapon's group in brackets" now also asks for the right Characteristic (WS for melee, BS for ranged). | Yes, a gain, and one comment and one mock of ours go out of date. |
| Roll table results read by `documentUuid` only. | No: `fallen.js` already does. |
| Skills: `advances` and `modifier` default to 0 (a skill made with no modifier no longer totals NaN). | A gain; one PC test carries a workaround it no longer needs. |
| Experience log lines read "Name (2 → 3)", not "Name (1)". | No: `do.js` writes its own lines. |
| The winner of an opposed test, the weapon dialog (off hand, shooting into melee, Size), misfires, scatter, casting, channelling, prayers, round end, diseases, vehicles' sheets, mounts, Status, range bands, config tables. | **No change at all** in those files. |

## Must change

| File | What it leans on | What 10.2.1 does | What to change |
| --- | --- | --- | --- |
| `fight-table.js` (names no version) | `isAttack(test)`: a trait counts when `system.rollable.damage` | The migration sets `rollable.damage` to false on every sheet in the world; the truth is `system.isAttack` (or `system.attack.type`) | One helper here, used by the three files below: `item.system.isAttack ?? item.system.rollable?.damage`. It answers right on both versions and on all three shapes of trait the world will hold (see "World data") |
| `fight-attack.js` | Line 292: the weapons an NPC may attack with, traits picked by `rollable.damage`. The rest (the card's "Start Opposed" route, `setupTrait`, `setupWeapon`) is unchanged | As above: a creature with only trait attacks has nothing to attack with, and its "> Attack:" line is refused ("has no weapon or attack trait") | Use the helper |
| `effects.js` | Line 813: the same pick, for the effect files loaded ahead of a fight. Its reading of a cast's card (`system.testData`, the targets set aside) is unchanged | As above: a creature's blow is left out of what is loaded ahead | Use the helper |
| `tips-engine.js` (names no version) | Line 93: the same test, to tell an attack from a defence or a plain roll | As above: a creature's attack is read as a plain roll | Use the helper |
| `fight-vehicle.js`, and every other road to the system's `applyDamage` on a vehicle (`fight-harm.js` "> Damage:", a spell, a Blast) | `actor.applyDamage` on a vehicle | At 0 Wounds it calls `system.computeCriticalAt`, which only people and creatures have: it throws before the Wounds are written. A vehicle can no longer be brought to 0 Wounds by a blow | In one place, at start-up: give the vehicle's model a `computeCriticalAt` that answers the plain table and the modifier handed in, when it has none. Our own vehicle rules (`vehicle-engine.js` `vehicleCrit`, `vehicleDown`) then go on as now. First see whether the system has fixed it by then |
| `tools/adventure/build-change.mjs` | A book stat block's Weapon, Bite, Horns, Tail Attack or Tentacles number is written to `system.specification.value`, less the Strength Bonus | The damage is read from `system.attack.damage.value`; the specification is only words now | For those traits write `system.attack.damage.value` (a number, still less the Strength Bonus). Add the damage to the loader's read-back check, which compares the twelve numbers and would not see this |
| The version checks: `dm-kit/panel/check-config.json` `system_pin`, `test_check_malus.py`, `build-test/fight-engine/probe.mjs` line 96, `build-test/round-end/probe.mjs` line 56, `build-test/world-cli/trial.mjs` line 250 | The text "10.1.2" | They fail by design on any other version | Move them to the new version as the build's last cloud step, not its first: until then they are the guard |

## Should change (it still works, but drifts)

| File | Why |
| --- | --- |
| `fight-harm.js` line 272, `fight-settle.js` lines 260 and 276 | An attacker's own Critical: we read its modifier from `test.result.critModifier`. One of the system's scripts that used to add +20 there now adds it to `test.result.tables.critical.modifier` instead. Read that first, then the old place. Which talent or trait carries that script is in a premium module: look it up on the PC (script id `NnDq4miIPNEtZUWb`) |
| `magic.js` line 149 | The Winds of Magic overcast table is asked with the spell's whole list of Lores. The system now asks with the Lore chosen, else the first. The same for a spell of one Lore; differs for a spell of several |
| `magic-pc.js` `redraw` (line 308) | 10.2.1 fixes the fault it works around. The patch then finds nothing to put right and does no harm; take it out once the PC test shows a player's card stays readable after a Gamemaster redraws it |
| `ranged-skill.js` | The wrap still works and is still needed (Ranged (Engineering) for guns and bombs). Its header says the system takes "an engineer's Trade (Explosives) for a Bomb": 10.2.1 no longer does (Trade is not a Ballistic Skill skill), so such a thrower now rolls on bare Ballistic Skill with no Blast. That is the book. Correct the header and the copy of the system's code in `tools/test/ranged-skill.test.mjs` |
| `npc.js` line 134, `mount-fight.js` line 48, `psych.js` lines 99 and 137 | They show a trait as "Name (specification)". For Fear, Terror, Size, Flight and the like nothing changes. An attack trait loses its number in those lists on a migrated sheet: read the system's `DisplayName` |
| `grudges.js` | The Book of Grudges is a trapping on the sheet. In 10.2 a click on a trapping's picture posts its description to the chat. Check what that card shows for the Book, and whether a slip of the mouse beside our button can post it |
| `fight-rules.js` `parseApplied` | Reads the Critical link out of what `applyDamage` answers. The new link (`data-table="critrArm"`, always a modifier) still matches. Add the new form to `tools/test/fight.test.mjs` beside the 10.1.2 one |
| `build-test/fight-rules/test-fight-rules.mjs` line 580 | Gives a made skill every number because "a skill made with no modifier totals NaN". Fixed in 10.2. The numbers can stay; the comment goes out of date |

## Checked, no change needed

What each leans on sits in a system file that is the same in 10.2.1, or in lines of a changed file that did not move.

| File | Leans on | Why it holds |
| --- | --- | --- |
| `fight.js` | An attack with targets makes a handler message and flags the target; the next test is the defence; nothing is applied until `applyDamage`; hook `wfrp4e:applyDamage` | The opposed code is unchanged but for one 5th edition line. The hook is still called, with one more field |
| `fight-rules.js` | Misfire marks (`computeMisfire`), the -20 for shooting at the Engaged (`engagedModifier`) | `weapon-test.js` and `weapon-dialog.js` unchanged |
| `fight-odds.js` | The off hand's -20, the "ws" label on an unskilled shot, the words for a target's Size, a vehicle's Size by its Length | `weapon-dialog.js`, the English strings and the vehicle model unchanged |
| `fight-words.js` | `setupWeapon` on an unloaded Reload weapon throws | Still throws in 10.2.1: our guard stays |
| `fight-blast.js` | `actor.mainArmLoc`, a weapon's `Damage`, a Bomb as its own ammunition | Unchanged |
| `blast-engine.js` | The system scatters only the "throwing" group | Unchanged |
| `two-weapon-engine.js` | `WeaponDialog.computeFields`, `result.canDualWield`, the Dual Wield button | Unchanged |
| `options-engine.js` | Who wins an opposed test | `opposed-test.js` unchanged |
| `tests.js` | `setupExtendedTest` replaces the fields; the context kept as `preData.options` | Unchanged |
| `magic-engine.js`, `magic-dispel.js` | The system's own dispel rolls the cast's card again | Unchanged, so ours stays |
| `magic-pc.js` (the rest) | `preData.target`, a prayer's `postTest` taking a Sin, targets set aside in `context._targets` | `cast-test.js`, `prayer-test.js`, `channel-test.js` unchanged |
| `effects-data.js` | The list of weapon groups | The config file is unchanged. A premium module may add a group: the probe checks |
| `resolve-mark.js` | No script of a disabled effect runs; scripts gathered by trigger name; the trigger list | Warhammer Library 3.5.2 changes none of it; the trigger list is unchanged |
| `round-end.js` | The order of the round end; the Fear script that always throws | Both unchanged: our two patches stay |
| `disease-start.js` | A disease's incubation rolled as dice, "Instant" throws | `disease.js` unchanged, line numbers and all |
| `loot-engine.js`, `loot.js` | Status as a word or as tier and standing; `damageToItem`, `AP`, `APdamage` | Unchanged |
| `shop.js` | `Item#postItem` makes the card itself, public, unawaited | Unchanged |
| `ranges-engine.js`, `ranges.js` | `computeRangeBands` and the one-yard hole between bands | Same numbers in 4th edition ways. The hole is still there: the fix stays |
| `stack.js`, `dm-kit/foundry/scene-maker.js` | A rider's mount on the rider's sheet (`system.status.mount`) | Unchanged |
| `vehicle.js` | The system writes a sheet's size back to its tokens at every update | Unchanged, and it matters for the migration (below) |
| `vehicle-engine.js`, `sky-engine.js` | The Size table used for every vehicle in melee; Size from Length | Unchanged |
| `sail-table.js`, `aboard-engine.js` | The shape of a vehicle's Move and its passengers list | Unchanged |

## Outside the module

- **Cloud tests that copy the system's code or shapes.** They pass today because they hold a 10.1.2 copy; each needs the
  10.2.1 form beside or instead of it: `tools/test/small-fight.mjs` (the stand-in for the system's half of a fight),
  `effects.test.mjs` line 520 and `fight.test.mjs` line 642 (a Bite made with `rollable.damage`), `fight.test.mjs` line
  161 (what `applyDamage` answers), `ranges.test.mjs` (its copy of `computeRangeBands`), `ranged-skill.test.mjs`,
  `tools/test/world-cli-fake.mjs` and `adventure-fixture.mjs` (the version text).
- **PC tests that pick a creature's attack by `rollable.damage`** (eight: `engaged/test-engaged.mjs`,
  `held-hit/test-held-hit.mjs`, `effects/test-effects.mjs`, `effects/probe.mjs`, `mounts/test-skycraft.mjs`,
  `fight-engine/probe.mjs`, `fight-rules/test-fight-rules.mjs`, `vehicles/test-wrecks.mjs`): the same helper.
- **`tools/adventure/compendium-index.json`** was written from the compendia on 10.1.2. Write it again on the PC after
  the update (`build-test/adventure-loader/trial.mjs index`), since the Core module moves too.
- **`dm-kit/digests/foundry-auto-modifiers.md`** (what the system adds to a roll by itself, measured on 10.1.2) and
  **`dm-kit/foundry/injuries.json`** (what each injury's own effect does, probed on 10.1.2): the DM reads both. Run their
  probes again and correct any row that moved. Nothing in the code read says one did.
- **`docs/agents/world-change.md`** line 175 ("items that may ask", from the 10.1.2 source): one fix upstream touches it
  ("adding skills on non-PC characters"). Run the World CLI trial again.
- **Builds waiting on branches** (bug hunts, airship journeys, small fixes, sign-in start, practice scenes, the
  Encumbrance fix) were not read for this list: it covers `main` at `bde19ea`. Whichever merge first, run the search
  in the last section again.
- 10.2.1 does not fix the NaN Encumbrance: an item still has no default weight. `encumbrance-nan-fix.md` stands.

## World data: the migration

On the first Gamemaster load the system sees its migration number go from 11 to 12 and rewrites, once: every world item,
every world actor with its items and effects, world compendia, journals and tables.

- **World backup first** (workflow rule 4), and the 10.1.2 system folder copied to J: as the hold brief says. There is
  no way back from a migrated world but the backup.
- **One Gamemaster window.** The hidden Claude login and Dustin's own window are both Gamemasters, and each would start
  the migration. Open one, wait for "System Migration ... completed", then the other.
- **Three shapes of trait afterwards.** Sheets in the Actors list are rewritten (old mark off, number moved). Tokens
  not linked to a sheet are **not** migrated, and neither are the premium modules' compendia: those keep the old shape
  and the system translates them each time they load. A creature brought in from a compendium after the update carries
  both shapes at once. This is why our helper asks the system's own `isAttack` and never the raw field.
- **Token sizes.** The migration updates every sheet, and the system writes a sheet's size back to its tokens at every
  update. A horse in harness or a ship's marker we sized by hand may be reset. Note every token's width and height
  before, and compare after.
- **Our own flags** on sheets, items and scenes are not touched.

## What moves with it

| Package | On the PC | Needed | Note |
| --- | --- | --- | --- |
| WFRP4e system | 10.1.2 | 10.2.1 | Install by its own manifest link, never "Update All": `https://github.com/moo-man/WFRP4e-FoundryVTT/releases/download/10.2.1/system.json` |
| Warhammer Library | 3.5.1 | 3.5.2 at least (the system asks for it) | 3.5.2 is small: nothing we lean on. 3.5.3 (12-22) changes how an item's Conditions are passed to its bearer and adds a `skipScripts` option: take 3.5.2 for this build, 3.5.3 in its own |
| WFRP4e Core Rulebook module | 8.0.1 | 8.0.2 is out, from the same weeks as 10.2 | Its code is not public, so what changed could not be read. Check the other premium modules' pages for a release after 2026-11-26 too. Content already imported into Malus stays as it is |
| Foundry | 14.370 | no change | 10.2.1 names Foundry 14, as 10.1.2 does |

## Faults in 10.2.1 itself that bear on us

Seen in its code; all still on the system's main branch on 2026-12-27. Check each again against whatever version the
build takes.

1. **A vehicle at 0 Wounds throws** (above). Our patch covers it.
2. **A mounted rider's trait attack loses the mount's Strength.** `TraitModel.mountDamage` asks a field that does not
   exist and falls back to the plain damage, so a mounted creature striking with a trait would be short. Mounted
   fights (#111 Build 2) lean on the system's sum here: watch `mounts/test-mounted-fights.mjs`.
3. **A trait attack no longer rolls on its skill.** `TraitModel.getSkillToUse` asks `attack.skill`, which nothing
   fills, so a trait that named a skill rolls on the bare Characteristic.
4. **A trait with dice in its damage** (few have) throws inside the damage sum; the system catches it and the dice are
   left out.

None of these is ours to fix in the system. 2 to 4 are reasons to prefer a later release if one is out.

## The build, in order (one build, about two PC sittings)

1. Cloud: the helper and its four users; the vehicle patch; the loader's damage field; the "should change" rows; the
   mocks and fixtures in both shapes. All cloud checks green on a branch.
2. PC, with Dustin's yes and nobody in the game: world backup; copy `Data\systems\wfrp4e` and
   `Data\modules\warhammer-lib` to J:; note every token's size.
3. PC: Warhammer Library 3.5.2, then the system 10.2.1, then the Core module, each by its own link. Not "Update All".
4. PC: one Gamemaster window, wait for the migration, read the console for "Failed wfrp4e system migration".
5. PC: the probes first (`fight-engine/probe.mjs`, `round-end/probe.mjs`, `effects/probe.mjs`,
   `disease-and-healing/probe-poison.mjs`): they read the live system and say at once which fact moved.
6. Cloud: move the pin and the version checks; merge.
7. PC: the hold brief's list (`test-table-rules`, `test-engaged`, `test-fight-rules` all parts, the Sandbox check, one
   practice night), plus the three mounts tests, `test-wrecks`, `test-effects`, `test-loot`, the magic tests and one adventure-loader trial
   with a creature whose book damage differs from the compendium's.
8. The way back at any point before step 6: restore the world backup and the two folders from J:.

## What this list could not check

- Nothing ran in Foundry. A fact that only shows when the game runs (the order two things happen in, what a window
  draws) can still surprise: that is what step 5 is for.
- The premium modules' code and the Core module's 8.0.2 are not public.
- The two release pages on GitHub could not be opened (the fetch service's limit, not the site's). The commit list
  between the tags was read instead, and the code itself.
- Other modules in Malus (GM Toolkit, Item Piles' WFRP add-on, Token Action HUD WFRP4e, and the rest) were not read
  against 10.2. Token Action HUD carries a local patch an update may undo (`module-vetting-installed` in memory).

## If a later version is out by then

The comparison takes a few minutes in any cloud thread; public code, no login:

    git init sys && cd sys && git remote add origin https://github.com/moo-man/WFRP4e-FoundryVTT
    git fetch --depth 1 origin tag 10.1.2 tag <new>
    git diff --stat 10.1.2 <new> -- src scripts static/templates/chat static/lang/en.json system.json

Then, for each row of "Checked, no change needed", see that its system file is still not in that list (or that its lines
did not move), and search the module again for any name the new diff removes:

    grep -rnE "rollable|specification|critModifier|getSkillToUse|computeCriticalAt|wfrp5e|editionSettings" \
      dm-kit/voice/foundry-module/malus-narrator dm-kit/foundry tools dm-kit/build-test

The system files our code leans on most, to look at first: `src/documents/actor.js` (`applyDamage`, `setupTrait`),
`src/model/item/trait.js`, `src/model/item/weapon.js`, `src/apps/roll-dialog/weapon-dialog.js`,
`src/system/opposed-test.js`, `src/system/opposed-handler.js`, `src/system/rolls/` (all), `src/system/combat.js`,
`src/model/item/disease.js`, `src/model/actor/vehicle.js`, `src/system/migrations.js`, `src/hooks/ready.js`.
