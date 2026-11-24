# What the WFRP4e system automates outside an attack

Research for issue #61. Read 2026-11-24 from public source code only. Nothing here was run in Foundry.

**Sources.** WFRP4e system, tag `10.1.2` (commit `f8a378c`, github.com/moo-man/WFRP4e-FoundryVTT). Warhammer Library, tag `3.5.1` (commit `1507630`, github.com/moo-man/WarhammerLibrary-FVTT); the system's `system.json` asks for 3.5.1 or newer. Code references are `file:line` under `src/` of the system. A reference that starts with `lib:` is under `src/` of the library. Rules pages are from the Core Rulebook (via `wfrp4e-dm-rules-digest.md`). Premium module content was not read: where a part of play lives in premium effect scripts, the table says so and stops.

**Not repeated here:** attacks, damage, and what Foundry adds to a test's target (`dm-kit/digests/foundry-auto-modifiers.md`).

## Words used in the tables

- **By itself:** the system does it with no click.
- **One click:** a button or link on a chat card or a sheet.
- **Chat command:** typed in chat. The form is `/name value key=value key=value`. The first bare word is the default argument (`lib:system/commands.js:65-100`). `/help` lists all of them.
- **Clicker's window:** the test dialog opens for the user who clicked or whose code called the function. A macro on the GM's login counts as the GM.
- **Owner's window:** the library picks one online user per actor: the player who has it as assigned character, else the first online player with Owner permission, else an online GM (`lib:util/utility.js:196-226`). So an NPC's prompt lands in the GM's window, and so does a PC's when its player is offline.
- A test dialog that is closed returns nothing. Most callers then fail with a console error and do nothing more (see Bugs, 6).

## Settings that matter here

All are world settings in `hooks/init.js`. "House rules" are fields of the one `homebrew` setting (`apps/homebrew-settings.js:22-49`), all off by default.

| Key | Default | What it switches | Code |
| --- | --- | --- | --- |
| `useWoMChannelling` | false | Winds of Magic channelling (on in this world) | `hooks/init.js:435` |
| `useWoMOvercast` | false | Winds of Magic overcasting (on in this world) | `hooks/init.js:426` |
| `useWoMInfluences` | false | Winds of Magic Malignant Influences (on in this world) | `hooks/init.js:444` |
| `uiaBleeding` | false | Up in Arms Bleeding (on in this world) | `hooks/init.js:369` |
| `extendedTests` | false | An SL of 0 counts as +1 or -1 on Extended and Channelling tests | `hooks/init.js:218` |
| `criticalsFumblesOnAllTests` | false | Doubles are criticals and fumbles on every test | `hooks/init.js:207` |
| `automaticSuccess` / `automaticFailure` | 5 / 96 | Rolls that always pass or fail | `hooks/init.js:151,161` |
| `playerExperienceEditing` | true | Players may type in their XP fields | `hooks/init.js:314` |
| `throwMoney` | true | Coin dice animation on pay and credit (needs Dice So Nice) | `hooks/init.js:344` |
| `focusOnTurnStart` | true | GM's view selects the token whose turn starts | `hooks/init.js:267` |
| `displayRoundSummary` | true | Nothing. Registered, never read | `hooks/init.js:257` |
| `tableSettings` | ids | Which roll table each key uses (`minormis`, `majormis`, `wrath`, `mutatephys`, `mutatemental`, ...) | `apps/table-settings.js:29-41` |
| house: `channelingNegativeSLTests` | false | A failed Channelling test takes no SL away | `system/rolls/channel-test.js:282` |
| house: `partialChannelling` | false | Channelled SL lowers the CN before it reaches it (WoM Channelling does the same) | `system/rolls/cast-test.js:93` |
| house: `channellingIngredients` | false | Ingredients also work on Channelling tests | `system/rolls/channel-test.js:246,348` |

## Casting and channelling (Core p233-238)

The player starts both from the spell on their sheet. The dialog and the roll are in the roller's own window.

