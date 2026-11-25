# Where the system could take a rule over

Research for ticket #65, part of map #60 ("let the system do every rule it can"). 2026-11-25.
Nothing new was run for this file. It holds four findings files against each other, all beside it:
`system-outside-attacks.md` (#61, read from the system's code), `by-hand-today.md` (#62, what the DM
and our code do), `helper-modules.md` (#63) and the two PC-step files `world-settings-and-scripts.md`
(#64) and `round-end-trial.md` (#67, run in the sandbox). Where #67 ran a thing, its result is used
over #61's reading. **(mine)** marks this researcher's reading of a fact.

Words as in `CONTEXT.md`, "Who does the rules": **the system**, **our code**, **by hand**.

## The five kinds

| Kind | Meaning |
| --- | --- |
| (a) | The system (or an installed module) does it and our code does it too. |
| (b) | The system does it, or one click starts it, and the DM does it by hand. |
| (c) | The system starts it but waits on a prompt nobody at the table answers: an NPC's card or test window, which opens in the hidden Claude login (#64, #67). |
| (d) | The system gets it wrong, by the book or by a bug. |
| (e) | Nothing in the system does it. |

## Answer

1. **Two things are wrong at the table today, in every fight.** Advantage moves twice (GM Toolkit
   and `fight.js`, kind a), and the round-end Conditions do nothing (kind c: the cards and the NPC
   test windows open in the hidden login, #67). Both are in the brief this map's #68 ends in.
2. **The system already does most of Corruption, Fear, Terror, miscasts, Wrath of the Gods and
   Extended Tests** from one chat card or one sheet click (kind b), while the DM's guide has the DM
   do each by hand or has no steps at all. These are the takeovers worth the most: each replaces
   several by-hand steps with one card the player clicks for their own character.
3. **Every kind (b) rule turns into kind (c) when its target is an NPC.** The card or window then
   wants a GM, and the only GM who gets it is the hidden login. So each part of play needs the same
   answer #68 gives for the round end: our code presses and rolls for NPCs.
4. **Three places the system and the DM can both do a rule** without either knowing: Fatigued when
   the last Bleeding, Broken, Poisoned or Stunned goes; Prone with Unconscious; and the Income
   Endeavour's coin. The first two need one line in the guide.
5. **The system is wrong in ten places that touch play** (kind d, section "Where the system is
   wrong"). Four are worked around in the round-end brief. Four diseases never start.
6. **What nothing does** (kind e) stays our code's or the DM's: Sin gained, the armour penalty to
   casting, Prejudice, the tests to shake off Broken and Poisoned, catching a disease, the Heal
   skill, healed Wounds, a disease's days passing with the calendar.

## Ranked: the (a), (b) and (c) rows

By Dustin's order (2026-11-24): fewer wrong rulings, then less DM usage, then fewer clicks. "Seen"
is from `by-hand-today.md`; no campaign session has been played, so most rules are not seen yet and
the rank leans on how wrong or how long the by-hand way is. **(mine)**

| Rank | Rule | Kind | Why here | Part |
| --- | --- | --- | --- | --- |
| 1 | Advantage after an attack and at a round's end | a | Wrong now: a win can give +2, and a "Lose Momentum" window waits unseen each round | Round end |
| 2 | Bleeding, Poisoned, Ablaze at a round's end | c | Not applied at all today: an NPC never loses the Wound | Round end |
| 3 | Stunned and Fear tests at a round's end, NPCs | c | One unanswered window stops every card after it, for good | Round end |
| 4 | Fatigued when the last Bleeding, Broken, Poisoned or Stunned goes; Prone with Unconscious | b, doubled | The system adds it by itself; the digest tells the DM the rule, so the DM may add it again | Round end |
| 5 | Corruption exposure: the test, the SL bands, the new total | b | Four by-hand steps and a sheet number set by tool; the first adventure is full of mutants | Corruption |
| 6 | Terror: the Cool test and Broken by rating and SL | b | The DM's tool cannot set a level, so several Broken at once has no route today | Psychology |
| 7 | Fear: the Extended Cool test and its running total | b (PCs), c (NPCs) | The DM keeps the total by hand over several turns; needs the round counter (#66) | Psychology |
| 8 | Miscast and Wrath of the Gods: when one falls, the table roll | b | The guide has no steps; the first spell would be worked out from two digests in play | Magic and prayers |
| 9 | Casting and channelling: CN, channelled SL, overcasts, ingredients, Sin dropping | b | The same; the card already holds the answer | Magic and prayers |
| 10 | The Endurance test over the Corruption limit, and the mutation roll | b, c | Opens in the window that changed the number: the GM's if a tool set it | Corruption |
| 11 | An Extended Test's running total | b | The DM keeps it between rolls; the system's item keeps it and shows "current / target" | Extended tests |
| 12 | Spell and prayer damage, and the effects a spell leaves | c | "Apply Damage" needs an owner of every target; the DM types a number today | Magic and prayers |
| 13 | The lists at a fight's start and end (Fear and Terror by trait and Size; Corruption, Infection, Disease) | c | Whispered to the GMs as links nobody presses; the DM never sees them | Psychology, Disease |
| 14 | A disease's or injury's days counting down; the Lingering test | b, c | One click per day on the sheet; our `pass` moves the calendar and nothing clicks | Disease and healing |
| 15 | Natural healing (the sheet's Rest button) | b | The DM has no tool named for healed Wounds | Disease and healing |
| 16 | Weapon poisons and their resist tests | b (PCs), c (NPCs) | 38 of 52 poisons, drugs and herbs are scripted; the guide names nobody | Disease and healing |
| 17 | An NPC's roll that is not an attack; an opposed test outside a fight | b | Rolled in the DM's own reply, so no dice show in Foundry (open dice, table rule) | NPC rolls |
| 18 | Fortune back to Fate at a session's start | b | One sheet update per PC by tool, every session | Session start |
| 19 | Hatred, Animosity, Frenzy on a test | b | Scripted: the test window adds them; the DM states the effect by hand | Psychology |
| 20 | Availability (`/avail`), a posted item's Pay and Haggle buttons | b | The DM reads prices and rolls from the GM screen text | Money |
| 21 | The Income Endeavour's coin | a | The DM Helper works the amount out and so does the system's income test | Money |

## By part of play

Each part with rows worth a decision graduates into one grilling ticket (last section).

### Round end: Conditions and Advantage (in a fight and on the round counter)

| Rule | Kind | The system | Today |
| --- | --- | --- | --- |
| Advantage after an opposed test, for wounding, at a round's end | a | GM Toolkit's six settings, all on (#64) | `fight.js` does the same three; both act |
| A new Condition loses all Advantage (Core p164) | b | GM Toolkit only | Not in `fight.js`; the guide leaves it to the DM |
| Bleeding, Poisoned, Ablaze cards | c | Card by itself, damage on a click; a macro can press it (#67) | Nobody presses |
| Bleeding at 0 Wounds: Unconscious, the death roll, the Up in Arms Endurance test | c | Inside the card's click; the test opens for the clicker | By hand, no tool named |
| Stunned: Endurance test at a round's end | c (NPCs), b (PCs) | A window in the owner's window, each round | The DM must remember and call it |
| Blinded and Deafened wearing off | d | By itself, but see bugs 8 and "viewed encounter" | Nobody named |
| Fatigued as the last Bleeding, Broken, Poisoned or Stunned goes; Prone with Unconscious; Fatigued on waking | b, doubled | By itself on removal | The digest gives the DM the rule |
| Poisoned's Endurance test; Broken's Cool test | e | Never asked for | By hand |
| A Condition's penalty on tests | b, d | By itself; over-counts different Conditions together and has no cap | The DM puts the difference back in the test line (stays) |
| Round and second durations on effects | b | Expire on the game clock outside a fight too (#67) | Nobody counted them; nothing to do |

### Psychology

| Rule | Kind | The system | Today |
| --- | --- | --- | --- |
| Fear on a PC: `/fear` card, Apply, the Extended Test, -1 SL against the source, the retest each round | b | All by itself once the player presses Apply; the retest needs rounds moving (#66) | The DM calls each test and keeps the total |
| Fear on an NPC | c | Same, in the hidden login | By hand in the DM's reply |
| Terror: Cool test, Broken = rating + SL below 0, then Fear | b, d | By itself after Apply; loses the source name (bug 5), and a closed window gives nothing (bug 6) | The DM's tool cannot set a level |
| Who causes Fear or Terror, listed at a fight's start | c | A whisper to the GMs with the links | Never seen by the DM |
| The Fear reminder each round | d | Posted once per logged-in user, and never for a real Fear (#67) | Noise |
| Hatred, Animosity, Frenzy on a test | b | Scripted in the Core module | The DM states the effect |
| Prejudice; the first Psychology test on meeting; the retests to end Hatred, Animosity, Prejudice | e | Nothing | By hand |
| The Cool test to close with a feared thing; Broken when it closes | e | Nothing | By hand |
| Broken's test to shake it off | e | Never asked for | By hand |

### Corruption and mutation

| Rule | Kind | The system | Today |
| --- | --- | --- | --- |
| Exposure: `/corruption <strength>` card, Resist, the gain written to the sheet | b | By itself after the player's click | Four steps by hand, the total set by tool |
| Dark Deal | none | The player's right-click | Already left to the system |
| Over the limit: the Endurance test | b, c | Opens for the user whose change raised the number | By hand |
| The mutation: table roll, the item on the sheet | b, e | A link rolls the table; nothing is added to the sheet | By hand, no tool named |
| Corruption from creatures, counted at a fight's end | c | A whisper to the GMs with three links | Never seen |
| Dark Whispers; a tainted thing carried | e | Nothing the DM can call (GM Toolkit's needs a window) | By hand; our code reminds |

### Magic and prayers

No PC casts or prays yet. The guide has no section for either.

| Rule | Kind | The system | Today |
| --- | --- | --- | --- |
| Casting and channelling tests: CN, channelled SL, miscast count, ingredients, Winds of Magic rules | b | By itself on the player's sheet roll | No steps |
| The miscast roll | b | A link on the card; anyone can press; nothing is applied | By hand |
| Overcast spending | b | Buttons on the card, for the roller | Nobody counts spare SL |
| Dispelling | b | A button on the cast card | By hand |
| Spell and prayer damage | c | "Apply Damage" on the spell card, for an owner of every target | A number the DM types |
| What a spell leaves on its target, and for how long | b, c | 437 of 703 spells and 66 of 106 prayers are scripted; timed effects expire by the clock | By hand |
| Lore attributes | b | 12 of 13 lores scripted in the system's config | By hand |
| Malignant Influence | e | A tick box nobody ticks by itself | The DM says when |
| The armour penalty to casting; interrupted channelling | e | Not scripted (#64) | Nobody named |
| An NPC's cast | b | The same test, if code starts it | Rolled in the DM's reply |
| Pray test; Wrath flagged; Sin drops | b, d | By itself; Sin can drop twice on a reroll (bug 12) | No steps |
| The Wrath roll | b | A link on the card | By hand |
| Sin gained | e | Never; a number on the sheet | Nobody keeps it |

### Disease, poison, injuries and healing

| Rule | Kind | The system | Today |
| --- | --- | --- | --- |
| A disease starting: incubation rolled, symptoms while active | b, d | By itself when the item is added; 4 of 17 never start (bug 9, #49) | Our code lists it |
| The days counting down; duration; the Lingering test | b, c | One click per day on the sheet; time does not move it | Nobody counts |
| An injury's days | b | The same click | Our code lists it |
| Catching a disease (contraction) | e | Nothing | By hand |
| Infection after a fight | c, d | A whisper to the GMs; misses a critical a player put on (bug 15) | By hand |
| Weapon poisons, their resist test | b, c | Scripted (38 of 52); the test opens in the target's owner's window | Nobody named |
| Rest: the daily Endurance test and "Apply Healing" | b | The sheet's Rest button, then one click | By hand, no tool for healed Wounds |
| The Heal skill, surgery, draughts | e | Nothing | By hand |
| A Critical Wound's own Wounds and effects | none | By itself | Already the fight engine's route |

### Extended tests and NPC rolls outside an attack

| Rule | Kind | The system | Today |
| --- | --- | --- | --- |
| An Extended Test's total and what happens at the target | b | An item on the actor keeps it; `extendedTests` is off, so bug 3 does not bite | The DM keeps it between rolls |
| An NPC's roll that is not an attack | b | Any actor's test can be rolled by code with the dice shown | In the DM's reply, no dice in Foundry |
| An opposed test outside a fight | b | The system's opposed test | The DM compares two numbers |
| One skill for the whole party, rolled unseen | b | GM Toolkit's silent group test, one call | One DM turn per PC |

These overlap the Haiku rolls build (#54): decide them together. **(mine)**

### Session start, money, XP, the rest

| Rule | Kind | The system | Today |
| --- | --- | --- | --- |
| Fortune back to Fate | b | GM Toolkit's Reset Fortune, one call; its "party" may miss the PC played from the GM login or take in sandbox copies (#63) | A tool call per PC |
| `/pay` cards | none | By itself | Already used for wages |
| `/credit ... target=` | d | Takes money away when the player is out (bug 2) | Not used |
| Availability and stock (`/avail`); a posted item's Pay and Haggle | b | One command or click | From the GM screen text |
| The Income Endeavour | a | The income test works the coin out; the player drags it to the sheet | The DM Helper works it out too |
| XP awarded | none | `/exp` card can be taken twice (bug 1) | Our code's `> Do: xp` line since 2026-11-25, no card |
| Spending XP, careers | none | Sheet buttons | The players' own |
| Character creation (`/char`); Endeavour pages | b | A window for the typer; module pages with a Perform button | Not done at the table; not read further |

## Where the system is wrong (kind d)

| # (#61) | What | Confirmed | What a brief does about it |
| --- | --- | --- | --- |
| 1 | An XP card can be taken twice | #67 | No XP cards: the Do line |
| 2 | `/credit target=` takes money away | read | Never use it |
| 5 | Terror loses its source's name | read | Psychology ticket |
| 6 | A closed test window throws; Terror then gives nothing | read | Our code answers windows, never closes them unanswered where a rule hangs on it |
| 7 | Fear reminder once per user, never for a real Fear | #67 | Round-end brief |
| 8 | Deafened or Blinded given outside a fight breaks every round end after it | #67 | Round-end brief |
| new | The round mark and the card's button read the *viewed* encounter; an empty, scene-less encounter is active in the world | #67 | Round-end brief |
| 9 | Blood Rot, Pneumonia, Scurvy, Sea Sickness never start | #64 | Disease ticket (#49) |
| 10 | A token-placed script runs twice | #67 | No world actor has one; noted |
| 12 | Sin drops twice on a reroll | read | Magic and prayers ticket |
| 15 | No infection reminder for a critical a player adds | read | Disease ticket |
| AM | Different Conditions' penalties added together, no cap | measured 2026-11-18 | Stays the DM's correction in the test line |

Bugs 3, 4, 11, 13 and 14 are left out: `extendedTests` is off (3), and the other four are small or
sit on nothing the table has met yet. **(mine)**

## Tickets this list graduates

| Part | Ticket | Rows it decides |
| --- | --- | --- |
| Round end | #68 (open), then one brief with the round counter (#66) | Ranks 1 to 4, bugs 7, 8 and the viewed encounter |
| Psychology | new grilling ticket | Ranks 6, 7, 13 (Fear and Terror lists), 19; bug 5 |
| Corruption and mutation | new grilling ticket | Ranks 5, 10, 13 (Corruption list) |
| Magic and prayers | new grilling ticket | Ranks 8, 9, 12; Sin; bug 12 |
| Disease, poison, injuries and healing | new grilling ticket, takes #49 in | Ranks 14, 15, 16; bugs 9, 15 |
| Tests the DM runs by hand | fold into #54's build or a new ticket after it | Ranks 11, 17 |
| Session start and money | one small grilling ticket, last | Ranks 18, 20, 21 |

No ticket: XP (the Do line took it), character creation and Endeavour pages (nothing at the table
differs).

## What this file does not settle

- Whether a card pressed by our code for an NPC behaves for Fear, Terror, Corruption and spell
  damage as it did for Bleeding, Poisoned and Ablaze in #67. Each part's brief names its own check.
- The scripts on single spells, prayers and poisons were counted (#64), not read one by one.
- How often each rule comes up: no campaign session has been played.
