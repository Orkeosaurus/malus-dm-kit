# What the WFRP4e helper modules already do

Research for ticket #63, part of map #60 ("let the system do every rule it can"). 2026-11-24.
Read from each module's public code at the installed version. Nothing was run: Foundry is not
reachable from the cloud, so every "safe?" below is a reading of the code and the manifest, not a
test. Where a line says **(mine)** it is this researcher's reading. **PC?** marks a thing only the
PC step can settle.

Words as in `CONTEXT.md`, "Who does the rules": **the system**, **our code**, **by hand**.
What the system does by itself is ticket #61's question, and what the DM does by hand is #62's
(`by-hand-today.md`, beside this file).

## Answer

1. **One module does rules by itself: GM Toolkit.** Its Advantage hooks are on by default and do
   the same three things our `fight.js` does (winner +1 and loser to 0 after an opposed test, +1 for
   wounding an unopposed target, a round-end loss). If both are on, a win is worth +2. Our fight
   brief says "No other module hooks the system's events" (`fights-by-code.md` 278-279); GM
   Toolkit's code does hook them. **PC?** Read its five Advantage settings and switch them off.
2. **Two GM Toolkit macros do a rule the DM does by hand today and need no click:** Reset Fortune
   (every PC back to Fate plus Luck, one call) and the silent group test (one skill rolled for the
   whole party by the system, one call). Add XP also needs no click, but it gives everyone the same
   number; the system's own `actor.system.awardExp(amount, reason)` fits the DM better and is what
   that macro calls.
3. **Three more do a rule but only through a window nobody can click for the DM:** Send Dark
   Whispers, the Damage Console and Session Turnover (GM Toolkit), and the whole of Pursuits
   (a chat card with GM-only buttons).
4. **Token Action HUD is a second set of buttons for the system's own rolls,** in the clicking
   player's window. It adds no rule. Its Income Roll button reaches the system's income test, which
   pays out by itself what the DM Helper's `downtime income` works out.
5. **The rest do no rule.** Chat Commander WFRP4e only completes what you type. Item Piles: WFRP4e
   is a settings file. Generators roll fan tables. Night Vision changes what a player's own screen
   draws. Global Progress Clocks is a counter. Polyglot's provider reads Language skills.
   Warhammer Library is not a helper: it is the engine under the system.
6. **Nothing read is unsafe on Foundry 14.** Three things are worn: GM Toolkit 9.2.0 was checked by
   its author against system 9.6.1, not 10; Token Action HUD's "use effect" buttons call two system
   functions that are not in 10.1.2; Generators' inn, settlement and loot windows use the old
   Dialog class. Three modules send GM-side work or a GM window to "the active GM", which can be the
   hidden Claude login.

## Versions read

Installed versions are from the module list the PC wrote on 2026-11-18
(`dm-kit/build-test/scene-maker-drop/results/dungeon-survey/survey.md` 547-600). Each one is also
the newest release today.

| Short name | Module | Installed | Read at | Its manifest says |
| --- | --- | --- | --- | --- |
| GMT | WFRP4e GM Toolkit, `Jagusti/fvtt-wfrp4e-gmtoolkit` | v9.2.0 | tag `v9.2.0` | Foundry 13 to 14.363; system 9.6.1 |
| TAH | Token Action HUD WFRP4e, `Foundry-Workshop/token-action-hud-wfrp4e` | 3.3.0 | tag `v3.3.0`, `dist/modules/` | Foundry 12 to 14.360; system 8.0.0 to 9.6.1 |
| TAHC | Token Action HUD Core, `Larkinabout/fvtt-token-action-hud-core` | 2.1.2 | tag `2.1.2` (manifest only) | Foundry 14.368; needs socketlib |
| PUR | [WFRP4e] Pursuits, `Tiamanti/WFRP4e-Pursuits` | 1.0.1 | `master` at `0d9bcab` (1.0.1) | Foundry 13 to 14 |
| CCW | Chat Commander WFRP4e, `Foundry-Workshop/chat-commander-wfrp4e` | 1.0.0 | `master` at `010329c` (1.0.0) | Foundry 13.342; system 9.0.4 |
| CC | Chat Commander (`_chatcommands`), gitlab `woodentavern/foundryvtt-chat-command-lib` | 2.0.6 | not read past its API | Foundry 14.360 (survey) |
| IPW | Item Piles: WFRP4e, `Foundry-Workshop/item-piles-wfrp4e` | 1.0.1 | tag `v1.0.1` | Foundry 12 to 13; Item Piles 3.2.7+ |
| IP | Item Piles, `fantasycalendar/FoundryVTT-ItemPiles` | 3.3.4 | tag `3.3.4` | Foundry 13 to 14 |
| GEN | WFRP4e Generators, `Dentatum/wfrp4-generators` | 2.2.0 | `main` at `ef913bc` (2.2.0) | Foundry 13.351 to 14 |
| NV | Night Vision (WFRP4e), `TheFirst05/fvtt-wfrp4e-night-vision` | 1.3.2 | tag `1.3.2` | Foundry 12 to 14 |
| WL | Warhammer Library, `moo-man/WarhammerLibrary-FVTT` | 3.5.1 | tag `3.5.1` | Foundry 14 only |
| PG | Polyglot, `mclemente/fvtt-module-polyglot` | 2.10.4 | tag `2.10.4` | Foundry 14 |
| GPC | Global Progress Clocks, `CarlosFdez/global-progress-clocks` | 1.3.3 | tag `v1.3.3` | Foundry 13 to 14 |
| SYS | The system, `moo-man/WFRP4e-FoundryVTT` | 10.1.2 | tag `10.1.2` | Foundry 14 only; needs WL 3.5.1 |