| What happens | How | Setting (key, default) | Who gets the prompt | Code |
| --- | --- | --- | --- | --- |
| Casting test rolls Language (Magick), or Int with no skill. Targets are set aside, so no opposed test starts. | One click on the sheet | none | Clicker | `apps/roll-dialog/cast-dialog.js:49-84`, `system/rolls/cast-test.js:31-36` |
| Advantage is added to casting and not to channelling. | By itself | house `mooMagicAdvantage` (false) swaps them | none | `cast-dialog.js:94-105`, `channelling-dialog.js:115-126` |
| CN is lowered by SL already channelled. With SL at or over CN the CN is 0. | By itself | `useWoMChannelling` (false) or house `partialChannelling`: any channelled SL lowers the CN | none | `cast-test.js:93-103` |
| Cast fails after channelling: +1 miscast. | By itself | none | none | `cast-test.js:118-125` |
| Failed double or 100: +1 miscast. Critical cast (passed double): +1 miscast and a "Critical Cast" link that posts the choices. Passed double below CN: Total Power, cast anyway, +1 miscast. | By itself; the choice is one click | none | Anyone who sees the card can click the link | `cast-test.js:127-195`, `system/utility-wfrp4e.js:571-578` |
| Witchcraft lore: +1 miscast on every cast and channel. | By itself | none | none | `cast-test.js:108-112`, `channel-test.js:76-80` |
| Miscast count becomes a label on the card: 1 Minor, 2 Major, 3 or more Major. An ingredient with stock left drops it one step (1 becomes nothing). | By itself | house `mooCatastrophicMiscasts` (false) adds Catastrophic | none | `system/rolls/test-wfrp4e.js:1045-1110` |
| The miscast is **not** rolled. The label is a link that rolls the table and posts the result. Nothing is applied to the actor. | One click | `tableSettings.minormis`, `.majormis` | Anyone who sees the card | `cast-test.js:340-402`, `utility-wfrp4e.js:565-605` |
| One ingredient is used up per cast (not on a reroll or edit). | By itself | none | none | `cast-test.js:415-417` |
| After the cast, channelled SL goes back to 0. With WoM Channelling every spell of that lore is reset. | By itself | `useWoMChannelling` (false) | none | `cast-test.js:437-457` |
| Overcast, Core: 1 overcast per 2 SL over CN. Buttons on the card spend them on range, targets, duration, other. | One click each | `useWoMOvercast` (false) | Message owner or author only (the roller, or a GM) | `cast-test.js:245-249`, `model/message/test.js:72-110` |
| Overcast, Winds of Magic: 1 point per SL over CN, plus the tens die on Total Power. Each button costs what the lore's table says, and the SL shown on the card drops by the points spent. Damage overcast is added to the damage. | One click each | `useWoMOvercast` (false) | Same | `system/rolls/wom-cast-test.js:13-42,77-196`, `system/config-wfrp4e.js:1009-1058` |
| "Use" on the cast card posts a spell card with final range, duration and targets. It fires the `castSpellPrayer` trigger and the targets' `targeted` trigger. | One click | none | Clicker | `model/message/test.js:157-160`, `model/message/magic.js:344-395` |
| Spell damage is applied only from "Apply Damage" on that spell card. | One click | none | A user who owns every target token (a GM for NPCs) | `model/message/magic.js:121-144` |
| Dispel: a button on the cast card rolls Language (Magick) for the clicker's selected token or assigned character and takes its SL off the cast. | One click | none | Clicker. Hidden from the caster's own player | `model/message/test.js:162-181`, `documents/actor.js:243-253`, `hooks/chat.js:33-36` |
| Channelling test uses the Channelling skill for the wind, or WP with no skill. | One click on the sheet | none | Clicker | `apps/roll-dialog/channelling-dialog.js:49-106` |
| Channelled SL is written to the spell. A failed test takes its negative SL away. With WoM Channelling the SL is copied to the other spells that share it. | By itself | house `channelingNegativeSLTests` (false) stops the loss | none | `channel-test.js:253-341,379-398`, `model/item/spell.js:139-145` |
| Channelling fumble. Core: a failed double, a failed roll ending in 0, or 100 gives +2 (Major). WoM: only a failed double or 100, and +1 (Minor). | By itself | `useWoMChannelling` (false) | none | `channel-test.js:83-124` |
| Critical channel (passed double): +1 miscast. Core: SL jumps to the CN. WoM: adds WP Bonus to the SL instead. | By itself | `useWoMChannelling` (false) | none | `channel-test.js:131-137,302-316` |
| "Channel until success" tick box in the dialog: the system keeps rolling, one card per roll, until SL reaches CN or a miscast shows. | One click | none | Clicker | `channel-test.js:48-67` |
| Malignant Influence is a tick box in the cast and channel dialogs. The system never ticks it. Ticked, Core: a units die of 8 gives +1 miscast. Ticked, WoM: any failed test gives +1 miscast. | Tick box, then by itself | `useWoMInfluences` (false) | Clicker | `cast-test.js:228-243`, `channel-test.js:218-233` |
| Memorising a spell on the sheet asks whether to pay its XP cost. | By itself when the spell changes | none | The user who made the change | `model/item/spell.js:158,223`, `system/advancement.js:168` |

Not in the system's code: the armour penalty to casting, lore attributes, and each spell's own effect. If they are automated, premium effect scripts do it.

## Prayers (Core p217-228)

| What happens | How | Setting | Who gets the prompt | Code |
| --- | --- | --- | --- | --- |
| Prayer test from the sheet. | One click | none | Clicker | `documents/actor.js:205-208` |
| Wrath of the Gods is flagged on a failed double, and on any roll (pass or fail) whose units die is at or under current Sin. A 0 counts as 10. | By itself | none | none | `system/rolls/prayer-test.js:63-90` |
| The Wrath roll is **not** made. The card shows a link that rolls the table at +10 per Sin point. Nothing is applied. | One click | `tableSettings.wrath` | Anyone who sees the card | `prayer-test.js:130-142` |
| Sin drops by 1 when Wrath is flagged. | By itself | none | none | `prayer-test.js:144-151` |
| Sin is never added by the system. It is a number on the sheet. | not automated | none | none | (no writer other than `prayer-test.js:148`) |
| Overcasts: 1 per 2 SL, spent with buttons on the card. "Use" and "Apply Damage" work as for spells. | One click each | none | Message owner or author | `prayer-test.js:92-94,155-161` |
| Gaining a miracle asks whether to pay XP. | By itself when the item is added | none | The user who added it | `model/item/prayer.js:143`, `system/advancement.js:200` |

## Psychology (Core p190-191)

| What happens | How | Setting | Who gets the prompt | Code |
| --- | --- | --- | --- | --- |
| `/fear <rating> source=<name>` and `/terror <rating> source=<name>` post a card with an Apply button. The `@Fear[rating,name]` and `@Terror[rating,name]` links in text do the same. Anyone can type them. | Chat command or one click | none | No prompt yet | `hooks/commands.js:114-129`, `model/message/psych.js:17-85`, `utility-wfrp4e.js:709-720` |
| Apply on the card. A player: it applies to their assigned character. A GM: to every targeted or selected token. | One click | none | Clicker. A GM who applies it to PCs rolls the PCs' tests in the GM's window | `model/message/psych.js:94-136` |
| Fear applied: an Extended Test item "Fear" (Cool, target = rating) is put on the actor with a Fear effect, and the first Cool test dialog opens at once. | By itself after Apply | none | Clicker | `documents/actor.js:1208-1218`, `config-wfrp4e.js:1312-1375` |
| While afraid: -1 SL on tests when the roller's first target has the same name as the Fear source. With no target or another name it is listed unticked. | By itself in the dialog | none | none | `config-wfrp4e.js:1338-1346` |
| At each round's end the Fear effect opens the Cool test again. When SL reaches the rating the item deletes itself and the Fear is gone. | By itself (the `endRound` trigger) | none | Owner's window. For an NPC that is the GM | `config-wfrp4e.js:1359-1370`, `test-wfrp4e.js:790-852` |
| A "these actors can test to overcome Fear" reminder is posted each round. | By itself | none | Public chat | `system/combat.js:313-327` |
| Terror applied: a Cool test dialog. On a fail, Broken = rating + SL below 0. Then Fear at the same rating is applied either way, which opens the Fear dialog too. | By itself after Apply | none | Clicker, two dialogs in a row | `documents/actor.js:1221-1229`, `config-wfrp4e.js:1377-1402` |
| Combat start: the GM is whispered a list of combatants with the Fear or Terror trait as `@Fear`/`@Terror` links, plus who causes Fear or Terror by Size and to whom. | By itself | none | GM whisper, no prompt | `system/combat.js:70-172` |
| The Cool test to approach a feared creature, and Broken when it approaches. | not automated | none | none | (no code) |
| Hatred, Animosity, Prejudice, Frenzy: the system has a `psychology` item type that only holds text. Anything they do comes from premium effect scripts. | not in the system | none | none | `model/item/psychology.js` |
| Broken is never tested for removal by the system. Removing the last Broken adds Fatigued. | By itself on removal | house `mooConditions` (false) is meant to stop the Fatigued | none | `documents/actor.js:1198-1201` |

