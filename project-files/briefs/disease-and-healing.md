# Brief: disease, poison, injuries and healing

Status: READY TO BUILD. Not built. Dustin answered "recc" to all eight round 1 questions
(2026-12-03, 11:57 PM ET) and "recc" to all three round 2 questions (11:58 PM ET), so every answer
under "Decisions" is his decision: do not re-ask. Spec issue: #94. Decides ticket #72 (the automation map
#60: ranks 14, 15 and 16 in `research/foundry-automation/takeover-list.md`).
QUEUED (his round 2 answer 3): at the end of the build queue, after routine blows (#88): Build 1 is the
fifth and Build 2 the sixth of the eight automation builds, after Corruption.
Thread: "Design the open Foundry automation items" (design, Fable, 2026-12-03).
Build: two builds, each an Opus cloud thread, then the PC step (workflow rules 1, 5, 8 and 9).
Build 1 is the days and the healing. Build 2 is infection, poison and catching a disease.
**Both need `tests-by-code.md` Build 1.** Food and water (#80) is a neighbour: where it is built
first, this joins its rule that nobody heals while going without.

## Goal

A wound, an illness and an injury each run their course by the calendar with nobody counting. When
game days pass, a disease's and an injury's days come off by themselves, and the test at an
illness's end reaches the right player. A night's sleep heals by the book with one roll, and a week
of rest is one line. A Heal test heals the right number without sums. After a fight the people who
may be infected are tested, not forgotten. Generic: any disease in the owned books, any party.

## What the books say

Core Rulebook. Own words; the page is the source.

| Fact | Where |
| --- | --- |
| Natural healing: after a good sleep, once a day, a character may try an Average (+20) Endurance Test and heals SL plus Toughness Bonus; each day spent taking it easy heals Toughness Bonus more | p. 181 |
| Nobody going without food or water heals Wounds or loses Fatigue naturally | p. 181 |
| Heal: a pass heals Intelligence Bonus plus SL, one Heal roll for a patient after each encounter; with clean dressings no Infection comes of the injury; it takes off one Bleeding plus one for each SL; a failed test can cost Wounds; an Astounding Failure gives a Minor Infection; it diagnoses and treats disease | p. 123, p. 188 |
| Some Critical Wounds and Conditions need medical attention, some surgery | p. 181 |
| A disease has a way it is caught, an incubation, a duration and symptoms; some symptoms have a step each day | pp. 186-189 |
| Minor Infection: a Very Easy (+60) Endurance Test after a fight in which you took a Critical Wound | p. 187 |
| Festering Wound: an Easy (+40) Endurance Test after a fight with a creature that has Infected, if it took Wounds off you | pp. 187, 340 |
| Lingering: at a disease's end, an Endurance Test or it turns into something worse | p. 189 |
| Poisoned: an Endurance Test at the round's end (the round-end pass does it, live) | p. 169 |

## What is already there (so nothing is built twice)

- **The system** (`research/foundry-automation/system-outside-attacks.md`): a disease item starts
  by itself (incubation rolled, symptoms on when active; the four "Instant" ones since #49,
  `disease-start.js`). Its days come off **one click a day on the sheet**; game time does not move
  them. `decrement()` on the item is that click. At the end, `finishDuration()` opens the Lingering
  test in the window of whoever clicked and makes the Festering Wound or Blood Rot. Injuries count
  the same way.
- **Rest** is a button on the sheet: the Endurance test with the rest flag, then "Apply Healing" on
  its card. Nothing heals by the calendar.
- **The Heal skill** does nothing in the system: a plain test. Today the DM works the Wounds out
  and has no line that gives Wounds back (`do.js`: "no form touches Wounds"; `> Damage:` takes).
- **At a fight's end** the system whispers the GMs "End Combat - Infections" (who took a Critical
  Wound, missing one a player put on, bug 15) and "End Combat - Diseases" (creatures with the
  Disease trait). Nobody at our table reads them.
- **Weapon poisons** are scripted (38 of 52): the resist test opens in the window of the target's
  owner. For an NPC that is a window nobody answers.
- **The DM Helper** (`dm-helper.js`): `runDays` runs once for each game day (wages, offstage
  clocks), `pass` moves time and adds the dawn's `due` lines, and `dueParts` already *lists* each
  disease and injury with its days. It counts nothing down.
- **The fight engine** keeps who took a Critical Wound and who lost Wounds to whom (`taken.js`).
- **Food and water (#80, queued)** designed the pattern used here: a PC's daily test opens in the
  player's window, and a long `pass` stops at the first dawn a PC's test is due.

## Decisions

### Dustin's answers, round 1 (asked 2026-12-03 11:27 PM ET; "recc" to all eight, 11:57 PM ET; numbered as asked)

5. **Natural healing: one night is the player's own roll; several days passed at once are rolled
   by code**, in the open, with the total told.
2. **A forced test left unrolled stays owed** (see `tests-by-code.md`). The rest roll is not forced:
   it is an offer.

### Dustin's answers, round 2 (2026-12-03, "recc" to all three, 11:58 PM ET)

3. **The queue.** The eight automation builds go at the end of the build queue, after routine blows (#88), in
   this order: tests by code Build 1, Psychology, magic and prayers Build 1, Corruption, disease and healing
   Build 1, disease and healing Build 2, tests by code Build 2, shopping. This brief's builds are fifth and sixth.

### Settled by earlier answers (told, not asked)

- A PC's test in the player's own window, an NPC's by code, a PC's loss applied by code (#68).
- The system's own counting and its own Rest test are used; our code makes the calendar press
  them (#60 answer 3).
- An away player's character is not counted while they are away (food and water).
- A long `pass` stops at the first dawn a PC's test falls due (food and water, told 2026-11-27).
- Hirelings are run by code.

## How it works

### Build 1: the days, and healing

**The day engine.** `runDays` gains a part, run once for each game day at dawn, for each PC in the
game and each employed hireling:

- Each disease and each injury on the sheet gets the system's own `decrement()`, once. Incubation
  runs out and the illness takes hold with its symptoms; a duration runs down; an injury's days
  run down. A span in hours or minutes is counted from the game clock in the same way.
- **A PC's last day of an illness** (the Lingering test): the decrement is asked of the window
  that plays them, so the system's test opens there, and it is an owed test. A `pass` of several
  days stops at that dawn and says so; the next `pass` is refused until it is rolled. A hireling's
  is rolled by code in the open.
- **A symptom with a step each day** (Core pp. 188-189): a small table,
  `dm-kit/foundry/symptoms.json`, names those symptoms, the test and what a fail does, in our own
  words with the page. At dawn the engine gives that test (a PC's is owed, with the same stop) and
  tells the DM the result and the book's consequence. The DM applies it; a death is the DM's to
  tell and the player's last moment.
- The `pass` answer and the dawn's `due` lines say what moved: "Gundrik: Minor Infection, 3 days
  left. Lambert: Broken Arm has run its days."
- A hand on the calendar goes the same way through `upkeep.js`, as wages do.

**A night's sleep and days of rest (decision 5).** `pass` takes one more word:

    pass {hours: 8, rest: "sleep"}        a night's sleep
    pass {days: 3, rest: "easy"}          three days taking it easy

- **One dawn.** Each wounded PC gets an offer, not a demand: a gold button "Rest: roll to heal".
  It rolls the system's own Rest test (Average +20) in the player's window, and code applies the
  healing (SL plus Toughness Bonus, never less than 0). Once a day. The offer goes when it is
  rolled, when Wounds are full, or at the next sleep.
- **Several dawns in one `pass`.** Code rolls each PC's test for each night in the open, stops at
  full Wounds, and tells the total: "Miri: three nights, healed 9, now 12 of 12."
- `rest: "easy"` adds Toughness Bonus Wounds for each full day, with no roll.
- Hirelings are always rolled by code.
- Nobody heals who is marked as going without food or water (#80's flag, where it exists).
- Without the word, time passes and nobody heals: marching through the night is not rest.

**The Heal skill.** The test line gains an ending:

    > Test for Lambert: Heal, Challenging, on Miri
    > Test for Lambert: Heal, Difficult (-10), on Gundrik, staunch
    > Test for Lambert: Heal, Challenging, on Miri, dressed

- When the roll lands code applies it and the roll turn says what it did. Plain: the patient heals
  Intelligence Bonus plus SL; a total below 0 costs the patient that many Wounds; an Astounding
  Failure also gives a Minor Infection. One Heal roll for a patient after each encounter: a second
  is refused until that patient has lost Wounds again.
- `staunch`: a pass takes off one Bleeding plus one for each SL, and heals nothing.
- `dressed`: clean dressings were used. A pass also drops that patient's owed infection test from
  the last fight (Build 2), and bandages or a poultice named in the line come off the healer's
  sheet.
- An NPC healer is the `roll` action with `on: "<patient>"`, with the same outcome.
- Diagnosing and treating a disease, surgery and medical attention for a Critical Wound stay the
  DM's ruling from the roll; Build 2's `> Do: disease` changes an illness's days.

**Wounds given back by a line.** `> Heal: <token>, N[, reason]` mirrors `> Damage:`: it adds
Wounds up to the maximum and says the new total. It is for whatever no script covers (a draught
the DM rules on, an unscripted prayer, a healer's care in downtime). A scripted potion or draught
is used by the player from their own sheet, as the system has it.

### Build 2: infection, poison, catching a disease

**At a fight's end.** Code drops the system's Infections and Diseases whispers before they are
made, and the fight's closing facts gain a part:

- **Minor Infection.** Each PC and hireling who took a Critical Wound in the fight (our own
  record, so a critical a player put on is not missed) gets a Very Easy (+60) Endurance Test: a
  PC's is owed, a hireling's rolled. A fail adds the system's Minor Infection, which starts its
  own incubation. The facts say: "Infection: Miri owes a Very Easy Endurance Test (Critical Wound).
  A Heal test with clean dressings before she rolls drops it."
- **Festering Wound.** Each one who lost Wounds to a creature with the Infected trait gets an Easy
  (+40) Endurance Test the same way; a fail adds the Festering Wound.
- **A creature with the Disease trait.** The facts name it and whom it wounded, with the line to
  write. Whether and how the illness is caught is that disease's own text: the DM's call.

**Catching a disease by the DM's line** (new `> Do:` forms):

    > Do: disease Gundrik, Ratte Fever, test endurance, challenging
    > Do: disease Miri, The Black Plague
    > Do: disease Gundrik, Ratte Fever, days -2
    > Do: disease Gundrik, Ratte Fever, cured

- With `test`: an owed test for a PC (rolled for a hireling); a fail adds the disease from the
  owned compendia. Without it the disease is added at once. The name must be a disease item in an
  owned compendium, else the line is refused with the near names.
- `days +N` or `-N` changes what is left (a healer's treatment, Core p. 188). `cured` ends it.

**Poison.** A poison's resist test on an NPC is answered by code in the open (the NPC rule
windows of `tests-by-code.md` Build 2; that build is queued after this one, so this build brings a
watcher for poison alone, which Build 2 of tests by code then takes over). A
PC's opens in the player's window as the system has it, and is an owed test.

**The guide.** A few lines of rule stay in the guide: the rest word on `pass`, the Heal line's endings,
`> Heal:`, and that code applies what it applies and the DM never applies it again. The how-to is two parts:
`guide/rules/sickness.md` (the disease line, a symptom's daily step, what stays a ruling: diagnosis, surgery,
a consequence), carried by the dawn lines when someone is ill, and `guide/rules/after-a-fight.md` (the
infection part), carried by the fight's closing facts when someone owes an infection test. The guide (`dm-kit/CLAUDE.md`) is at its cap (`test_pages.py`: 149,000 bytes since guide look-ups #89 Build 2). This build adds
no net bytes to it: the by-hand steps it takes out pay for the few rule lines it adds, and the how-to goes in
a part, `dm-kit/guide/<subject>/<part>.md` (3 KB at most, first line `When: ...`), listed in
`dm-kit/guide/parts.json`. Where code raises the moment the part rides on that prompt (an `event`); where a
helper's answer starts it, on the answer (`tool`, live since #89 Build 2).

## Out of scope (do not build)

- Surgery, amputations and medical attention for a Critical Wound by code.
- Losing Fatigued by rest (a Condition the DM takes off).
- Applying a daily symptom's consequence by code (a death above all).
- Diseases, injuries and healing for NPCs other than employed hirelings.
- How a Disease-trait creature's illness is caught, beyond naming it.
- Cold and heat Exposure, drowning and suffocation (Core p. 181).
- New modules.

## What it touches

- `dm-kit/foundry/dm-helper.js`: `runDays` (the day part), `pass` (the rest word, the stop at a
  dawn with a PC's test due), `tick`, the `due` lines, the `roll` action's `on`.
  `dm-kit/foundry/symptoms.json` (new) and its deploy-map line.
- `dm-kit/voice/foundry-module/malus-narrator/`: new `sick-engine.js` (pure: what comes off, who
  is due, the Heal outcome, the fight-end list) and `sick.js`; `panel.js` and `offers.js` (the
  Heal endings, the rest offer); `fight.js`, `combat.js`, `taken.js` (the fight-end part, `> Heal:`);
  `do.js` (`disease`); `upkeep.js`; `tests.js` (called).
- `dm-kit/panel/`: `do_lines.py`, `do-config.json`, the readers of rules lines (`> Heal:`), tests.
- `dm-kit/CLAUDE.md` (no net bytes), new guide parts and `dm-kit/guide/parts.json`, `dm-kit/panel/pages.py`
  (their events), `dm-kit/table-rules.md`, `dm-kit/players-guide.md` (the rest button).
- `dm-kit/sandbox/check.json`, `tests.md`; `tools/test/` (new `sick-engine.test.mjs`, more in
  `offers.test.mjs`); `dm-kit/build-test/disease-and-healing/`.
- It shares `dm-helper.js`, `fight.js`, `panel.js` and the guide with other builds, and `runDays`
  and `pass` with food and water (#80): one at a time.

## How to check it worked

In the cloud, before the push: `node --test tools/test/*.test.mjs` with tests for the day part
(incubation to active, duration to the last day, an injury's days, hours from the clock, an away
PC, the stop at a due dawn), the rest word (one dawn offers, several roll, easy days, once a day,
full Wounds, going without), the Heal outcome (the sum, below 0, Astounding Failure, one after an
encounter, staunch, dressed), the fight-end list (a Critical Wound, Infected, Disease), the
disease line; the panel unit tests; `node --check`; JSON parses.

The PC step, in the sandbox on the PCs' copies and a sandbox hireling, after a world backup, with
forced dice:

### Build 1, PC step

1. **Probe**: `decrement()` on a disease and an injury by code; what `finishDuration()` opens and
   where; the Rest test's flag and what its "Apply Healing" writes; the units a disease's spans
   use in the owned compendia; the names in `symptoms.json` against the compendia.
2. A copy with a disease in incubation: `pass` one day takes a day off; at 0 it is active with its
   symptoms. Three days at once take three.
3. A copy on its illness's last day: the `pass` stops at that dawn, the Lingering test is owed in
   the player's window; a second `pass` is refused; rolled, the time can pass. The hireling's is
   rolled in the open.
4. A copy with an injury: its days run down; at 0 the line says so.
5. `pass {hours: 8, rest: "sleep"}`: each wounded copy has the rest button; a forced +2 SL heals
   2 plus Toughness Bonus; a second press the same day is refused; a full copy gets no button.
6. `pass {days: 3, rest: "easy"}`: three rolls a copy in the open, Toughness Bonus more a day,
   the total told, nothing past full.
7. `pass {hours: 8}`: nobody heals.
8. `> Test for <copy>: Heal, Challenging, on <copy 2>` with a forced +3 SL: copy 2 heals
   Intelligence Bonus plus 3; a second Heal on copy 2 is refused; a forced fail below 0 costs
   Wounds; `staunch` takes Bleeding off and heals nothing.
9. `> Heal: <copy>, 4`: four Wounds back, capped at the maximum.
10. A hand on the calendar gives the same lines in the digest.
11. The "Sandbox check" macro is green. Nothing reached the campaign PCs.

### Build 2, PC step

1. **Probe**: the fight's flag for minor infections against our record; the Infected and Disease
   traits on a sheet; a poison's resist window for an NPC target.
2. A sandbox fight where a copy takes a Critical Wound: no Infections whisper; the copy owes a
   Very Easy Endurance Test; a forced fail adds Minor Infection with its incubation running.
3. The same, with a `dressed` Heal passed before the roll: the owed test is gone.
4. A creature with Infected wounds a copy: an Easy test owed; a forced fail adds Festering Wound.
5. `> Do: disease <copy>, <a Core disease>, test endurance, challenging`: owed; a forced fail adds
   it; `days -2` and `cured` work; a wrong name is refused with near names.
6. A poisoned blade on a sandbox NPC: its resist is rolled in the open, no window left.
7. The "Sandbox check" macro is green. Nothing reached the campaign.

Watch list (a real table): a player's rest button on their own PC; a real illness run from catching
to its end across sessions.

## Readings told to Dustin, not asked

- The rest roll is an offer, as the book says "may": nobody is made to roll it.
- Time passed without the rest word heals nobody.
- A failed rest roll still heals if SL plus Toughness Bonus is above 0, and never takes Wounds.
- A day runs dawn to dawn, as in food and water.
- A character whose player is away is not counted down while they are away.
- A daily symptom's consequence, a death included, is applied by the DM, not by code.
