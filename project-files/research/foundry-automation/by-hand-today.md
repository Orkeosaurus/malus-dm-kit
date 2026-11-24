# Who does each rule today, outside an attack

Research for ticket #62, part of map #60 ("let the system do every rule it can"). 2026-11-24.
Facts from the repo only. Where a line says **(mine)** it is this researcher's reading. What the
WFRP4e system can do by itself is ticket #61's question: this file only says what our files tell
the DM to do, and marks each place the system might already do it (**SYSTEM?**).

Words as in `CONTEXT.md`, "Who does the rules": **the system**, **our code**, **by hand**.

## Answer

1. **Outside an attack the DM does almost every rule by hand.** Our code rolls tables, keeps
   ledgers, moves time and lists what is due. It applies no rule result outside a fight, except a
   named `> Damage:` amount, the wage pay card and a light's fuel.
2. **The guide is nearly silent on magic, prayers, disease, healing and shopping.** It has no
   section for any of them. The DM gets rule summaries in the digests and no steps, no tool and no
   word on what the system does. Sin has no line anywhere but a page pointer.
3. **The guide tells the DM to set seven kinds of number with a tool.** Corruption, Fortune,
   Resolve, Fate and Resilience, XP, Conditions, and Wounds lost outside an attack. Each is marked
   below. The system changes two of them itself today, by the guide's own words: Fortune and
   Corruption on a right-click reroll.
4. **Real play is thin.** No campaign session has been played: the XP ledger, session log and table
   agreement in `dm-kit/campaign-log.md` (lines 55-85) are empty. The only table play on record
   is one sandbox hour on 2026-11-20, and it had no magic, prayer, Fear, Corruption, disease, pay,
   travel or downtime in it. Most rows below say "not seen".
5. **What was seen is tests, Conditions and sheet updates.** In the week 16-23 Nov the DM made
   about 800 tool calls: `toggle-token-condition` 21, `wfrp4e-update-actor` 18, `update-document`
   18, `get-character` 31, DM Helper `status` 91. Roll results woke the DM 52 times, 14% of all
   tokens. `wfrp4e-update-actor` is never named in the DM's guide, yet it was called 18 times.

## Sources and how "seen in play" was counted