Citations below are `short name file:line` at that tag. Ours are `MN/` for
`dm-kit/voice/foundry-module/malus-narrator/`, `DH` for `dm-kit/foundry/dm-helper.js`, `DT` for
`foundry-macros/dm-tools.js`, `G` for `dm-kit/CLAUDE.md`.

"Active GM" below means `game.users.activeGM`. The system's `isUniqueGM` is that same user
(SYS `src/hooks/ready.js` 38-40). Malus has two GM logins, the table's and the hidden Claude one.
Foundry picks one of them; our code picks "the active GM that is not Claude" instead
(`MN/combat.js` 22). So a job or a window a module gives to the active GM may land in the hidden
login. **PC?** Which login `game.users.activeGM` is while both are in.

## 1. WFRP4e GM Toolkit 9.2.0

### What it does by itself

| What | How it starts | Who is prompted | Foundry 14 and 10.1.2 safe? |
| --- | --- | --- | --- |
| After an opposed test between two tokens in the active combat: winner +1 Advantage, loser to 0 | By itself, setting `automateOpposedTestAdvantage`, default on (GMT `modules/advantage.mjs` 352-470; `modules/gm-toolkit-settings.mjs` 24-29) | Nobody. A notice for GMs | The hook and its arguments are still in 10.1.2 (SYS `src/system/opposed-test.js` 253). Should run **(mine)** |
| Damage applied from an unopposed attack ("outmanoeuvring"): attacker +1, defender to 0 | By itself, `automateDamageAdvantage`, default on (GMT `advantage.mjs` 298-345) | Nobody | Hook still there (SYS `src/documents/actor.js` 728). Should run **(mine)** |
| A Condition gained in combat clears that actor's Advantage (not Dead, Fear, Grappling, Engaged) | By itself, `automateConditionAdvantage`, default on (GMT `advantage.mjs` 475-502) | Nobody | Uses `isCondition`, `conditionId`: both in 10.1.2 |
| Advantage cleared when a token joins or leaves a combat | By itself, `clearAdvantageCombatJoin`, `clearAdvantageCombatLeave`, default on (GMT `advantage.mjs` 505-522) | Nobody | Yes |
| "Lose Momentum" at each new round: a window lists who gained no Advantage and asks whom to take 1 from | By itself, `promptMomentumLoss`, default on (GMT `advantage.mjs` 200-296, 525-537) | **The active GM's window.** It waits for a click | Works, with a deprecation warning for `renderTemplate` on Foundry 14 (fixed after 9.2.0, GMT `CHANGELOG.md` "Unreleased") |
| Builds its skill list by loading every Item compendium in full | By itself at every load, in every window (GMT `wfrp4e-gm-toolkit.mjs` 70-77; `modules/utility.mjs` 504-518) | Nobody | Safe, but slow with nine premium modules **(mine)** |
| A lasting red notice when a player login has no character | By itself at load (GMT `wfrp4e-gm-toolkit.mjs` 84-91) | Every window | Yes. `suppressSpectatorNotice` turns it off |
| "Edit message flavour" on a chat message's right-click menu | A GM's right-click | That GM | Works, with a deprecation warning on Foundry 14 (same changelog entry) |
| Token HUD extensions | Off since 9.0.0 (GMT `README.md`; setting default false) | - | - |