## Corruption and mutation (Core p182-185)

| What happens | How | Setting | Who gets the prompt | Code |
| --- | --- | --- | --- | --- |
| `/corruption <strength> skill=<skill> source=<text>` (strength is minor, moderate or major; skill is cool or endurance) posts an exposure card with a Resist button. The `@Corruption[minor]` link does the same. Anyone can type it. | Chat command or one click | none | No prompt yet | `hooks/commands.js:106-113`, `model/message/corruption.js:16-38` |
| Resist. A player: their assigned character. A GM: targeted tokens. If the card names no skill, a small dialog asks Cool or Endurance first. Then the test dialog. | One click | none | Clicker | `model/message/corruption.js:46-61`, `documents/actor.js:966-995` |
| Corruption gained is worked out and written to the sheet. Minor: 1 on a fail. Moderate: 2 on a fail, 1 on a pass under 2 SL. Major: 3 on a fail, 2 under 2 SL, 1 under 4 SL. A Fortune reroll takes the first result back. | By itself | none | Result whispered to the GM | `test-wfrp4e.js:708-770` |
| Corruption over the limit (TB + WPB by auto-calc): an Endurance "mutate" test dialog opens whenever the value changes while over. | By itself | none | The user whose update changed the value. If a GM macro sets it, the GM | `model/actor/character.js:65-71,355-370` |
| Mutate test failed: corruption drops by WPB, and a whispered message says to roll with an `@Table[corruption]` link. The mutation is **not** rolled or added. Passed: a "held off" message. | By itself; the table roll is one click | `tableSettings.mutatephys`, `.mutatemental` | Anyone who sees the message | `test-wfrp4e.js:772-788` |
| Dark Deal (right-click a test card): +1 Corruption and a reroll. | One click | none | Message owner or GM | `test-wfrp4e.js:1277-1288`, `hooks/entryContext.js:266` |
| A critical with a Warpstone weapon adds an `@Corruption[minor]` link to the card. | By itself | none | none | `test-wfrp4e.js:526-528` |
| Combat end: the GM is whispered a count of combatants with the Corruption trait, with three `@Corruption` links. | By itself | none | GM whisper | `system/combat.js:174-212` |

## Disease, poison and infection (Core p186-189)

| What happens | How | Setting | Who gets the prompt | Code |
| --- | --- | --- | --- | --- |
| A disease item added to an actor rolls its incubation formula at once and whispers the roll to the GM. | By itself | none | none | `model/item/disease.js:72-82,165-192` |
| Time does not advance a disease. On the sheet, left click takes 1 off the counter and right click adds 1. | One click per day | none | none | `sheets/actor/standard-sheet.js:404-406`, `disease.js:194-243` |
| Incubation reaches 0: duration is rolled and the disease becomes active. Symptom effects apply only while it is active. | By itself on that click | none | none | `disease.js:227-241,308-311` |
| Symptoms are built from the item's symptom text, from a table the Core module fills in. | By itself when the text changes | none | none | `disease.js:66-69,125-163`, `config-wfrp4e.js:1090` |
| Duration reaches 0: the disease is removed. With the Lingering symptom an Endurance test dialog opens first. Fail by 0-1 SL: 1d10 more days. By 2-5: Festering Wound is added. By 6 or more: Blood Rot is added. | By itself on that click | none | Clicker | `disease.js:245-305` |
| Contraction tests are not prompted. Combat end: the GM is whispered a count of combatants with the Disease trait. | By itself | none | GM whisper | `system/combat.js:238-274` |
| Infection: every Critical Wound item made by a GM during a combat notes the actor. Combat end: the GM is whispered the list and the Endurance test to make. The test is not rolled. | By itself | none | GM whisper | `model/item/critical.js:64-68`, `system/combat.js:214-236` |
| Poisoned Condition: see Conditions. There is no poison item type. Weapon poisons and their resist tests are premium effect scripts. | not in the system | none | none | |
| An effect that has a resist ("avoid") test asks for it when it is created on the target. | By itself | none | Owner's window of the target | `lib:document/actor.js:147-178`, `lib:document/effect.js:248-254,343-366` |

## Injuries and healing (Core p172-181)

| What happens | How | Setting | Who gets the prompt | Code |
| --- | --- | --- | --- | --- |
| A Critical Wound item added to an actor takes its own Wounds off the sheet at once. "Death" sets Wounds to 0. | By itself | none | none | `model/item/critical.js:45-78` |
| A critical's Conditions and penalties come from the item's own effects (premium content). Conditions on an item are moved to the actor so they outlast it. | By itself | none | Owner's window, if an effect asks for a test | `documents/item.js:104-119` |
| An injury item has a duration counter like a disease: click to count down. A text formula is rolled on the first click. | One click per day | none | none | `model/item/injury.js:63-100` |
| Rest (button on the character sheet): an Endurance test. The card shows "Apply Healing" for SL + TB, minimum 0. | One click, then one click | none | Clicker. Apply works for an owner of the actor | `sheets/actor/character-sheet.js:216-229`, `test-wfrp4e.js:573-575`, `model/message/test.js:112-128` |
| Heal skill tests, surgery, and medical attention add nothing by themselves. Wounds are typed on the sheet. | not automated | none | none | (no code) |
| Unconscious added also adds Prone. Unconscious removed adds Fatigued. | By itself | none | none | `documents/actor.js:1153-1154,1189-1190` |