| Short name | File |
| --- | --- |
| G | `dm-kit/CLAUDE.md` (the DM's guide; line numbers as of 2026-11-24) |
| TR | `dm-kit/table-rules.md` (same text as `rules-clerk/table-rules.md`) |
| AM | `dm-kit/digests/foundry-auto-modifiers.md` (measured on system 10.1.2, 2026-11-18) |
| RD | `dm-kit/digests/wfrp4e-rules-digest.md` |
| WoM | `dm-kit/digests/wfrp4e-winds-of-magic-digest.md` |
| UiA | `dm-kit/digests/wfrp4e-up-in-arms-digest.md` |
| P/ | `dm-kit/procedures/` |
| DH | `dm-kit/foundry/dm-helper.js` (the DM Helper macro's code) |
| MN/ | `dm-kit/voice/foundry-module/malus-narrator/` |
| ST | `dm-kit/sandbox/tests.md` (the sandbox test card: things to try, not a record of play) |

"Seen in play" comes from four records, all in the repo:

- **Playtest**: the three-player sandbox hour of 2026-11-20. 96 player lines, 119 DM replies, 17
  roll turns, one fight of at least 9 rounds that took 61 of 106 turns
  (`project-memory/dm-playtest-2026-11-20-transcript.md`, `project-memory/dm-usage.md`).
- **Usage week**: tool counts from the DM's own transcripts, 16-23 Nov, mostly sandbox test turns
  (`project-memory/dm-usage-next-cuts.md`). Counts are per tool, not per rule.
- **Findings**: the bridge's log of tool errors in the sandbox with action-log tails, 19-23 Nov
  (`dm-kit/sandbox/findings/`).
- **The Prone complaint**: `project-memory/failed-tests-no-prone.md`.

"Not seen" means no trace in these records. The DM's transcripts on the PC were not read for this
ticket, so a rule may have come up without leaving a trace here.

The rules clerk (`rules-clerk/CLAUDE.md`) only explains rules to players in 120 words. It works
nothing out and sets nothing. It is left out of the tables.

## 1. Casting and channelling

No PC can cast yet: Lambert has no magic talents (`dm-kit/campaign-log.md` line 26). The guide has
no magic section. Winds of Magic Channelling, Overcasting and Malignant Influences are ON (TR
lines 8-10; G 974-976).

| Rule | Who does it now | Where written | Seen in play | Tool the DM uses |
| --- | --- | --- | --- | --- |
| Casting test against the spell's CN (Core pp. 233-238; WoM "Casting") | Player from sheet rolls. The guide gives no steps for the result. **SYSTEM?** | G 565-567 (players roll from the sheet); WoM 22-26; RD 304-306; ST 155-157 | not seen | none named |
| A spell's damage on its target | By hand, then our code applies the number. The guide says a `> Damage:` line is the only way Wounds go down outside an attack. **SYSTEM?** | G 548-551; RD 311 | not seen | `> Damage:` line |
| A Condition or lasting effect a spell gives | By hand | G 553-557, 610-612 | not seen | `toggle-token-condition` |
| Overcasting, WoM table | By hand: nothing says who counts spare SL. **SYSTEM?** (the digest names the setting `useWoMOvercast`) | WoM 15, 55-67 | not seen | none named |
| Channelling, WoM (an Extended Test that lowers CN) | Player rolls; the running total is nobody's by the guide. **SYSTEM?** | WoM 16, 39-44; ST 159-161 | not seen | none named |
| Interrupted channelling (Hard Cool or lose it) | By hand | WoM 43-44 | not seen | `> Test:` line |
| Minor and Major Miscast: when one falls, the table roll, its result | By hand. **SYSTEM?** | WoM 23-27, 66-67; RD 320; ST 163-164 | not seen | none named; a Condition by `toggle-token-condition`, Wounds by `> Damage:` |
| Malignant Influences (is a corrupting influence near) | By hand | WoM 17, 45-47 | not seen | none |
| Ingredients, armour penalty, grimoire doubling, one copy of a spell at a time | Nobody named | WoM 28-38, 50-51 | not seen | none |
| Dispelling | By hand | WoM 52-54 | not seen | none named |
| An NPC's casting roll | By hand: the DM rolls it in its own reply | G 594-597 | not seen | none (no Foundry roll) |
| How long a Light spell burns | Our code, once the DM gives the minutes | G 1198-1211 (table row "Light spell"); MN/lights-engine.js | not seen | Scene Maker `light` |

## 2. Prayers

No PC prays. The guide has no section and the digests give only page numbers.

| Rule | Who does it now | Where written | Seen in play | Tool the DM uses |
| --- | --- | --- | --- | --- |
| Pray test for a Blessing or Miracle (Core pp. 217-228) | Player from sheet rolls; the guide gives no steps. **SYSTEM?** | RD 322 (pages only); ST 166-168 | not seen | none named |
| Sin points: gaining and losing them (Core p. 217) | Nobody. No file names where Sin is kept. **SYSTEM?** | RD 322 | not seen | none |
| Wrath of the Gods: when it falls, the table, its result (Core p. 218) | By hand. Named once, as a thing that can give Prone | G 555-557 | not seen | `toggle-token-condition`, `> Damage:` |

## 3. Psychology

The whole of the guide's Psychology text is two lines (G 255-256) plus one on PC against PC
(G 212-214).

| Rule | Who does it now | Where written | Seen in play | Tool the DM uses |
| --- | --- | --- | --- | --- |
| Fear: the Extended Cool test to shake it off (Core p. 190) | By hand: the DM calls each test and keeps the total | G 255-256; RD 294; ST 134-136 | not seen | `> Test for <PC>: Cool` |
| Fear: -1 SL on tests against the source | The system, when the player has the source targeted. Else by hand | AM 24, 43, 55 | not seen | `-1 SL Fear` in the `> Test:` line |
| Fear: Cool test to close in; Broken if it closes on you | By hand | RD 294 | not seen | `> Test:`; `toggle-token-condition` |
| Terror: Cool test, then Broken by rating and SL (Core p. 191) | By hand. `toggle-token-condition` refuses a level (G 605-609), so several Broken at once has no route in the guide. **SYSTEM?** | RD 295; G 605-609 | not seen | `toggle-token-condition` |
| Hatred, Animosity, Prejudice | By hand: the DM states the effect, the player acts within it | G 212-214, 255-256; RD 296-298 | not seen | `> ` lines; modifiers in the `> Test:` line |
| Frenzy: test to enter, extra attack, +1 SB, Fatigued after | By hand. **SYSTEM?** | RD 299 | not seen | none named |
| Resolve spent to ignore Psychology for a round | Player chooses; DM sets the sheet. **SYSTEM?** | G 219-221, 612-615 | not seen | `manage-actors`, `status.resolve.value` |
| +10 per Advantage on Psychology tests | The system (it adds Advantage to every test) | AM 15; G 619 | not seen | none |
| A foe's or hireling's nerve (Cool or Willpower in the open) | By hand: rolled in the DM's reply | G 674-675, 741-743 | not seen | none (no Foundry roll) |

## 4. Corruption exposure and mutation

| Rule | Who does it now | Where written | Seen in play | Tool the DM uses |
| --- | --- | --- | --- | --- |
| Exposure: pick Minor, Moderate or Major, call Endurance or Cool, read the SL bands, set the new total (Core pp. 182-183) | By hand, all four steps. **SYSTEM?** | G 237-244 | not seen at the table. A build test set 0 -> 1 on a sandbox copy twice (findings 2026-11-19 #1, #2) | `> Test:` line, then `manage-actors`, `status.corruption.value` (G 612-615) |
| Dark Deal (reroll for 1 Corruption) | The system: the player right-clicks the roll and the sheet changes | G 231-234, 245-246; ST 99-101 | not seen | none ("don't set ... Corruption for it") |
| Dark Whispers (lose 1 point for a twisted act) | By hand, in a whisper | G 247-248 | not seen | whisper block; `manage-actors` |
| Noticing Corruption is over WPB + TB | Our code lists it; a `watch` can trip on it | DH 754-758; G 616-618, 1415 | not seen | DM Helper `due`, `watch` |
| The Endurance test at the limit, then the mutation: body or mind, the table roll, points lost, the mutation on the sheet (Core pp. 183-185) | By hand. The guide gives one line. **SYSTEM?** | G 249-250; RD 268-272; ST 170-172 | not seen | `> Test:` line; no tool named for the mutation |
| Whispering how many more points a PC can take | By hand (our code prints the two numbers) | G 251-253; DH 757 | not seen | whisper block |
| A tainted thing carried | Our code reminds; the DM runs the exposure test | G 1244-1248; DH 762 | not seen | DM Helper `accounts` with `taint: true` |

## 5. Disease, poison and infection

The guide has no section. The DM has RD 279-289 and the books.

| Rule | Who does it now | Where written | Seen in play | Tool the DM uses |
| --- | --- | --- | --- | --- |
| Infected trait: the Endurance test after a fight, Festering Wound on a fail (Core p. 187) | By hand. **SYSTEM?** | RD 286; ST 174-176 | not seen | `> Test:` line; no tool named for the disease item |
| Catching any other disease (contraction test) | By hand | RD 281-287 | not seen | none named |
| Incubation, duration and symptoms running down by the day | Our code lists a disease item with its incubation and duration. Nobody counts the days or applies a symptom. **SYSTEM?** | DH 742-750; G 616-618 | not seen | DM Helper `due`, `pass` (dawn lines) |
| Diseases caught on the road break out on arrival | Our code reminds; by hand | P/travel.md 36; DH `travelStages` (line 948 on) | not seen | none |
| Poison from a weapon, a trait or a drink | Nobody named. **SYSTEM?** | none | not seen | none |
| Exposure, hunger, thirst, drowning (Core p. 181) | By hand; our code reminds of Exposure after a wet or cold Stage | RD 254-257; P/travel.md 42-43; DH (weather lines, 918-925) | not seen | `> Test:`; `toggle-token-condition`; `> Damage:` |

## 6. Injuries and healing

The guide has no healing section. Its only words: "due" lists Wounds, injuries and timed effects,
and "It only lists; you apply what the rules say" (G 616-618).

| Rule | Who does it now | Where written | Seen in play | Tool the DM uses |
| --- | --- | --- | --- | --- |
| Natural healing: the daily Endurance test, SL + TB Wounds back (Core p. 181) | By hand. Our code shows "Wounds 8/12" at dawn and stops there. **SYSTEM?** | RD 249-252; DH 736-737, 1373-1374 | not seen | none named. Raising Wounds needs an update tool the guide never names |
| Heal skill, bandages, poultices, draughts, healing magic | Player rolls; the result goes on the sheet by hand. **SYSTEM?** | RD 250-252 | not seen | none named |
| Broken bones and torn muscles: days to heal, the test at the end | Our code lists the injury and its days; nobody counts them down. **SYSTEM?** | DH 742-750; RD 232-236 | not seen | DM Helper `due` |
| A Critical Wound's lasting penalties after the fight | Our code lists; by hand | DH 742-750 | not seen | DM Helper `due` |
| Surgery and amputations | By hand | RD 237-247 | not seen | none named |
| Death while Unconscious (more Critical Wounds than TB, Up in Arms) | By hand outside the fight line; our code marks 0 Wounds and a death Critical | G 978, 1281-1283; UiA 43-45 | not seen | `toggle-token-condition` "dead" or `> Combat: defeated` |
| Fate burned to live; Resilience burned | Player chooses; DM sets the sheet | G 185-187, 612-615 | not seen | `manage-actors`, `status.fate.value`, `status.resilience.value` |
| Falling: damage by height, Prone if it costs more than TB (Core p. 166) | By hand works out the number; our code applies it | G 140-143, 548-551, 555-556 | not seen by the book. The DM gave Prone and "a stumble" on failed rolls instead (the Prone complaint) | `> Damage:` line; `toggle-token-condition` |
| Wounds set by a test order ("set my Wounds to 2") | By hand | ST 123-125, 146-148 | `wfrp4e-update-actor` 18 calls in the usage week (purpose not split) | `wfrp4e-update-actor` (not in the guide) |

## 7. Conditions that act at a round's or turn's end

`MN/fight.js` handles attacks, `> Damage:` lines, Advantage and reloads. It has no line for
Bleeding, Ablaze, Poisoned or any round-end test (checked by search). Its header says Bleeding is
left "as the system has them" (line 22).

| Rule | Who does it now | Where written | Seen in play | Tool the DM uses |
| --- | --- | --- | --- | --- |
| Bleeding: 1 Wound a round (Core p. 168; Up in Arms) | Not said. The guide gives the DM only the `> Damage:` line for lost Wounds. **SYSTEM?** | G 548-551; RD 119; UiA 36-38; ST 125 ("Bleeding ticks each round") | not seen | `> Damage: <token>, 1, ignores both` **(mine: the only route the guide leaves)** |
| Ablaze: damage at round end, Athletics to put out | Not said. **SYSTEM?** | RD 118 | not seen | as above; `> Test:` |
| Poisoned: 1 Wound a round, Endurance or Heal at round end | Not said. **SYSTEM?** | RD 125 | not seen | as above |
| Round-end tests to shake off Stunned, Broken, Poisoned, Entangled | By hand: the DM must remember, call the test and take the Condition off | RD 121-127 | Stunned set by tool on 2 tokens (findings 2026-11-23) | `> Test:`; `toggle-token-condition` |
| Blinded and Deafened wearing off every other round | Nobody named. **SYSTEM?** | RD 120, 122 | not seen | `toggle-token-condition` |
| Fatigued when the last Bleeding, Broken, Poisoned or Stunned goes | By hand | RD 119-127 | not seen | `toggle-token-condition` |
| Bleeding while Unconscious: the death roll each round | By hand. **SYSTEM?** | RD 119; UiA 37 | not seen | none named |
| A Condition's penalty on tests | The system | AM 10-15; G 605 | every test | none ("never add it again by hand") |
| Putting back what the system over-counts (different Conditions stacked; no -30 / +60 cap) | By hand, in each test line | AM 63-64 | not recorded | `+10 Conditions don't stack` in the `> Test:` line |
| Setting a Condition a rule gave outside a fight line (Oops! results too) | By hand | G 536-538, 605-612 | `toggle-token-condition` 21 calls in the usage week; 6 logged errors (Prone 4, Stunned 2); Prone given 4 times with no rule (the Prone complaint) | `toggle-token-condition` |
| Advantage outside an attack line: +1 for an Assess or beating an important NPC, all lost on a Condition, -1 a round when outnumbered | By hand | G 619-621 | 2 changes by the Claude login in the findings of 2026-11-23 (may be a build test) | no tool named |
| Outnumbering +20 / +40 | By hand | AM 48; G 734-735 | not recorded | in the `> Attack:` or `> Test:` line |
| Surprise: who is Surprised | By hand decides; our code then adds the bonus and ends it | G 634; AM 32 | not seen | `toggle-token-condition` **(mine: no tool is named)** |
| Getting out of a fight (Disengage, Dodge, flee) | By hand | P/pursuit.md 4-8 | not seen | `> Test:`; `> Attack: ..., free` |
| Reloading (an Extended Test) | Our code, through the system's own Extended Test | MN/fight.js 253-262, 544-556 | PC step only | none |
| Allies fighting NPCs | By hand: one line or one open roll | G 744-745 | not seen | none |

## 8. Money

The guide has no shopping section. It says both "never ask a player to change a sheet" (G 610)
and that players change their own coin (G 690; P/between-adventures.md 24).

| Rule | Who does it now | Where written | Seen in play | Tool the DM uses |
| --- | --- | --- | --- | --- |
| Prices and Availability (Core pp. 290-292) | By hand, from the GM screen panels. **SYSTEM?** | G 948-956 | not seen | Grep on `books/wfrp_gmscreen_panels.txt` |
| Haggling (opposed Haggle) | Player rolls theirs; the DM rolls the NPC's in its reply and says the price | G 594-597; ST 83-85 | not seen | `> Test:` line |
| Coin leaving or reaching a PC's sheet | Player from sheet. In the sandbox only, an Item Piles shop on the pedlar's token | G 690; ST 199-201; `dm-kit/foundry/sandbox.js` 639 | not seen | none ("never take coin off a PC's sheet") |
| A hireling's asking wage (Core p. 309) | Our code | DH 184-201; G 681-684 | not seen | DM Helper `place`, `hire` |
| Payday and pay owed, per day worked | Our code | DH 365-440, 1487 on; G 685-692 | not seen (the players said "we have no hirelings") | DM Helper `wages`, `pass` |
| Paying a wage | Our code posts the system's pay card; the player clicks Pay; our code records it | DH 1591-1597; MN/upkeep.js 57 on | not seen | `wages {op: "request"}` |
| Danger pay (Core p. 309) and late pay (table rule) | Our code names the Leadership test and its difficulty; player rolls; the DM records the SL | G 693-708; TR 35-38; DH 386-392, 478 | not seen | `wages {op: "danger"}`, `{op: "late", sl}` |
| Debts, credit, rewards, stashed coin | Our code keeps the list; it moves no coin | G 1240-1258; DH 1660 on | not seen | DM Helper `accounts` |
| An item changing hands | Our code moves it between sheets | G 1252-1253 | not seen | `accounts {op: "give"}` |
| Income between adventures (Core pp. 51, 198) | Our code rolls the amount; player rolls the test and adds the coin | DH 1877-1893; P/between-adventures.md 20-21 | not seen | DM Helper `downtime {op: "income"}` |
| Money to Burn and Banking (Core pp. 195-196) | By hand; players change their sheets | P/between-adventures.md 11-13, 22-24 | not seen | `accounts` as a `stash` |
| Trade (the system's `/trade`; Sea of Claws) and selling monster parts | Nobody. Named once each | G 987, 992 | not seen | none |
| Food on the road | On the sheets; "the helper keeps no ration count" | P/travel.md 40-41 | not seen | none |
| Lamp oil, candles, torches used up | Our code takes it off the sheet | G 1212-1216; MN/lights.js | PC step only | Scene Maker `light` |
| Encumbrance | The system, but not for the three PCs: some trappings have no weight | AM 17, 59; DH 847-853 | open fault | DM Helper `sheet-check` (reports only) |

## 9. XP and advancement

| Rule | Who does it now | Where written | Seen in play | Tool the DM uses |
| --- | --- | --- | --- | --- |
| Awarding XP (Core p. 264): the amount, then the sheet's total and its log in one update | By hand. The guide warns that setting the total alone "opens a reason box ... and hangs". **SYSTEM?** | G 469-474, 615 | never in the campaign (XP ledger empty, `campaign-log.md` 55-57) | `manage-actors`, `details.experience.total` and `.log` |
| Half or a quarter for an away player | By hand | P/whos-at-the-table.md 20-22 | not seen | as above |
| Spending XP on advances | Player from sheet | ST 261-263 | 100 XP each at creation, by players and build threads (`project-memory/party-characters-and-art.md` 11-12) | none |
| Changing or finishing a career | Nobody. The guide has no line. **SYSTEM?** | none | not seen | none |
| Checking a sheet's XP sums | Our code, report only | DH 854-856 | not recorded | DM Helper `sheet-check` |
| Motivation check-in: 0 to 2 Resolve back | By hand | G 475-477 | not seen | `manage-actors`, `status.resolve.value` |
| Doomed: half the dead PC's XP (Core p. 136) | By hand | P/whos-at-the-table.md 44-45 | not seen | as above |

## 10. Extended tests

| Rule | Who does it now | Where written | Seen in play | Tool the DM uses |
| --- | --- | --- | --- | --- |
| Adding SL over several rolls to a target (Core p. 155) | By hand: the DM keeps the total between `> Test:` lines. **SYSTEM?** The system has its own Extended Test, and our code already uses it for reloads | G 123; RD 17; ST 87-89; MN/fight.js 544-556 | not seen | `> Test:` line, once per roll |
| Where they turn up | Fear (3), Channelling (1), dispelling (1), Map the Route (11) | as there | not seen | as there |

## 11. Endeavours and downtime

| Rule | Who does it now | Where written | Seen in play | Tool the DM uses |
| --- | --- | --- | --- | --- |
| The Events table (Core pp. 192-194) | Player rolls d100; our code reads the table | P/between-adventures.md 14-17; DH 1870-1876 | not seen | `> Roll for <PC>: 1d100`; `downtime {op: "event"}` |
| Each Endeavour's own test and result (Core pp. 195-200) | By hand | P/between-adventures.md 19-21 | not seen | `> Test:` line |
| One Endeavour a week, three at most | By hand | P/between-adventures.md 19-20 | not seen | none |
| Income Endeavour | Our code for the amount (see 8) | DH 1877-1893 | not seen | `downtime {op: "income"}` |
| Winds of Magic Endeavours (potions, rituals, familiars) | By hand | WoM 80-83 | not seen | none named |
| Travel Endeavours, one each per Stage (Enemy in Shadows, "Travel") | Our code lists each PC's targets; the DM calls each test and gives Fatigued on a fail | P/travel.md 23-27; DH 931-935, 1013-1014 | not seen | `travel {stage}`; `> Test:`; `toggle-token-condition` |
| Time passing, paydays and dated promises falling due | Our code | G 1184-1196; DH 1344-1378 | PC step and sandbox setup | DM Helper `pass` |

## 12. Character creation

| Rule | Who does it now | Where written | Seen in play | Tool the DM uses |
| --- | --- | --- | --- | --- |
| Making a character (Core pp. 24-44) | Nobody at the table. The guide and `session-zero.md` have no steps. The three PCs were made in Foundry by their players and finished by build threads | RD 22-48 (numbers only); `project-memory/party-characters-and-art.md` 11-13 | 3 PCs, 10-13 Nov, outside play | none |
| A new PC after a death or for a new player | By hand: "a fresh character, by the book", then session zero parts and a sheet check | P/whos-at-the-table.md 35-45 | not seen | DM Helper `sheet-check`, `pages` |
| Checking Wounds, Move, size, encumbrance, Fortune against Fate | Our code, report only | DH 832-858; G 1312 | not recorded | DM Helper `sheet-check` |

## 13. Group or mass tests

| Rule | Who does it now | Where written | Seen in play | Tool the DM uses |
| --- | --- | --- | --- | --- |
| A test each PC rolls (`for everyone`) | Our code gives each named PC a button; the DM reads each result by hand, one turn each | G 577-580; MN/offers.js | part of the 17 roll turns in the playtest and the 52 in the usage week | `> Test for everyone:` |
| Assistance, +10 a helper (Core p. 155) | By hand | G 671; RD 18 | not recorded | `+10` in the `> Test:` line |
| An opposed test outside a fight (Stealth against Perception, Haggle, a pub game) | Player rolls theirs in Foundry; the DM rolls the NPC's in its reply and compares. The system's opposed test is not used | G 594-597; P/pub-games.md 9-12 | not recorded | `> Test:` line; no Foundry roll for the NPC |
| A pursuit (Core pp. 166-167; Up in Arms pp. 127-129) | By hand: Distance, lowest against highest SL, obstacles. A clock shows the gap. The WFRP4e Pursuits module is installed and optional | P/pursuit.md 10-41 | not seen | `> Test:`; DM Tools `clock` |
| Who has the skill | Our code | G 1310; DH 782-814 | not recorded | DM Helper `who-has` |

## 14. Other rule work the DM does by hand

| Rule | Who does it now | Where written | Seen in play | Tool the DM uses |
| --- | --- | --- | --- | --- |
| Setting a test's Difficulty and modifiers (Core pp. 153, 161-162) | By hand. The system adds its own list; the DM adds the rest and corrects two system errors | G 569-593; AM 10-27, 48-64 | every test | `> Test:` line |
| Reading a result on the Outcomes Table and saying what a failure costs (Core p. 152) | By hand, one DM turn per roll | G 128-143 | 17 turns in the playtest hour; 52 turns in the usage week, 14% of all tokens | none |
| What an information test buys (one answer, plus one per SL) | By hand | G 144-147 | not recorded | none |
| Any NPC roll that is not an attack | By hand: rolled in the DM's reply | G 594-597 | not recorded | none (no Foundry roll) |
| World rolls (weather, encounter checks) | A player rolls on a button; the DM feeds the number to our code | G 598-604 | not recorded | `> Roll for <PC>:` |
| Fortune back to Fate at each session start (Core p. 171) | By hand, per PC. **SYSTEM?** | G 218, 456-457, 612-614; TR 28 | each session start | `manage-actors`, `status.fortune.value` |
| Fortune reroll or +1 SL | The system, on the player's right-click | G 231-234 | 1 seen (a player's Fortune 1 -> 0 by her own click, findings 2026-11-20 #11) | none |
| Telling a player what they can still spend after a failed roll | Our code | MN/options.js | each failed PC roll | none |
| Resolve back for acting on Motivation | By hand | G 235, 612-615 | not seen | `manage-actors` |
| A short trip: the daily event check (Core p. 262) | Our code rolls; the DM runs any event | DH 1109-1140; P/travel.md 5-7 | not seen | DM Helper `travel {days}` |
| Fatigued for over 6 hours on the road | Our code reminds; by hand | DH 1137-1138 | not seen | `> Test:`; `toggle-token-condition` |
| A journey in Stages: count, weather, encounter | Our code | DH 948-1022; P/travel.md 13-33 | not seen | DM Helper `travel {stages}`, `{stage}` |
| Stage weather rules, Exposure, arrival tests | By hand | P/travel.md 19-22, 34-43 | not seen | `> Test:`; DM Tools `fx` |
| Darkness and Night Vision | By hand | G 1232-1233; AM 52 | not recorded | `-20 darkness` in the line |
| Carried lights burning down | Our code | G 1198-1238 | PC step only | Scene Maker `light`; `pass` |
| Hirelings: who is there, profile, quirks | Our code | G 1300-1301; DH 487-512, 1024-1092 | not seen | DM Helper `place`, `hire` |
| Offstage plans moving by the day (a table rule) | Our code | G 1306; DH 298-345 | sandbox setup only | DM Helper `offstage`, `pass` |
| Marking a token dead outside a fight line | By hand | G 1281-1283 | not recorded | `toggle-token-condition` "dead" |
| Boats, the sea, mounted fighting | By hand, from digests | G 986-990; UiA 63-73 | not seen | none named |

## Every place the guide has the DM set a number the system might set itself

1. **Corruption after an exposure test.** `manage-actors`, `status.corruption.value` (G 244,
   612-615). The system already adds the point for a Dark Deal (G 231-234).
2. **Fortune back to Fate at session start.** `manage-actors`, `status.fortune.value` (G 456-457).
3. **Resolve, Fate and Resilience** after a spend, a burn or the Motivation check-in.
   `manage-actors` (G 475-477, 612-615).
4. **XP.** `manage-actors` on `details.experience.total` and `.log`, written together to dodge
   the system's own reason box (G 469-474).
5. **Conditions.** `toggle-token-condition` for every Condition no fight line gave (G 536-538,
   605-612). It reports failure when it worked and cannot set a level.
6. **Wounds lost outside an attack.** A `> Damage:` line with a number the DM worked out: falls,
   Oops! results, and by reading spell damage and Bleeding, Ablaze and Poisoned (G 548-551).
7. **Wounds healed.** No tool is named. `wfrp4e-update-actor` was called 18 times in the usage
   week and is not in the guide.
8. **Advantage outside an attack line.** No tool is named (G 619-621).
9. **Test modifiers.** The DM puts back what the system over-counts, in each `> Test:` line
   (AM 63-64).
10. **A dead token.** `toggle-token-condition` with "dead" (G 1281-1283).

## The by-hand rules that cost the DM the most

Ranked by how often they came up in play, then by how much guide text they take. **(mine)**

1. **Setting a test and reading its result.** Every test. 52 roll turns in the usage week, 14% of
   all tokens; the guide spends about 55 lines on it (G 118-150, 569-593) plus a 64-line digest.
   The DM also corrects two system errors by hand each time (AM 63-64).
2. **Conditions.** 21 tool calls in the week, 6 logged errors and the one rules complaint Dustin
   has made (Prone without a rule). The tool lies about failing and cannot set a level. Round-end
   effects and the tests to shake a Condition have no owner at all.
3. **Sheet numbers set by tool.** Fortune each session, Corruption, Resolve, Fate, XP, and Wounds
   healed: about 36 update calls in the week (`wfrp4e-update-actor` 18, `update-document` 18,
   purposes not split). The XP update has a known trap.
4. **NPC rolls outside an attack, and opposed tests outside a fight.** The DM rolls these in its
   own reply. No dice are rolled in Foundry and the system's opposed test is not used. Rare so
   far, but it touches open dice (TR 15-16).
5. **Corruption exposure and mutation.** Not yet seen, but it is the longest by-hand rule in the
   guide (17 lines, G 237-253), has four steps each time, and the campaign's first adventure is
   full of mutants and cultists (`campaign-log.md` 17-18).
6. **Magic and prayers.** Not yet seen and no PC casts. The guide has no steps at all, so the
   first spell will be worked out from two digests in the middle of play.
7. **Healing and injuries.** Not yet seen. No guide section and no tool named; our code lists what
   is due at dawn and leaves all of it to the DM.

## What this file does not answer

- What the system does by itself for each **SYSTEM?** row: ticket #61, and the read-only PC step
  of ticket #64.
- Per-rule counts from real play. The DM's transcripts are on the PC
  (`project-memory/dm-playtest-2026-11-20-transcript.md` says where). A count of rule words in
  them would replace the "not seen" rows.