Malus has the system's Group Advantage off, and that is the case in which all of these act.

### Its macros (compendium "GM Toolkit Macros"; in the world only if they were imported)

**PC?** Whether the macros and the Dark Whispers table were imported into Malus (Toolkit
Maintenance does it; GMT `README.md` step 3).

| Macro | Does a rule? | What a run does | Who is prompted | Safe? |
| --- | --- | --- | --- | --- |
| Add Advantage, Reduce Advantage, Clear Advantage | Yes, Advantage | +1, -1 or 0 for the one selected token (`scripts/macros/add-advantage.js`) | Nobody; needs a token selected in that window | Yes |
| Check Conditions | Yes, end of round | On the last turn of a round: removes Surprised, rolls Ablaze damage, rolls Endurance against Poisoned and Cool against Broken for NPC tokens (PCs skipped by default) (`scripts/macros/check-conditions.js` 1-127) | The Broken test opens a roll window for the runner | Runs on 10.1.2 **(mine)**. Two faults: the Broken fallback rolls Toughness where it says Willpower (line 96); and the system has its own end-of-round Condition step (SYS `src/system/combat.js` 276-311), so the two may both act. #61 says which |
| Add XP | Yes, XP | Gives one amount (setting, default 20) to every assigned PC through the system's `awardExp`, half to player-owned NPCs, and posts a chat line (`scripts/macros/add-xp.js`) | Nobody while `addXPPrompt` is off (default); else a window for the runner | Yes |
| Reset Fortune | Yes, Fortune | Sets Fortune to Fate plus Luck advances for every assigned PC; posts "name: old -> new" (`scripts/macros/reset-fortune.js` 1-37) | Nobody | Yes |
| Session Turnover | Yes, both of the above | Pauses the game, runs Add XP and Reset Fortune, can export the chat, asks for the next session number (`scripts/macros/session-turnover.js`) | A window for the runner | Yes, but it pauses the table |
| Make Secret Group Test | Yes, a test for the party | With `interactive = false` in the macro, or `game.gmtoolkit.grouptest.silent(...)`: rolls one skill for every assigned PC with the system's own test, blind to players by default, falls back to the characteristic for a Basic skill (`modules/group-test.mjs` 9-31, 136-190) | Nobody when `bypass` is true (default). With `bypass: false` each PC's player gets the roll window | `skipDialog` is honoured by WL 3.5.1 (`src/document/actor.js` 82-84) |
| Launch Damage Console | Yes, damage outside a fight | A window: pick targets, a number or dice, ignore TB or AP, hit location; applies it with the system's `applyBasicDamage` (`apps/damage.js`) | A window for the runner | Yes |
| Send Dark Whispers | Part of one (Core p. 183) | A window to pick PCs with Corruption and a text (pre-filled from the module's own Dark Whispers table); whispers it with Accept and Reject buttons. The player's click only reports back; "Adjusting Corruption is left as a manual intervention" (`modules/dark-whispers.mjs` 16) | A window for the runner, then the player | Yes |
| Set Token Vision and Light | No (table set-up) | A window to set sight and a light on selected tokens, Night Vision counted | The runner | Yes |
| Toggle Scene Visibility and Light, Change Scene to Yards, Pull Everyone to Scene, Toggle Compendium Pack Visibility, Simply d100 | No | Scene and table chores | Pull Everyone can ask | Toggle Scene writes the old `globalLight` field on Foundry 14 (fixed after 9.2.0), so it may not switch the light |
| GM Toolbox, Canvas Toolbox, Combat Toolbox, Session Toolbox, Toolboxes, GM Toolkit Settings | No | Menus of the macros above | The runner | Yes |

### Overlap with our code

- **Advantage: a straight overlap with `MN/fight.js`.** `fight.js` gives the winner of an opposed
  test +1 and takes all from the loser, gives +1 for wounding without an opposed test, and takes 1
  at round end from whoever gained none (`advantageMoves`, `decayAtRoundEnd`, lines 157-170,
  427-434, 954-969). GM Toolkit does the first two by its hooks and the third by a window. With
  both on, a win gives +2 and the round-end window opens in a GM window on top of our own loss.
  Our scripted fights passed, so either the settings are off in Malus or the hook fails there;
  the repo does not say which. **PC?** `game.settings.get("wfrp4e-gm-toolkit", k)` for
  `automateOpposedTestAdvantage`, `automateDamageAdvantage`, `automateConditionAdvantage`,
  `promptMomentumLoss`, `clearAdvantageCombatJoin`, `clearAdvantageCombatLeave`. **(mine)** All
  six off is the safe state while `fight.js` owns Advantage; the one thing GM Toolkit does that
  `fight.js` does not is clear Advantage on a new Condition.
- **Who is in the party.** GM Toolkit's "party" is every login's assigned character
  (GMT `modules/utility.mjs` 293-294). Ours is `MN/party.js`: player-owned characters plus the PC
  played from the GM login, which can be named by a narrator setting instead of being assigned.
  If it is only named there, Reset Fortune and Add XP miss that PC. Its "company" group takes every
  player-owned actor, so the sandbox's "(Tutorial)" copies and owned hirelings fall in it.
- **Set Token Vision and Light** writes token light; so does `MN/lights.js` (carried lights that
  burn down). Do not use both on one token.
- No overlap with the DM Helper's actions.

### What the DM could call instead of working it out by hand

- **Fortune back each session** (by hand today: `manage-actors` per PC, G 612-615): run the Reset
  Fortune macro. It counts Luck, which the hand rule in the guide does not mention.
- **XP** (by hand today with a hand-built log entry, G 469-474): `actor.system.awardExp(amount,
  reason)` writes the total and the log in one go and opens no reason box (SYS
  `src/model/actor/character.js` 260-267). This is the system's, so #61 owns it; GM Toolkit's Add
  XP is only a loop over it with one amount for all.
- **One test for the whole party** (by hand today: a `> Test for everyone:` line, each player
  rolls): `game.gmtoolkit.grouptest.silent({type: "party"}, {testSkill: "Perception", difficulty:
  "challenging"})` (blind by default; `rollMode` changes that). It rolls for the players, so it is against Rule Zero
  for anything a player would want to roll; it fits only a roll the PCs must not know of, and our
  table's "dice open" decision may rule that out too. A decision for Dustin, not a fix.
- **Dark Whispers**: no. The macro needs a window, and it does not change Corruption.

## 2. Token Action HUD WFRP4e 3.3.0 (with Core 2.1.2)

A bar of buttons for the selected token. Every button runs in the window of whoever clicked it and
calls the system's own roll (`actor.setupSkill`, `setupWeapon`, `setupTrait`, `setupCast`,
`setupPrayer`, `setupExtendedTest`; TAH `dist/modules/ActionHandler.mjs` 218-519, 1383-1418). It
does nothing by itself and adds no rule.