## Conditions at a round's or turn's end (Core p167-169)

The triggers run only when the combat moves **forward** (Next Turn or Next Round), not when it is stepped back (`lib:util/combat-helpers.js:59`). Order at a round change: last combatant's end turn, first combatant's start turn, end round, start round (`lib:util/combat-helpers.js:70-112`).

| What happens | How | Setting | Who gets the prompt | Code |
| --- | --- | --- | --- | --- |
| End of round: for each combatant with Bleeding, Poisoned or Ablaze, one chat card with an "Apply" button. The damage is **not** applied until someone clicks. | Card by itself; the effect is one click per card | none | Any owner of that actor: a GM, or the PC's player | `system/combat.js:276-292`, `documents/message.js:90-109` |
| Bleeding, clicked: lose 1 Wound per Bleeding, ignoring TB and AP. At 0 Wounds Core gives Unconscious at once. Up in Arms rolls an Endurance test first and gives Unconscious on a fail. While Unconscious: a d100 at or under Bleeding x 10 means Dead; a double removes 1 Bleeding. | One click | `uiaBleeding` (false; on here) | The clicker gets the Endurance dialog | `config-wfrp4e.js:1907-1975` |
| Poisoned, clicked: lose 1 Wound per Poisoned, ignoring TB and AP. Nothing more at 0 Wounds. | One click | none | none | `config-wfrp4e.js:1991-2018` |
| Ablaze, clicked: 1d10 + (Ablaze - 1) damage to the least armoured location, less TB and AP, at least 1. | One click | none | none | `config-wfrp4e.js:2043-2084` |
| The damage itself runs on the owner's client: a GM's click on a PC's card is sent to that player's client. | By itself | none | none | `documents/actor.js:907-918`, `system/socket-handlers.js:24-27` |
| Stunned: at each round's end an Endurance test dialog opens. A pass removes SL + 1 Stunned. | By itself (the `endRound` trigger) | none | Owner's window. For an NPC that is the GM | `config-wfrp4e.js:2133-2144` |
| Removing the last Bleeding, Poisoned or Broken adds Fatigued. Removing the last Stunned adds Fatigued unless already Fatigued. | By itself | house `mooConditions` (false) | none | `documents/actor.js:1193-1205` |
| Blinded and Deafened lose 1 at every second round's end, counted from the round they were given. A chat line says so. | By itself | none | none | `documents/actor.js:1140-1143`, `system/combat.js:294-310` |
| Start of turn: the "dual wielder" marker is cleared, and the GM's view selects the token. No Condition in the system uses a start-turn or end-turn card. | By itself | `focusOnTurnStart` (true) | none | `system/combat.js:17-68` |
| Combat ends (the combat is deleted): every combatant's Advantage is set to 0. | By itself | none | none | `system/combat.js:329-340` |
| A Condition token icon: left click adds 1, right click removes 1. `@Condition[name]` in a chat message adds an "Apply" button that gives it to the clicker's targets, or to their own character with no target. | One click | none | none | `documents/actor.js:1069-1085`, `documents/message.js:70-88,155-184` |
| `/cond <name>` posts the Condition's rules text. | Chat command | none | none | `hooks/commands.js:48-67` |

### What a round or turn change runs, and where

Everything hangs on Foundry's `updateCombat` and `deleteCombat` hooks, which reach every logged-in client (`lib:hooks/combat.js:5-15`). Each piece then decides for itself which client acts.

| Step | What runs | Which window | Code |
| --- | --- | --- | --- |
| Combat is started (round 1, turn 0) | `startCombat` and `startRound` scripts for every combatant. The whispered Fear, Terror and Size list. The first combatant gets **no** `startTurn` here. | Scripts: each actor's owner. List: the active GM | `lib:hooks/combat.js:9-15`, `lib:util/combat-helpers.js:27-38`, `system/combat.js:70-105` |
| Any turn or round change, forward or back | `updateCombat` scripts for every combatant | Each actor's owner | `lib:util/combat-helpers.js:51-57` |
| Forward turn change | `endTurn` scripts for the combatant who just acted, then `startTurn` scripts for the new one. The system's start-turn step (clear dual wielder, select the token, a sound). | Scripts: that actor's owner. System step: the active GM | `lib:util/combat-helpers.js:59-89`, `system/combat.js:17-68` |
| Forward round change (after the turn steps above) | `endRound` scripts for every combatant: this is where Stunned and Fear open their test dialogs. The Bleeding, Poisoned and Ablaze cards. The Blinded and Deafened countdown. The Fear reminder. Then `startRound` scripts. | Scripts and their dialogs: each actor's owner. Cards and countdown: the active GM. Reminder: every client (Bugs, 7) | `lib:util/combat-helpers.js:91-112`, `system/combat.js:276-327` |
| Stepping back a turn or round | Only `updateCombat` scripts. No cards, no tests, nothing is undone. | Each actor's owner | `lib:util/combat-helpers.js:59` |
| Combat is deleted | `endCombat` scripts. Advantage to 0. The whispered Corruption, Infection and Disease reminders. | Scripts: each actor's owner. The rest: the active GM | `lib:util/combat-helpers.js:40-47`, `system/combat.js:10,174-274,329-340` |