| What | How it starts | Who is prompted | Foundry 14 and 10.1.2 safe? |
| --- | --- | --- | --- |
| Characteristic, skill, weapon, trait, spell, prayer, extended test | A click | The clicker gets the system's roll window (skipped with the `bypassDefault` setting or Alt) | Yes: every call exists in 10.1.2 (SYS `src/documents/actor.js` 118-344) |
| Unarmed, Dodge, Improvised, Stomp | A click | The clicker | Yes |
| Add or remove a Condition | A click (`addCondition`, `removeCondition`, 763-804) | Nobody | Yes |
| Advantage +1, -1 | A click (`actor.modifyAdvantage`, 1086-1100) | Nobody | Yes |
| Roll initiative; End Turn (`game.combat.nextTurn()`, 1078-1084) | A click; End Turn shows only on that token's turn | Nobody | Yes |
| Rest and Recover (Endurance with the system's `rest` option) | A click (1110-1125) | The clicker | Yes: the sheet's own button passes the same options (SYS `src/sheets/actor/character-sheet.js` 218) |
| Income Roll (the career's earning skill with the system's `income` option) | A click (1127-1149) | The clicker | Yes: the system's test prints "You earn ..." (SYS `src/system/rolls/test-wfrp4e.js` 560, 657-682) |
| "Use effect" buttons on items and talents | A click (655-688) | - | **Broken on 10.1.2 (mine):** they call `game.wfrp4e.utility.invokeEffect` and `applyEffectToTarget`, and neither name is anywhere in the 10.1.2 source or WL 3.5.1. A click would throw; nothing else is touched |

Other notes: the manifest's highest tested system is 9.6.1. Malus runs a local patch for a typo in
the container icon (`project-memory/module-vetting.md`); an update would undo it.

### Overlap with our code

- **`MN/fight.js`, `MN/offers.js`:** a roll from the bar is the same system roll as one from the
  sheet, so `fight.js` reads it the same way (a defence is "whatever test that actor rolls next",
  `fight.js` 16-18). But the roller picks the difficulty, so a DM-called test still belongs on the
  gold Roll button (already noted in `module-vetting.md`).
- **`MN/combat.js`:** End Turn moves the tracker from a player's click. The DM also moves it with
  `> Combat: next`. Both in one turn skip a combatant. **(mine)**
- **Advantage and Conditions by a click** change what `fight.js` counts. `fight.js` watches the
  sheet (`noteAdvantage`, line 1151), so it sees them, but no rule gave them.
- **DM Helper `downtime {op: income}`** (DH 1877-1891) works the Income Endeavour's coin out in
  our code and tells the player to roll and add it. The system's income test, reached from this
  bar or the sheet, rolls the test and prints the coin. That is a rule done twice; #61 says whether
  the system's amounts match Core p. 198 before `downtime income` is dropped.

### What the DM could call

Nothing new. The DM cannot click a player's bar, and each button is a system call the DM can
already make.

## 3. [WFRP4e] Pursuits 1.0.1

Runs Core's simple pursuit and the Up in Arms complex pursuit as chat cards (PUR `README.md`).

| What | How it starts | Who is prompted | Foundry 14 and 10.1.2 safe? |
| --- | --- | --- | --- |
| `/pursuit simple`, `/pursuit complex`, or `/pursuit` for a chooser | Chat command, GM only; added to the system's own command list (PUR `src/wfrp4e-pursuits.mjs` 5-14; `src/commands/pursuit-command.mjs`) | The GM who typed it: a set-up card with GM-only buttons (add selected or targeted tokens as Quarry or Pursuers, Distance, start, Resolve Round) | Yes: `game.wfrp4e.commands.add` is in WL 3.5.1 (`src/system/commands.js` 24); windows are ApplicationV2 |
| Each runner's roll (Athletics, Ride or Drive) | A button on the card | The token's owner, or a GM, in their own window: the system's roll (PUR `src/chat/pursuit-message-simple.mjs` 92) | Yes: `setupSkill`, `setupCharacteristic` |
| Simple: Move bonus SL, worst Quarry against best Pursuer, Distance 0 to 10 | By itself once all have rolled and the GM clicks Resolve Round | The GM; a pick-who-is-left-behind window when Distance is 0 with several Quarry | Yes |
| Complex: each runner's position, yards moved by SL, Prone on -5 SL, catches, escape distance by ground, obstacles with Perception and a navigation test, exhaustion with an Endurance test and Fatigued | By itself as rolls come in; the GM places obstacles and answers catch cards | The roller; the GM for catches | Yes: `addCondition`, `removeCondition`, `applyBasicDamage` exist. Needs the Up in Arms module on (it is) |
| A Fortune reroll of a pursuit roll updates the card | By itself (hook `wfrp4e:rollTest`, relayed to a GM by socket) | Nobody | Yes: the hook is in 10.1.2 (SYS `src/system/rolls/test-wfrp4e.js` 93) |

### Overlap with our code

None in code. `dm-kit/procedures/pursuit.md` has the DM run a chase by hand: `> Test:` lines, the
SL sum and a Global Progress Clocks clock for Distance; its step 7 names this module as optional.

### What the DM could call

Not much. The module has no macro API: set-up, Resolve Round, obstacles and catches are GM-only
buttons on a card, and the DM cannot click. The card would do the Distance sum, the Move bonus and
all of the complex pursuit's book-keeping, which is the by-hand part, but only with a person at
the GM window. **(mine)** To use it the DM would need a small world macro that builds the card's
flags and presses its handlers; that is a build, and the module is at 1.0.1.

## 4. Chat Commander WFRP4e 1.0.0 (with Chat Commander 2.0.6)

| What | How it starts | Who is prompted | Foundry 14 and 10.1.2 safe? |
| --- | --- | --- | --- |
| A drop-down that completes the system's chat commands as you type: `/table`, `/cond`, `/prop`, `/char`, `/name`, `/avail`, `/pay`, `/credit`, `/corruption`, `/fear`, `/terror`, `/travel`, `/exp`, `/trade` | Typing `/` in the chat box | The typist only | Its manifest stops at Foundry 13.342 and system 9.0.4. It reads `game.wfrp4e.commands.commands` and `parseArgs` (CCW `src/ChatCommandsHelper.mjs` 3-36), both still in WL 3.5.1. Runs in Malus without errors (`module-vetting.md`) |

It registers suggestions only, no command of its own (CCW `src/ChatCommands.mjs` 94-112): the
system still runs what was typed (SYS `src/hooks/commands.js` 19-153). `/pursuit` gets no
suggestions; Pursuits adds it straight to the system's list.

- **Overlap with our code:** none in rules. Our module uses the base Chat Commander to list its own
  commands (`MN/bug.js` 47-50, `MN/look.js` 50-53), so the base module is one of our dependencies.
- **What the DM could call:** nothing from this module. The commands it completes are the
  system's, and several do a rule the DM does by hand (`/corruption`, `/fear`, `/terror`, `/exp`,
  `/avail`, `/credit`): they post a card the player clicks. Those belong to #61.

## 5. Item Piles: WFRP4e 1.0.1 (with Item Piles 3.3.4)

The WFRP4e add-on is one settings file handed to Item Piles at start-up (IPW
`src/hooks/item-piles-ready.mjs`; `src/versions/v1_0_7.mjs`): coins are the money items GC, SS, BP
at 240, 12 and 1; price is `system.price`; quantity is `system.quantity.value`; skills, talents,
careers, spells, injuries and the like never show as loot; merchants get Availability and
Encumbrance columns. It does no rule.

| What (Item Piles itself) | How it starts | Who is prompted | Foundry 14 and 10.1.2 safe? |
| --- | --- | --- | --- |
| An item dropped on the map becomes a pile, or is given to the token it lands on | A drag (IP `src/API/private-api.js` 39, 1792) | The dragger: a small "how many" window | Item Piles 3.3.4 is made for 13 to 14. The add-on's manifest stops at Foundry 13, but it only hands over data. Tested in Malus 2026-11-15 (`module-vetting.md`) |
| Open a pile, take things, split the coins among those present | A click on the pile token | The clicker | Yes |
| Merchants (prices from the item, buy and sell), vaults, player-to-player trade | A click; a trade asks the other player | Both traders | Yes |
| The write itself (items and coins moving between sheets) | By itself | Done by "a GM" through socketlib (IP `src/socket.js` 184-189); in Malus that is the Claude login (`module-vetting.md`) | Yes |
| API `game.itempiles.API`: `addCurrencies(actor, "2GC 5SS")`, `removeCurrencies`, `transferCurrencies`, `addItems`, `transferItems`, `createItemPile`, `turnTokensIntoItemPiles`, `splitItemPileContents`, `getPaymentData` | A script (IP `src/API/api.js` 723-2217) | Nobody | Yes |