- **"Owner" and "active GM" can be two different logins.** Owner-only scripts fall back to the first online GM in the user list (`lib:util/utility.js:219-223`). The system's own steps run on Foundry's `game.users.activeGM` (`hooks/ready.js:38-40`). With two GM logins online (Dustin's and the hidden one) these may not be the same window.
- **With no GM online** the system's steps do nothing, and its GM check itself throws because there is no active GM to compare with (`hooks/ready.js:39`). Owner-only scripts for a PC still run in that player's window.
- **Nothing checks who is in the encounter.** The code never looks for hostile combatants and has no minimum count. An encounter of friendly tokens only, or of one token, runs all of the above: with one combatant every Next Turn is also a round change, so that token gets `endTurn`, `startTurn`, `endRound` and `startRound` each time. Disposition is read only to build the Size fear list at combat start (`system/combat.js:126-131`).
- **The encounter must be started and moved forward.** Adding combatants without Begin Combat runs nothing. A combatant with no actor is skipped by the scripts (`lib:util/combat-helpers.js:53,74,84,97`) but would stop the system's end-of-round pass (`system/combat.js:283` reads `turn.actor.effects`).
- **Each `startTurn` and `endTurn` fires at most once per combatant per round**, tracked in the browser's memory (`lib:util/combat-helpers.js:14-23,72-88`). The matching guard for rounds is written so that it always passes (`lib:util/combat-helpers.js:93,103`), so every forward round change fires.
- **Nothing in the system counts rounds without the tracker.** There is no world-time hook in either repo. The Blinded and Deafened countdown reads the tracker's round number (`documents/actor.js:1140-1143`). Bleeding, Poisoned, Ablaze, Stunned and Fear do nothing outside an encounter unless someone runs them by hand. The Condition card's button also needs the encounter to still exist and be the one the clicker is viewing (`documents/message.js:92-94`).
- An effect applied from a spell or prayer can carry a duration in rounds or in time units (`system/effect-wfrp4e.js:97-130`). Foundry's own clock expires it, and the library then deletes it and says so (`lib:document/effect.js:140-147`). This was read, not run: a duration in rounds should only count down in a tracker.

## Money

| What happens | How | Setting | Who gets the prompt | Code |
| --- | --- | --- | --- | --- |
| A player types `/pay 12ss for=Room`: the money comes off their assigned character at once, with change made if needed, and a chat line says so. | Chat command | `throwMoney` (true) for the dice animation | none | `model/message/pay.js:24-33`, `apps/market-wfrp4e.js:257-338` |
| A GM types `/pay 12ss for=Room`: a public pay request card with a Pay button. | Chat command, then one click | none | A player's click pays from their selected token or assigned character. A GM's click pays from the GM's targeted or selected tokens | `model/message/pay.js:34-107` |
| A GM types `/pay 12ss target=<actor name>`: if that actor's player is online, the card is whispered to that player. If not, or it is an NPC, the money is taken at once. | Chat command | none | That player, or nobody | `model/message/pay.js:36-52` |
| Not enough money: nothing is taken and the chat line shows what is needed and what is held. | By itself | none | none | `market-wfrp4e.js:296-302` |
| A GM types `/credit 100gc reason=Bounty`: a card with one Receive button. `mode=each`: one button per online player, each for the full amount. `split=3`: three buttons, each for a third. Players cannot use `/credit`. | Chat command, then one click | none | A player's click credits their assigned character. A GM's click credits the first targeted or selected token | `model/message/credit.js:26-102,131-159` |
| A claimed Receive button shows who took it and cannot be taken twice. | By itself | none | none | `model/item/money.js:38-41`, `credit.js:104-122` |
| `@Pay[...]` and `@Credit[...]` links in text run the same commands. | One click | none | as above | `utility-wfrp4e.js:684-695` |
| Income (button on the character sheet): rolls the career's earning skill. A pass earns the full roll (2d10 brass, 1d10 silver, or Standing in gold); a fail above -6 SL earns half; worse earns nothing. The amount is **not** added to the purse: it is dragged from the card to the sheet. | One click, then a drag | none | Clicker | `sheets/actor/character-sheet.js:232-278`, `test-wfrp4e.js:656-705`, `market-wfrp4e.js:591-628`, `sheets/actor/base.js:469-472` |
| An item posted to chat has Pay (takes the price, gives the item), Haggle up and down by 10%, and Roll Availability. | One click | none | Clicker | `model/message/posted-item.js:82-125` |
| `/avail <rarity> size=<size> modifier=<n>` (size is village, town or city) rolls availability and stock. The words must be lower case. | Chat command | none | none | `hooks/commands.js:95-105`, `market-wfrp4e.js:15-67` |
| `/trade` opens the river trade dialog for the typer. It needs trade data that modules supply. | Chat command | none | Typer | `hooks/commands.js:146-152`, `system/trade/trade-manager.js:72-134` |
| Sheet buttons: break 1 gold into 20 silver or 1 silver into 12 brass, and consolidate coins. | One click | none | none | `sheets/actor/base.js:929-937` |

For a macro on the GM's login: `game.wfrp4e.market.directPayCommand("3ss", actor)` takes money with no card (`market-wfrp4e.js:219-224`). `creditCommand(amount, actor)` returns the changed coin items and the caller must save them (`market-wfrp4e.js:167-212`).

## XP and advancement

| What happens | How | Setting | Who gets the prompt | Code |
| --- | --- | --- | --- | --- |
| `/exp <amount> reason=<text>` posts a reward card with a Receive button. The `@Exp[...]` link does the same. Anyone can type it. | Chat command, then one click | none | A player's click awards their assigned character. A GM's click awards targeted or selected tokens | `hooks/commands.js:130-137`, `model/message/xp.js:20-107` |
| Receiving adds to total XP, writes the XP log, and posts a chat line. | By itself | none | none | `model/actor/character.js:260-268` |
| A macro can call `actor.system.awardExp(amount, reason)` with no card. | Code | none | none | `model/actor/character.js:260` |
| Advance buttons on the sheet (characteristic, skill, talent): left click spends the XP, logs it and raises the value; it refuses with an error when XP is short. Right click refunds. A talent costs 100 x (times taken + 1). | One click | none | none | `sheets/actor/character-sheet.js:280-401`, `system/advancement.js:25-73` |
| Typing a new advances number for a skill or characteristic asks whether to charge XP for it. | By itself on the edit | none | The user who typed | `model/item/skill.js:111`, `model/actor/character.js:53`, `advancement.js:75-160` |
| Typing in the XP total or spent fields asks for a reason and logs it. | By itself on the edit | `playerExperienceEditing` (true) lets players do it | The user who typed | `character.js:282-304`, `character-sheet.js:48` |
| "Advance career" and "change career" buttons on the sheet open the career tools. | One click | none | Clicker | `character-sheet.js:189-197` |

## Extended tests (Core p155)

| What happens | How | Setting | Who gets the prompt | Code |
| --- | --- | --- | --- | --- |
| An Extended Test is an item on the actor with a skill or characteristic, a difficulty and a target SL. Clicking it on the sheet opens the test and rolls. | One click | none | Clicker | `sheets/actor/base.js:755-756`, `documents/actor.js:274-294` |
| The SL is added to the item. A negative SL is taken away only if the item says "failing decreases", and goes below 0 only if it allows negatives. The card shows "current / target". | By itself | `extendedTests` (false) is meant to turn 0 SL into +1 or -1 (see Bugs, 3) | none | `test-wfrp4e.js:790-852` |
| At the target the item does what its "completion" says: stay, reset to 0, or delete itself. | By itself | none | none | `test-wfrp4e.js:818-850`, `config-wfrp4e.js:1226` |
| The test is whispered to the GM if the item is set to hide the test or the progress. | By itself | none | none | `documents/actor.js:276` |
| Reloading a slow weapon makes its own Extended Test item and loads the weapon when it completes. | By itself | none | Clicker | `documents/actor.js:297-307,1010-1061` |
| Fear and Channelling are built on the same mechanism. | | | | see above |

## Endeavours and downtime (Core p192-201)

| What happens | How | Setting | Who gets the prompt | Code |
| --- | --- | --- | --- | --- |
| The system has an "endeavour" journal page type. Its Perform button takes the clicker's assigned character (or asks them to pick an owned actor), then runs the page's script, or rolls the page's test and adds the page's effect on a pass, or just adds the effect. | One click | none | Clicker | `sheets/journal/endeavour.js:68-129` |
| The pages themselves (Banking, Training and so on) are module content. | not in the system | none | none | |
| Income: see Money. Between-adventure events and money loss are not automated. | not automated | none | none | |

## Character creation (Core p24-44)

| What happens | How | Setting | Who gets the prompt | Code |
| --- | --- | --- | --- | --- |
| `/char` opens the character generator for the typer. It offers to carry on with data saved in that browser. | Chat command | `tableSettings.species` and the career tables | Typer | `hooks/commands.js:43-47`, `apps/chargen/char-gen.js:231-244` |
| A player without the right to create actors can still finish: the GM's client creates the actor and gives them ownership. An online GM is needed. | By itself | Foundry's own "create actors" permission | none | `char-gen.js:120-126,367-384`, `system/socket-handlers.js:38-49` |
| Bonus XP for random choices is added to the new character. | By itself | none | none | `char-gen.js:271`, `config-wfrp4e.js:856` |
| A new NPC or creature made by hand gets the basic skills and money items. | By itself | none | none | `documents/actor.js:35-57` |
| `/name gender=<..> species=<..>` whispers a random name to the typer. | Chat command | none | none | `hooks/commands.js:84-94` |

## Group or mass tests

| What happens | How | Setting | Who gets the prompt | Code |
| --- | --- | --- | --- | --- |
| There is no "ask everyone to roll X" function in the system or the library. | not automated | none | none | (searched both repos) |
| The cards above work as group prompts: one `/fear`, `/terror`, `/corruption`, `/exp`, `/pay` or `/credit` card, and each player clicks it for their own character. | One click per player | none | Each player, in their own window | see above |
| A GM who clicks such a card with several tokens targeted rolls them one after another, all in the GM's window. | One click | none | GM | `psych.js:97-120`, `corruption.js:53-60` |
| Vehicle crew tests are the only built-in multi-roller test: one card, a button per role, SL summed. | One click per role | none | Clicker picks the crew member | `documents/message.js:136-151`, `system/crew-test.js` |

## Other chat commands and links

| Command | What it does | Code |
| --- | --- | --- |
| `/table <key> modifier=<n> column=<name>` | Rolls a system table and posts it. `/table` alone lists the keys. | `hooks/commands.js:20-26`, `system/tables-wfrp4e.js:16-57` |
| `/prop <name>` | Posts a weapon or armour Quality or Flaw. | `hooks/commands.js:68-83` |
| `/travel from=<a> to=<b>` | Posts the travel distance tool. | `hooks/commands.js:138-145` |
| `/help` | Whispers the command list to the typer. | `lib:system/commands.js:102-122` |
| `@Table[key]`, `@Roll[formula]`, `@Condition[name]`, `@Symptom[name]`, `@Property[name]` in any text | One-click roll or lookup. | `utility-wfrp4e.js:565-675` |

## Effect-script triggers

The list an effect's script editor offers is `WFRP4E.scriptTriggers` (`system/config-wfrp4e.js:2758-2823`). A script runs for an actor from every effect that applies to it, and from a disabled effect only if the script is marked "run if disabled" (`lib:document/mixin.js:149-172`). Triggers in `syncTriggers` (`config-wfrp4e.js:2825-2837`) run without waiting; the rest may wait on dialogs. When a script is loaded, three old names are renamed: `update` becomes `updateDocument`, `addItems` becomes `onCreate`, `preUpdate` becomes `preUpdateDocument` (`config-wfrp4e.js:2844-2848`, `lib:system/script.js:11`). Count scripts under both names.

| Trigger | When it fires | On whose client | Code |
| --- | --- | --- | --- |
| `manual` | Only when invoked: an effect button on the sheet, a macro, or the end-of-round Condition card (which runs the Condition's first script) | Clicker | `lib:document/effect.js:818`, `documents/message.js:101` |
| `immediate` | Once, as the effect (or the item that carries it) is being created on an actor. May cancel the effect by returning false | The user who creates it; for an applied effect, the target's owner | `lib:document/effect.js:65,205-246`, `documents/item.js:123-136` |
| `dialog` | Every time a test dialog recalculates, for the roller's own effects, the test item's effects, and the "targeter" effects of the roller's targets. Also when the dialog is skipped | Roller | `lib:apps/roll-dialogV2.js:158-164`, `apps/roll-dialog/*.js` |
| `addItems` (stored as `onCreate`) | After the effect, or the item carrying it, has been created on an actor | Creating user | `lib:document/effect.js:181`, `lib:document/item.js:62-68` |
| `preUpdateDocument` | Before the actor, one of its items or one of its effects is created, changed or deleted. Returning false blocks the change | The user making the change | `lib:document/mixin.js:23`, `lib:document/item.js:28,80,106`, `lib:document/effect.js:39,79,91` |
| `update` (stored as `updateDocument`) | After any of those changes | Item and effect changes: the user who made them. The actor's own data: every connected client | `lib:document/item.js:57,98,140`, `lib:document/effect.js:118,152,177`, `lib:document/mixin.js:39` |
| `deleteEffect` | After the effect, or the item carrying it, is deleted | Deleting user | `lib:document/effect.js:120`, `lib:document/item.js:130-136` |
| `equipToggle` | When an item is equipped or unequipped | Clicker | `model/item/components/equippable.js:24` |
| `targeted` | When the actor becomes the defender of an opposed test, and when a spell or prayer is "used" with the actor targeted | Every client for the first (see Bugs, 11); the caster's for the second | `model/actor/standard.js:71-82`, `model/message/magic.js:376` |
| `prePrepareData`, `prePrepareItems`, `computeCharacteristics`, `computeEncumbrance`, `prepareData` | Each time the actor's data is prepared, in that order. For an item's own effects, `prePrepareData` and `prepareData` also fire on the item | Every client | `model/actor/standard.js:181-208`, `documents/item.js:148-154` |
| `prePrepareItem`, `prepareItem`, `prepareOwned` | For each owned item during actor preparation; the first two from the actor's effects, the last from the item's own | Every client | `documents/item.js:157-163` |
| `calculateSize` | When Size is worked out | Every client | `standard.js:262` |
| `preAPCalc`, `APCalc` | Before and after armour points are worked out | Every client | `standard.js:291-296` |
| `preWoundCalc`, `woundCalc` | Before and after maximum Wounds are worked out | Every client | `standard.js:324,363` |
| `preRollTest`, `rollTest` | Before and after the dice on every test, on the actor and on the test's item | Roller | `system/rolls/test-wfrp4e.js:74-95` |
| `preRollWeaponTest`, `rollWeaponTest` | The same, weapon tests only | Roller | `system/rolls/weapon-test.js:36-43` |
| `preRollCastTest`, `rollCastTest` | The same, casting tests only | Roller | `system/rolls/cast-test.js:40-55` |
| `preChannellingTest`, `rollChannellingTest` | The same, channelling tests only | Roller | `system/rolls/channel-test.js:36-44` |
| `preRollPrayerTest`, `rollPrayerTest` | The same, prayer tests only | Roller | `system/rolls/prayer-test.js:41-48` |
| `preRollTraitTest`, `rollTraitTest` | The same, trait tests only | Roller | `system/rolls/trait-test.js:44-51` |
| `castSpellPrayer` | When "Use" is clicked for a spell or prayer; on the spell or prayer item | Clicker | `model/message/magic.js:373` |
| `preOpposedAttacker`, `preOpposedDefender`, `opposedAttacker`, `opposedDefender`, `calculateOpposedDamage` | Before and after an opposed test is resolved, and when its damage is worked out | The client that resolves it | `system/opposed-test.js:127-130,246-250,330-331` |
| `preTakeDamage`, `preApplyDamage`, `computeTakeDamageModifiers`, `computeApplyDamageModifiers`, `takeDamage`, `applyDamage` | Inside `applyDamage`, in that order. "Take" runs on the damaged actor, "Apply" on the attacker and the source item. The end-of-round Condition damage goes through here too | The client that applies the damage | `documents/actor.js:494-496,667-669,725-727` |
| `preApplyCondition`, `applyCondition` | Inside the Bleeding, Poisoned and Ablaze scripts, before and after their damage | Clicker of the Condition card | `config-wfrp4e.js:1920,1962,2001,2006,2062,2071` |
| `getInitiativeFormula` | When initiative is rolled for the actor | The client rolling initiative | `system/overrides.js:4-16` |
| `createToken` | When a token of the actor is placed | The user placing it, twice (see Bugs, 10) | `hooks/token.js:42-45`, `lib:hooks/token.js:10-16` |
| `startCombat` | When the combat is started, once for each combatant | Owner only | `lib:util/combat-helpers.js:27-38` |
| `startRound` | At combat start, and after each forward round change, for every combatant | Owner only | `lib:util/combat-helpers.js:34,103-111` |
| `endRound` | At each forward round change, before `startRound`, for every combatant | Owner only | `lib:util/combat-helpers.js:91-101` |
| `startTurn`, `endTurn` | For the combatant whose turn starts or has just ended, at most once per round each | Owner only | `lib:util/combat-helpers.js:70-89` |
| `updateCombat` | On every turn or round change, forward or back, for every combatant | Owner only | `lib:util/combat-helpers.js:51-57` |
| `endCombat` | When the combat is deleted, for every combatant | Owner only | `lib:util/combat-helpers.js:40-47` |
| `rollIncomeTest` | Never. Listed but no code fires it | | `config-wfrp4e.js:2799` |
| `targetPrefillDialog` | Never. An old name; such scripts are migrated to `dialog` with the "targeter" option | | `system/effect-wfrp4e.js:205-210,283` |
| `computeCriticalFumble`, `computeSL`, `computeHitLocation`, `computeDamage` | Only with the 5th-edition option on. Never in a 4e world | | `system/rolls/5e/test-wfrp5e.js:233-279` |

The library also fires `prepareBaseData`, `prePrepareDerivedData`, `prepareOwnedItems`, `prepareDerivedData`, `prepareOwnedItemBaseData`, `prepareOwnedItemDerivedData` and `prepareOwnedData` (`lib:document/actor.js:56-65`, `lib:document/item.js:186-206`). The 4e editor does not offer them, so a 4e script with one of these names would be unusual.

Not triggers, but they also run code from effects: an effect's "avoid test" script, its "pre-apply" script (runs for the user who clicks an apply-effect button and can cancel it), and its "enable" script (`lib:document/effect.js:343-379,412-413`).

## Bugs seen in the code

Read, not reproduced. "Sure" means the code can only behave this way; "likely" means it depends on data not visible in the source.

1. **XP reward cards never record who took them** (sure). After a Receive, the GM's client calls `updateReceived` on the chat message, but that method is on the message's `system` model (`model/actor/character.js:76`, `model/message/xp.js:58-61`). It errors in the GM's console each time. Even if reached, it reads `this.system.receivedBy`, which does not exist there. The "already received" check then only lives in the clicking browser's memory, so after a reload the same character can take the reward again.
2. **`/credit ... target=<actor>` takes money away** when that actor's player is offline or it has no player (sure). It calls the pay function: `model/message/credit.js:47`.
3. **The `extendedTests` setting does not change progress** (sure). The SL is copied before the setting turns 0 into +1 or -1, and the copy is what is added (`system/rolls/test-wfrp4e.js:796-813`). The card shows +1 or -1; the item gains 0. Channelling handles it correctly (`channel-test.js:253-267`).
4. **Income with two or more earning skills on the sheet** passes an undefined value to the skill chooser (`sheets/actor/character-sheet.js:263`, `skill` where `skills` is meant) (sure for a `career` item; the `careerPath` route at `model/actor/components/career.js:226` is right).
5. **Terror loses its source name** (sure). `applyTerror(value, name)` never uses `name` (`documents/actor.js:1221-1229`), and its script passes an undeclared `name` to `applyFear` (`config-wfrp4e.js:1391`). The Fear that follows a Terror has no source, so its -1 SL never ticks itself.
6. **Closing a test dialog throws** (sure). A cancelled dialog returns nothing (`lib:document/actor.js:78-103`) and these callers use the result unguarded: the corruption test (`documents/actor.js:991-992`), every Extended Test (`documents/actor.js:287-292`), the mutate test (`model/actor/character.js:363-368`), Terror (`config-wfrp4e.js:1389-1390`), Stunned (`config-wfrp4e.js:2137-2138`), Fear at round's end (`config-wfrp4e.js:1363-1368`), Up in Arms Bleeding (`config-wfrp4e.js:1932-1933`). The worst case is Terror: closing the Cool dialog means no Broken and no Fear at all.
7. **The Fear reminder has no GM check** (likely), unlike its neighbours (`system/combat.js:313-327`). Every connected client posts it, so it should appear once per logged-in user each round.
8. **Deafened or Blinded given outside a combat can break the end-of-round pass** (likely). The round stamp is only written when a combat exists (`documents/actor.js:1140-1143`), and the reader assumes it is there (`system/combat.js:297-298`). If it is missing the loop throws, and combatants later in the order get no Bleeding, Poisoned or Ablaze card that round. The `||`/`&&` on line 297 also means Deafened skips the "is it a number" check.
9. **A disease whose incubation or duration is not a dice formula never starts** (sure for the code; the data is premium). `start()` rolls the text as a formula; on failure it only posts "Error occurred when rolling for disease incubation or duration" (`model/item/disease.js:172-191`), and every later click tries the same roll again (`disease.js:227-230`). This is the path the known Blood Rot bug takes, including when Lingering adds Blood Rot (`disease.js:279-291`). Also, `disease.js:61` tests `data.system.active`, a field that does not exist (it is `duration.active`), so ticking "active" on the sheet never rolls the duration.
10. **`createToken` scripts run twice** (likely). The system and the library each register the same hook (`hooks/token.js:42-45`, `lib:hooks/token.js:10-16`, both wired in `system/hooks.js:30` and `lib:hooks/hooks.js:32`).
11. **`targeted` scripts run on every client** (sure). The owner check was passed as an unused third argument (`model/actor/standard.js:75`).
12. **Sin can drop twice for one prayer** (sure). The -1 Sin runs on every roll of the test, including a Fortune reroll and a GM edit (`system/rolls/prayer-test.js:144-151`, `test-wfrp4e.js:123-135,177-179`).
13. **`displayRoundSummary` does nothing** (sure). It is registered and never read (`hooks/init.js:257`).
14. **"Channel until success" can race** (likely, small). The SL is saved without waiting (`channel-test.js:396`) and the loop re-reads it after 200 ms (`channel-test.js:52-66`).
15. **A critical only logs an infection reminder when a GM's client creates the item** (sure). A player who drops the critical on their own sheet is not listed (`model/item/critical.js:64`).

## Open questions (only the live world can answer)

1. Which warhammer-lib version is installed? This note read 3.5.1, the minimum. A newer one may have fixed bugs 6 and 10.
2. Do bugs 1, 7, 8 and 10 show as described? Each is one short test: take an `/exp` reward twice across a reload; count Fear reminders with two users online; give Deafened before a combat and end a round; place a token of an actor with a `createToken` script.
3. Is `extendedTests` on in the Malus world? If so bug 3 applies to every Extended Test.
4. What incubation and duration text do the owned disease items hold? Any that is not a dice formula hits bug 9. This is the count to make for Blood Rot and the rest.
5. How many premium effect scripts use each trigger, under both the old and the new names (`update`/`updateDocument`, `addItems`/`onCreate`)?
6. Which parts the system leaves alone do the premium scripts cover: casting in armour, lore attributes, Hatred, Animosity, Prejudice, Frenzy, weapon poisons, critical wound Conditions?
7. When a GM macro calls `actor.applyFear`, `applyTerror` or `corruptionDialog` for a PC, the dialog opens in the GM's window. Does the DM want that, or should it always post the card (`/fear`, `/terror`, `/corruption`) so the player rolls?
8. Stunned and Fear open a dialog in the GM's window at every round's end for each NPC that has them. With the DM unable to click, do those dialogs pile up, and does anything close them?
9. Who clicks the end-of-round Bleeding, Poisoned and Ablaze cards for NPCs? A macro can do the same as the button (`documents/message.js:90-109`): this was read, not run.
10. With Dustin's GM login and the hidden GM login both online, which one is Foundry's "active GM" (posts the Condition cards) and which is first in the user list (gets NPC test dialogs)? See "What a round or turn change runs".
11. Does an effect with a duration in rounds expire outside an encounter, or only while the tracker runs?
12. Do the `tableSettings` keys (`minormis`, `majormis`, `wrath`, `mutatephys`, `mutatemental`) point at tables that exist in the world, so the one-click rolls work?