It knows nothing of WFRP4e's rules for coin or goods: no haggling, no Availability test, no
Encumbrance check (it shows the numbers only).

- **Overlap with our code:** none in code. In purpose it touches DM Helper `wages` and `accounts`
  (DH 1487, 1660): those keep who owes what and ask for pay with the system's pay card, by
  decision ("nothing here ever takes coin off a PC's sheet", DH header). The coin API would break
  that decision if used on a PC.
- **What the DM could call:** `addCurrencies` and `transferCurrencies` do the GC/SS/BP change-making
  the DM would otherwise do by hand when it sets coin on an NPC or a pile, and
  `turnTokensIntoItemPiles` makes a fallen foe lootable in one call. For paying a PC the system's
  `/credit` card is the route already chosen.

## 6. WFRP4e Generators 2.2.0

Fan tables from Liber Fanatica (WFRP 2nd edition), not rules from Dustin's books.

| What | How it starts | Who is prompted | Foundry 14 and 10.1.2 safe? |
| --- | --- | --- | --- |
| Inn; Settlement | Macro, or `game.wfrp4eGenerators.generateInn()` / `generateSettlement()` (GEN `scripts/init.js`) | The runner: an options window. Then a GM whisper and a journal in "WFRP4 - Generators" | Works, but with the old `Dialog` class (GEN `scripts/inn.js` 224, `settlement.js` 182): a deprecation warning on 14 |
| Book | Macro, or `generateBook()` | Nobody. GM whisper, and an item in an Items folder | Yes |
| Morrslieb phase | Macro, or `generateMorrslieb()` | Nobody. d100; on 96 to 99 it puts a green light in the middle of the viewed scene, and removes it on the next run (GEN `scripts/morrslieb.js` 8-84) | Yes |
| Loot (work in progress) | Macro, or `generateLoot()` | The runner: an options window (old `Dialog`) | As inn |

- **Overlap with our code:** in purpose, DM Helper `spark {kind: tavern}` and `place` (DH 1024,
  1142). Those use the books' own tables, which is the DM Helper's rule (DH header); Generators do
  not. The Morrslieb light is a map light our `MN/lights.js` knows nothing of.
- **What the DM could call:** `generateBook()` and `generateMorrslieb()` run without a click. The
  inn, settlement and loot ones open a window on whichever login ran the macro and wait. None of
  them does a rule.

## 7. Night Vision (WFRP4e) 1.3.2

| What | How it starts | Who is prompted | Foundry 14 and 10.1.2 safe? |
| --- | --- | --- | --- |
| For a viewer whose token has an item named Night Vision: every light's dim radius is drawn 20 yards wider per such item (setting `nightVisionDistance`); bright too if `nightVisionBright` is on | By itself, in each player's own window (NV `scripts/night_vision_script.js` 170-251) | Nobody | Yes: manifest says 14; it reads only item names and the scene's grid. Tested in Malus 2026-11-15 |
| "Disable Night Vision" boxes on a scene, a light, a token | A GM's click in those config windows | That GM | Yes |

It changes drawing only. No sheet, token or light document changes, and a GM sees it only with
such a token selected. It gives nothing in full darkness.

- **Overlap with our code:** none. `MN/inview.js` reports what the sender's own screen shows, so it
  already includes this. `MN/lights.js` sets the lights this module widens. GM Toolkit's Set Token
  Vision and Light also handles Night Vision, by writing token sight; one of the two is enough.
- **What the DM could call:** nothing. It already does the Night Vision talent's light rule (Core)
  with no hand work.

## 8. Warhammer Library 3.5.1

Not a helper. System 10.1.2 will not start without 3.5.1 or later (SYS `system.json`). It is the
machinery the system's rules run on, so what it "does" is the system's and belongs to #61. The
parts that matter for who is prompted:

| What | How it starts | Who is prompted | Safe? |
| --- | --- | --- | --- |
| Runs effect scripts and the system's steps at start of combat, start and end of each turn, end of round, end of combat | By itself when the tracker moves (WL `src/util/combat-helpers.js`) | Nobody; the system's steps run on the active GM only | Made for Foundry 14 |
| Sends a job to a GM (update an actor or message, apply an effect, make an actor) | By itself (WL `src/util/socket-handlers.js` 28-34, 59-110) | The active GM's window does it | Yes |
| Sends a job to a document's owner (an effect that needs the target's own test) | By itself (`executeOnOwner`, 127-130) | The owning player's window | Yes |
| The roll window, and skipping it with `skipDialog` | A roll (WL `src/document/actor.js` 82-84) | The roller | Yes |
| The chat command list `game.wfrp4e.commands` (`add`, `call`, `parseArgs`) | Typing `/...` | The typist | Yes |

- **Overlap with our code:** none; our code calls the system on top of it.
- **What the DM could call:** `game.wfrp4e.commands.call(...)` runs a system chat command from a
  macro. Which commands are worth it is #61's.

## 9. Polyglot 2.10.4, WFRP4e provider

| What | How it starts | Who is prompted | Foundry 14 and 10.1.2 safe? |
| --- | --- | --- | --- |
| A chat line marked with a language shows scrambled to a player whose character has no `Language (X)` skill for it; journal text needs the Read/Write talent | By itself, in each window (PG `src/module/providers/wfrp4e.js` 75-110) | Nobody. The speaker picks the language in a box by the chat | Yes: made for 14; reads skill and talent names only |

This is the "do you understand the language" rule done by a module.

- **Overlap with our code:** `MN/common-tongue.js` wraps the provider's `getUserLanguages` so every
  PC also knows Reikspiel and its species' tongue (`project-memory/module-search-v14.md`,
  2026-11-20). `DT` `say` posts an NPC line with the language flag (DT 81-87).
- **What the DM could call:** already called (`say`). Nothing more.

## 10. Global Progress Clocks 1.3.3

| What | How it starts | Who is prompted | Foundry 14 and 10.1.2 safe? |
| --- | --- | --- | --- |
| Named clocks in a panel all players see (or GM only when `private`) | A GM's click, or `window.clockDatabase.addClock / update / delete` (GPC `module/database.mjs` 18-58; `module/index.mjs` 8) | Nobody | Yes: manifest says 14; any system |

It knows no rule. A clock moves only when someone moves it.

- **Overlap with our code:** `DT` `clock` (DT 48-62) is the DM's hand on it. The DM Helper's
  `offstage` clocks are a separate, hidden store (DH 1404-1406). `procedures/pursuit.md` uses a
  clock for a chase's Distance.
- **What the DM could call:** already called.

## Overlaps with our code, in one table

| Our code | Module | What overlaps | Risk |
| --- | --- | --- | --- |
| `MN/fight.js` Advantage (157-170, 427-434, 954-969) | GM Toolkit hooks | Same three Advantage rules | Double Advantage and a stray GM window if its settings are on. **PC?** |
| `MN/party.js` | GM Toolkit "party" and "company" | Who counts as a PC | Reset Fortune or Add XP can miss the PC played from the GM login, or take in sandbox copies |
| `MN/lights.js` | GM Toolkit Set Token Vision and Light; Generators' Morrslieb light | Token and map lights | Only if those macros are run |
| `MN/combat.js` `> Combat: next` | Token Action HUD End Turn | Moving the tracker | A skipped turn if both happen |
| DH `downtime {op: income}` (1877-1891) | Token Action HUD Income Roll (the system's income test) | Income Endeavour coin | A rule done twice; #61 checks the system's amounts |
| DH `spark`, `place` | Generators inn, settlement | Improvised places | None: different tables |
| DH `wages`, `accounts` | Item Piles coin API | Moving coin | Only if the API is used on a PC, against the pay-card decision |
| `MN/common-tongue.js`, DT `say` | Polyglot provider | Known languages | None: built on it |
| DT `clock` | Global Progress Clocks | Visible clocks | None: built on it |
| `MN/bug.js`, `MN/look.js`, `MN/rules.js` | Chat Commander | Chat command list | None: built on it |

## For the PC step to settle

1. GM Toolkit's six Advantage settings in Malus (names above), and whether
   `Hooks.events["wfrp4e:opposedTestResult"]` holds its function. This decides answer 1.
2. Which login is `game.users.activeGM` while the table GM and Claude are both in.
3. Whether the GM Toolkit macros and its Dark Whispers table are in the world's Macros and Tables.
4. One click on a Token Action HUD "use effect" button on a sandbox copy, to confirm it throws.
5. Whether the GM user's assigned character is the PC played from the GM login, so Reset Fortune
   reaches it.

## Sources

All on GitHub unless said, read 2026-11-24 from shallow clones of the tags in "Versions read":
`Jagusti/fvtt-wfrp4e-gmtoolkit`, `Foundry-Workshop/token-action-hud-wfrp4e`,
`Larkinabout/fvtt-token-action-hud-core`, `Tiamanti/WFRP4e-Pursuits`,
`Foundry-Workshop/chat-commander-wfrp4e`, `Foundry-Workshop/item-piles-wfrp4e`,
`fantasycalendar/FoundryVTT-ItemPiles`, `Dentatum/wfrp4-generators`,
`TheFirst05/fvtt-wfrp4e-night-vision`, `moo-man/WarhammerLibrary-FVTT`,
`mclemente/fvtt-module-polyglot`, `CarlosFdez/global-progress-clocks`,
`moo-man/WFRP4e-FoundryVTT` (tag `10.1.2`), and gitlab `woodentavern/foundryvtt-chat-command-lib`.
From this repo: `project-memory/foundry-setup.md`, `module-vetting.md`, `module-search-v14.md`,
`project-files/briefs/fights-by-code.md`, and the files named in each section.

Not read: Token Action HUD Core's and Chat Commander's own code beyond their manifests and API
names (they carry no WFRP4e rule), and the GM Toolkit wiki (the code was read instead).
