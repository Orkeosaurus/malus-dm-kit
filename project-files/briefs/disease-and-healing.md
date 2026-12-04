# Brief: disease, poison, injuries and healing

Status: READY TO BUILD. Not built. Dustin answered "recc" to all eight round 1 questions
(2026-12-03, 11:57 PM ET) and "recc" to all three round 2 questions (11:58 PM ET), so every answer
under "Decisions" is his decision: do not re-ask. Spec issue: #94. Decides ticket #72 (the automation map
#60: ranks 14, 15 and 16 in `research/foundry-automation/takeover-list.md`).
QUEUED (his round 2 answer 3): at the end of the build queue, after routine blows (#88): Build 1 is the
fifth and Build 2 the sixth of the eight automation builds, after Corruption.
Thread: "Design the open Foundry automation items" (design, Fable, 2026-12-03).
**Dustin's seven healing answers (2026-12-04, 4:45 AM ET, "Send healing only")** are folded in by the
thread "Add healing answers to the disease plan" (design, Fable): see "Dustin's healing answers" under
Decisions. Four matched what was here. Three changed it, and his words won: recurring NPCs heal on the
same clock, a Critical Wound's penalty is kept in front of the table while it heals, and a healer for
hire has the book's price. The queue place is unchanged, and it is still two builds.
Build: two builds, each an Opus cloud thread, then the PC step (workflow rules 1, 5, 8 and 9).
Build 1 is the days, rest and the Heal skill. Build 2 is infection, poison, catching a disease,
Critical Wounds while they heal and healers for hire.
**Both need `tests-by-code.md` Build 1.** Food and water (#80) is a neighbour: where it is built
first, this joins its rule that nobody heals while going without.

## Goal

A wound, an illness and an injury each run their course by the calendar with nobody counting. When
game days pass, a disease's and an injury's days come off by themselves, and the test at an
illness's end reaches the right player. A night's sleep heals by the book with one roll, and a week
of rest is one line. A Heal test heals the right number without sums. After a fight the people who
may be infected are tested, not forgotten. A Critical Wound's penalty is not forgotten while it
heals, and a lost eye stays lost. The people the story keeps (hirelings and recurring NPCs) heal on
the same calendar as the party. A healer for hire costs what the book says. Generic: any disease in
the owned books, any party.

## What the books say

Core Rulebook. Own words; the page is the source.

| Fact | Where |
| --- | --- |
| Natural healing: after a good sleep, once a day, a character may try an Average (+20) Endurance Test and heals SL plus Toughness Bonus; each day spent taking it easy heals Toughness Bonus more | p. 181 |
| Nobody going without food or water heals Wounds or loses Fatigue naturally | p. 181 |
| Heal: a pass heals Intelligence Bonus plus SL, one Heal roll for a patient after each encounter; with clean dressings no Infection comes of the injury; it takes off one Bleeding plus one for each SL; a failed test can cost Wounds; an Astounding Failure gives a Minor Infection; it diagnoses and treats disease | p. 123, p. 188 |
| Some Critical Wounds and Conditions need medical attention, some surgery | p. 181 |
| Lost Wounds carry no penalty. A Critical Wound carries the penalties of its table entry, and is not healed until every Condition it gave is gone and every penalty that is not permanent is over; Wounds still heal by the normal rules meanwhile | p. 181 |
| Wounds that cannot heal: one for each Wounded symptom; one for each amputated part until a surgeon treats it with a Heal Test | pp. 189, 180-181 |
| Wounded symptom: each day an Endurance Test or a Festering Wound; a passed Heal Test that day saves the test | pp. 189-190 |
| Broken bone: 30+1d10 days, then an Average (+20) Endurance Test or a permanent loss; an Average (+20) Heal Test within a week saves that test. Torn muscle: 30 less Toughness Bonus days; for a minor one a Heal Test takes off a day plus one for each SL, once | pp. 179-180 |
| An amputated part is lost for good, with the penalties the book gives for that part | p. 180 |
| Surgery (a Talent): treats a Critical Wound marked Surgery; afterwards the patient takes an Average (+20) Endurance Test or gains a Minor Infection | p. 146 |
| Heal on a disease: each full day the patient rests under the healer's care takes a day off its duration, never below one | p. 123 |
| A Doktor's single visit for medical attention costs 4 to 6 shillings; hired, 5/- a quick job, 15/- a day, 5 GC a week | p. 309 |
| Any other career is hired for coin equal to its Status for a quick job, three times that for a day | p. 309 |
| Barber-surgeons are back-street physicians who do most cheap surgery. The Physician career: Apprentice Brass 4 (Heal, Field Dressing), Physician Silver 3 (Surgery, Trade (Barber)), Doktor Silver 5 | p. 57 |
| The Cult of Shallya helps by need alone, without judgement; its temples have an infirmary; its remedies are free, though a donation is expected; offerings to Shallya are food, medicine and coins | pp. 210, 189, 204 |
| Healing Draught 10/-, Healing Poultice 12/-, Bandage 4d | pp. 307-308 |
| Middenheim, the clinic in the city book: 2 shillings for medical attention (a place's own printed price) | Middenheim module |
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

### Dustin's healing answers (2026-12-04, 4:45 AM ET, "Send healing only"; his words win; do not re-ask)

He answered a healing plan put to him in another chat. Each answer, and what it did to this brief:

1. **Sheets: the DM updates Wounds on the sheets itself as game days pass.** MATCHES. Code writes
   every Wound this brief heals; nobody types a number. It tightened two things: a `pass` over a night
   with someone wounded must say how the night was spent (below), and a rest roll a player left
   unrolled is rolled by code at the next sleep, so no night's healing is lost.
2. **Rate: healing follows the book, so rest against travelling rough matters.** MATCHES, made
   plainer. Three kinds of night: a day taking it easy (the roll and Toughness Bonus more), a good
   sleep after a day on the road or at work (the roll alone), a rough night with no good sleep
   (nothing). The Wounds the book holds back (a Wounded sore, an untreated amputation) are held back.
3. **Heal tests: the player whose character does the healing rolls them.** MATCHES (the
   `> Test for <healer>: Heal ... on <patient>` line).
4. **Infection: untreated wounds can fester and turn into disease, by the book.** MATCHES (Build 2:
   Minor Infection, Festering Wound, the Lingering test's Festering Wound and Blood Rot). ADDED from
   the book: a Wounded sore's daily test and the Heal test that saves it (`tend`), and the infection
   test after surgery.
5. **Critical Wounds: the DM reminds players of the penalty and applies it to their rolls while
   healing; permanent ones (a lost eye, a severed hand) are recorded on the sheet for good.** NEW.
   Before, the engine only counted an injury's days. Now Build 2 has "Critical Wounds while they heal".
6. **NPCs: hirelings and recurring NPCs heal on the same clock.** CHANGED. Before, only employed
   hirelings were counted and every other NPC was out of scope. Now a recurring NPC (one with an NPC
   card and a sheet of their own) is counted too.
7. **Paid healing: physicians, barber-surgeons and temples at book prices, the DM rolling for the
   NPC healer.** The roll MATCHES (the `roll` action with `on`). The prices are NEW: Build 2 has
   "A healer for hire".

### Settled by earlier answers (told, not asked)

- A PC's test in the player's own window, an NPC's by code, a PC's loss applied by code (#68).
- The system's own counting and its own Rest test are used; our code makes the calendar press
  them (#60 answer 3).
- An away player's character is not counted while they are away (food and water).
- A long `pass` stops at the first dawn a PC's test falls due (food and water, told 2026-11-27).
- Hirelings are run by code. So are recurring NPCs (healing answer 6).
- Coin leaves a sheet only by its player's own click (shopping #95, the guide): a healer's fee is a
  pay card, never taken.

## How it works

### Build 1: the days, and healing

**The day engine.** `runDays` gains a part, run once for each game day at dawn, for each PC in the
game, each employed hireling and each recurring NPC (healing answer 6):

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
- A hand on the calendar goes the same way through `upkeep.js`, as wages do. A hand move carries
  no rest word, so it heals nobody: its digest says so, and the DM gives back what the story earned
  with `> Heal:`.

**Recurring NPCs (healing answer 6).** A recurring NPC is one with an NPC card (`dm-kit/npcs/`, the
guide's card rule: a name and real dealings, or sure to come back) whose card is `status: alive` and
names an `actor:` that is that person's own sheet. Crowds, nameless foes and anyone without a card
are not counted.

- The bridge already reads the cards (`npc_cards.py`, `/people`). It gains an answer that lists the
  living cards with an actor, and the day engine asks for it when days run. If the bridge does not
  answer, PCs and hirelings are still counted, the dawn lines say the recurring NPCs were not, and
  they catch up at the next run: each sheet keeps the last day it was counted, so nobody is counted
  twice or missed. A card made later counts from the day it is made.
- An actor that is not the NPC's own (a shared book sheet such as "Bandit" behind an unlinked
  token) is skipped, said once in the dawn lines.
- Their days come off like anyone's. Every roll for them (the night's rest, a Lingering test, a
  symptom's step, an infection test) is made by code and shown to the DM alone: a villain mending
  out of sight must not show on a player's screen. Their lines are in the DM's dawn lines only.
- A recurring NPC heals as one who sleeps each night (the roll alone) unless the DM names them in
  the rest word's `easy`. `rough` is the party's night, not theirs.
- The sandbox counts its own cards (`sandbox\npcs`).

**A night's sleep and days of rest (decision 5, healing answers 1 and 2).** `pass` takes one more
word, and it names one of three kinds of night:

    pass {days: 3, rest: "easy"}          three days taking it easy: the roll, and Toughness Bonus more a day
    pass {hours: 8, rest: "sleep"}        a good sleep after a day on the road or at work: the roll alone
    pass {hours: 10, rest: "rough"}       no good sleep (a march through the night, a storm in the open, a cell): nothing
    pass {days: 2, rest: "sleep", easy: "Lambert"}     the party travels; Lambert stays in bed

- **The word is asked for when it matters.** A `pass` that crosses a dawn while a PC in the game or
  a hireling is short of Wounds, with no rest word, is refused before time moves: "This crosses a dawn and Miri is
  wounded. Say rest: easy, sleep or rough." With nobody wounded no word is needed. So Wounds move by
  themselves as days pass (answer 1) and a night is never skipped by a forgotten word.
- **One dawn.** Each wounded PC gets an offer, not a demand: a gold button "Rest: roll to heal".
  It rolls the system's own Rest test (Average +20) in the player's window, and code applies the
  healing (SL plus Toughness Bonus, never less than 0). Once a day. The offer goes when it is
  rolled or when Wounds are full. One still unrolled when the next night's rest comes is rolled by
  code in the open first, so the night is not lost (answer 1; the roll can only help, it never takes
  Wounds).
- **Several dawns in one `pass`.** Code rolls each PC's test for each night in the open, stops at
  full Wounds, and tells the total: "Miri: three nights, healed 9, now 12 of 12."
- `rest: "easy"` adds Toughness Bonus Wounds for each full day, with no roll. `easy: "<names>"`
  beside another word gives it to those named alone.
- Hirelings are always rolled by code, in the open. Recurring NPCs are rolled by code, to the DM alone.
- Nobody heals who is marked as going without food or water (#80's flag, where it exists).
- `rest: "rough"` heals nobody in the party.
- **Wounds the book holds back.** Healing by any route in this brief (rest, the Heal skill,
  `> Heal:`) stops short of the maximum by one Wound for each Wounded symptom on the sheet (Core
  p. 189) and one for each amputated part no surgeon has treated (pp. 180-181; Build 2's `surgery`
  ending marks it treated; until Build 2 only the Wounded symptom is counted). The line says why:
  "Miri: healed 4, now 11 of 12. 1 Wound stays open: Wounded (Minor Infection)."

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
- `tend`: the day's care of a sick patient (answer 4; Core pp. 123, 190). A pass means the patient's
  Wounded symptom asks no Endurance Test at the next dawn, and, where the next `pass` names the
  patient in `easy`, each full day takes one more day off the illness, never below one. It heals no
  Wounds and is not the one Heal roll after an encounter.
- An NPC healer is the `roll` action with `on: "<patient>"` and the same endings, with the same
  outcome (answer 7: the DM rolls for the healer; Build 2 adds the fee).
- Diagnosing and treating a disease, surgery and medical attention for a Critical Wound stay the
  DM's ruling from the roll; Build 2's `> Do: disease` changes an illness's days.

**Wounds given back by a line.** `> Heal: <token>, N[, reason]` mirrors `> Damage:`: it adds
Wounds up to the maximum and says the new total. It is for whatever no script covers (a draught
the DM rules on, an unscripted prayer, a healer's care in downtime). A scripted potion or draught
is used by the player from their own sheet, as the system has it.

### Build 2: infection, poison, catching a disease, Critical Wounds, healers for hire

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
- **Recurring NPCs** who fought are tested the same way, by code, shown to the DM alone.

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

**Critical Wounds while they heal (healing answer 5).** The system already does much of this: 121
of the 124 Critical Wound items and all 27 injury items in the owned modules carry scripted effects
(`research/foundry-automation/world-settings-and-scripts.md`). Nobody has yet seen which of them
change a roll by themselves. So the probe comes first, and our code fills what it finds missing.

- **What each one does** is a small table, `dm-kit/foundry/injuries.json`: for each Critical Wound
  and injury in the owned compendia, in our own words with the page, its penalty, what it bears on
  (every test; tests with that arm, leg or sense; Move), whether it is permanent, and what the probe
  found the item's own effect does (applies by itself, is a choice in the roll's window, does nothing).
- **Reminding.** While a PC carries a Critical Wound or an injury, their player gets a private line
  at each dawn and when a session opens: "Lambert: Torn Muscle (Minor), left arm. -10 to tests with
  that arm. 19 days left." The DM's dawn lines and the `due` answer carry the same for everyone
  counted. The table state the DM reads each turn gains a "Carrying" line for each one in the scene,
  so the penalty is in front of the DM before a test line is written.
- **Applying.** Code puts the penalty in the roll:
  - A penalty the item's effect applies by itself is left to it, never added twice.
  - A penalty on every test (or a characteristic's loss) that the item does not apply is added by
    the test engine as the roll's modifier, for a PC's test, an NPC's roll and an attack alike.
  - A penalty that is a choice in the roll's window, or that bears only on a limb or a sense, is
    chosen or added by code where the test names the limb or sense (a weapon in that hand, a
    Perception test by sight); elsewhere it is the DM's ruling, written as the test line's
    modifier with the "Carrying" line in front of it.
  - The offer and the roll's turn always say what was counted: "counted: Torn Muscle (Minor) -10".
- **Healed.** An injury's days come off in the day engine (Build 1). When they run out, a broken
  bone's Average (+20) Endurance Test (Core p. 179) is owed by a PC and rolled by code for a hireling
  or a recurring NPC. A pass takes the injury off. A fail records the book's permanent loss.
- **Permanent.** A lost part (an eye, a hand, an ear, fingers, toes, teeth, a nose, a tongue, a
  foot, a leg, an arm: Core p. 180) and a badly set bone stay on the sheet for good: the owned
  compendium's own injury item where there is one, otherwise a lasting effect named for it with the
  book's numbers. The day engine never counts it down and nothing in the kit removes it. It is said
  once when it happens, to the player and the DM, and after that it is in `due` and "Carrying", not
  in the daily reminder.
- **Two more endings on the Heal line** (the player's Heal test, or the `roll` action for an NPC
  healer):

      > Test for Lambert: Heal, Average (+20), on Gundrik, injury Broken Arm
      > Test for Lambert: Heal, Challenging, on Miri, surgery Severed Hand

  - `injury <name>`: the book's own help for that injury. A broken bone set within a week of the
    break: a pass drops its end test (p. 179). A minor torn muscle: a pass takes off a day and one
    for each SL, once (p. 180). Anything else: the roll is told and the DM rules.
  - `surgery <name>`: refused unless the healer has the Surgery Talent (p. 146). A pass on an
    amputated part marks it treated, so its held-back Wound can heal. On a Critical Wound marked
    Surgery the pass is told and the DM takes off what the book says it ends. Either way the
    patient then takes an Average (+20) Endurance Test or gains a Minor Infection (p. 146): a PC's
    is owed, anyone else's rolled.

**A healer for hire (healing answer 7).** Book prices, and the DM rolls for the healer.

| Healer | Fee for one visit | Rolls | Where |
| --- | --- | --- | --- |
| Doktor (a Guild physician) | 4 to 6 shillings, 5 where nothing says dearer or cheaper | The Up in Arms Doktor sheet: Heal 51, Surgery, Field Dressing | Core p. 309; Up in Arms p. 113 |
| Barber-surgeon (a back-street physician: the Physician rank, Silver 3) | 3 shillings | Heal by the quick hireling rule for a second-rank career; has Surgery | Core pp. 57, 309 |
| Physician's apprentice, herbalist, hedge witch and the like | Coin equal to their Status (4d for Brass 4) | Heal by the quick hireling rule; no Surgery | Core p. 309 |
| Temple of Shallya (its infirmary) | No fee. A donation is expected, never demanded, and no one is turned away for want of one | A priestess: Heal by the quick hireling rule; her prayers are `magic-and-prayers.md` (#93) | Core pp. 189, 204, 210 |
| A place's own healer with a printed price (the Middenheim clinic, 2/-) | The printed price | As printed | That book |

- The table is `dm-kit/foundry/healers.json`, our own words with the page. The numbers a quick
  hireling rolls at are worked out in the build by Core p. 309's rule and written there with the page.
- The books Dustin owns give no healing price for any other temple. The DM says so rather than
  make one up (the DM rule on owned material), and may send the party to a doktor.
- Kept on for days (a doktor travelling with the party) is a hireling at the book's wage, through
  the wage ledger as it is today.
- **The steps**, one DM Helper action:

      healer {kind: "doktor", patient: "Miri", for: "heal"}
      healer {kind: "barber", patient: "Gundrik", for: "surgery Severed Hand", name: "Gotthard Neuber"}
      healer {kind: "temple", patient: "Lambert", for: "tend"}

  It answers with the fee and its page, and posts the system's pay card to the patient's player
  (the card wages use today; shopping's `bill` once #95 is live). Nothing is rolled until the card
  is paid: coin leaves a sheet only by its player's click. Paid, the digest says so and code rolls
  the healer's Heal test in the open (the `roll` action with `on` and the ending), and applies it
  as a PC healer's would be applied. A healer who is an actor in the world (a recurring NPC, a
  hired Doktor) rolls from their own sheet.
- `kind: "temple"` posts no card. The answer says a donation is expected, and where a player offers
  one the DM asks for that sum with `healer {kind: "temple", donation: "2ss", patient: ...}`.
- Draughts, poultices and bandages are goods at their list price (pp. 307-308) through shopping
  (#95), not this action.
- A hireling's or a recurring NPC's fee is not coin code tracks: the DM says who pays, and a PC who
  pays for them gets the card.

**The guide.** A few lines of rule stay in the guide: the rest word on `pass`, the Heal line's endings,
`> Heal:`, and that code applies what it applies and the DM never applies it again. The how-to is two parts:
`guide/rules/sickness.md` (the disease line, a symptom's daily step, what stays a ruling: diagnosis, surgery,
a consequence), carried by the dawn lines when someone is ill, and `guide/rules/after-a-fight.md` (the
infection part), carried by the fight's closing facts when someone owes an infection test. The healing
answers add two more parts: `guide/rules/injuries.md` (a Critical Wound's penalty and the "Carrying" line,
what code counts and what stays the DM's modifier, the `injury` and `surgery` endings, what is permanent),
carried by the dawn lines and the table state when someone carries one, and `guide/rules/healers.md` (the
`healer` action, the fees, the temple's donation, that the DM never makes up a price), carried by the
`healer` answer. The guide (`dm-kit/CLAUDE.md`) is at its cap (`test_pages.py`: 149,000 bytes since guide look-ups #89 Build 2). This build adds
no net bytes to it: the by-hand steps it takes out pay for the few rule lines it adds, and the how-to goes in
a part, `dm-kit/guide/<subject>/<part>.md` (3 KB at most, first line `When: ...`), listed in
`dm-kit/guide/parts.json`. Where code raises the moment the part rides on that prompt (an `event`); where a
helper's answer starts it, on the answer (`tool`, live since #89 Build 2).

## Out of scope (do not build)

- Taking a Critical Wound or its Condition off after surgery or medical attention: the roll is told
  and the DM rules. (Code does mark an amputation treated and give the infection test after surgery.)
- The Surgery Talent's long operation for trouble inside the body (an Extended Heal Test, p. 146).
- Hooks, peg legs and other replacements, and learning to use the other hand with XP (p. 180).
- Losing Fatigued by rest (a Condition the DM takes off).
- Applying a daily symptom's consequence by code (a death above all).
- Diseases, injuries and healing for anyone without an NPC card: crowds, nameless foes, passers-by.
  A recurring NPC with no sheet of their own has nothing to count: their state is the card's words.
- Healing by prayer or spell (`magic-and-prayers.md`, #93).
- A healing price for any temple but Shallya's, and any fee the owned books do not give.
- Haggling a healer's fee, and coin for hirelings and NPCs beyond the wage ledger (shopping, #95).
- How a Disease-trait creature's illness is caught, beyond naming it.
- Cold and heat Exposure, drowning and suffocation (Core p. 181).
- New modules.

## What it touches

- `dm-kit/foundry/dm-helper.js`: `runDays` (the day part, recurring NPCs), `pass` (the rest word and
  its refusal, `easy`, the stop at a dawn with a PC's test due), `tick`, the `due` lines, the `roll`
  action's `on`, the new `healer` action (Build 2), the "Carrying" line in `status` (Build 2).
  `dm-kit/foundry/symptoms.json`, `injuries.json` and `healers.json` (new) and their deploy-map lines.
- `dm-kit/panel/npc_cards.py` and `bridge.py`: the answer that lists living cards with an actor
  (Build 1), with tests.
- `dm-kit/voice/foundry-module/malus-narrator/`: new `sick-engine.js` (pure: what comes off, who
  is due, the Heal outcome, the Wounds held back, the fight-end list, which penalty counts for which
  test) and `sick.js`; `panel.js` and `offers.js` (the Heal endings, the rest offer); `fight.js`,
  `combat.js`, `taken.js` (the fight-end part, `> Heal:`, a Critical Wound's penalty on an attack);
  `do.js` (`disease`); `upkeep.js` (a hand move, a healer's fee paid); `tests.js` (called; the
  penalty as a roll's modifier, Build 2).
- `dm-kit/panel/`: `do_lines.py`, `do-config.json`, the readers of rules lines (`> Heal:`), tests.
- `dm-kit/CLAUDE.md` (no net bytes), new guide parts and `dm-kit/guide/parts.json`, `dm-kit/panel/pages.py`
  (their events), `dm-kit/table-rules.md`, `dm-kit/players-guide.md` (the rest button, the morning
  line about an injury, a healer's fee is yours to pay).
- `dm-kit/sandbox/check.json`, `tests.md`; `tools/test/` (new `sick-engine.test.mjs`, more in
  `offers.test.mjs`); `dm-kit/build-test/disease-and-healing/`.
- It shares `dm-helper.js`, `fight.js`, `panel.js` and the guide with other builds, and `runDays`
  and `pass` with food and water (#80): one at a time.

## How to check it worked

In the cloud, before the push: `node --test tools/test/*.test.mjs` with tests for the day part
(incubation to active, duration to the last day, an injury's days, hours from the clock, an away
PC, the stop at a due dawn, a recurring NPC counted once and caught up after a missed run), the rest
word (one dawn offers, several roll, easy days, a rough night, the refusal with someone wounded and
none with nobody wounded, `easy` for one name, an unrolled offer rolled at the next sleep, once a
day, full Wounds, going without, a Wound held back), the Heal outcome (the sum, below 0, Astounding
Failure, one after an encounter, staunch, dressed, tend, injury, surgery without the Talent), the
fight-end list (a Critical Wound, Infected, Disease), which penalty counts for which test and never
twice, a permanent injury never counted down, the fee for each kind of healer, the disease line; the
panel unit tests (the list of cards with an actor); `node --check`; JSON parses.

The PC step, in the sandbox on the PCs' copies and a sandbox hireling, after a world backup, with
forced dice:

### Build 1, PC step

1. **Probe**: `decrement()` on a disease and an injury by code; what `finishDuration()` opens and
   where; the Rest test's flag and what its "Apply Healing" writes; the units a disease's spans
   use in the owned compendia; the names in `symptoms.json` against the compendia; how the Wounded
   symptom shows on a sheet; whether a card's actor is the NPC's own (a linked token).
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
7. `pass {hours: 8}` over a dawn with a copy wounded: refused, time has not moved, the answer names
   the three words. With every copy at full Wounds it passes. `pass {hours: 10, rest: "rough"}`:
   time moves and nobody heals. `pass {days: 2, rest: "sleep", easy: "<copy>"}`: that copy alone
   gets the Toughness Bonus days.
8. `> Test for <copy>: Heal, Challenging, on <copy 2>` with a forced +3 SL: copy 2 heals
   Intelligence Bonus plus 3; a second Heal on copy 2 is refused; a forced fail below 0 costs
   Wounds; `staunch` takes Bleeding off and heals nothing.
9. `> Heal: <copy>, 4`: four Wounds back, capped at the maximum.
10. A hand on the calendar gives the same lines in the digest, and says nobody healed.
11. A rest offer left unrolled: at the next `pass` with a rest word it is rolled by code in the open
    before that night's own.
12. A copy with a Wounded symptom heals to one short of full, and the line says why. A `tend` Heal
    passed: no Endurance Test for the sore at the next dawn; with the copy named in `easy`, one
    more day comes off the illness.
13. A sandbox NPC card with an actor of its own, wounded and with a disease in incubation: `pass`
    two days with `rest: "sleep"`. Its Wounds and days move, its rolls and lines reach the Claude
    login alone, and a player login sees nothing. With the bridge stopped the dawn lines say the
    NPC was not counted; started again, the next `pass` catches it up once.
14. The "Sandbox check" macro is green. Nothing reached the campaign PCs or the campaign's cards.

### Build 2, PC step

1. **Probe**: the fight's flag for minor infections against our record; the Infected and Disease
   traits on a sheet; a poison's resist window for an NPC target. For Critical Wounds: put each kind
   on a copy (a torn muscle, a broken bone, an amputation, one with a Condition, one marked Surgery)
   and roll a test it should bear on and one it should not, with and without the roll's window: note
   for each whether the item's effect changed the roll by itself, offered a choice, or did nothing;
   what the injury item does when its days run out; which amputation injuries the compendia hold.
   The findings fill `injuries.json`. The system's pay card for a sum that is not a wage.
2. A sandbox fight where a copy takes a Critical Wound: no Infections whisper; the copy owes a
   Very Easy Endurance Test; a forced fail adds Minor Infection with its incubation running.
3. The same, with a `dressed` Heal passed before the roll: the owed test is gone.
4. A creature with Infected wounds a copy: an Easy test owed; a forced fail adds Festering Wound.
5. `> Do: disease <copy>, <a Core disease>, test endurance, challenging`: owed; a forced fail adds
   it; `days -2` and `cured` work; a wrong name is refused with near names.
6. A poisoned blade on a sandbox NPC: its resist is rolled in the open, no window left.
7. A copy with a minor torn muscle: its player's login gets the morning line; the table state has
   the "Carrying" line; a test with that arm is rolled at -10 and says "counted"; a test the injury
   does not bear on is not changed; a penalty the item applies by itself is in the roll once.
8. A copy on the last day of a broken bone: the Endurance Test is owed; a forced fail leaves the
   permanent loss on the sheet; `pass` thirty days and it is still there. With an `injury` Heal
   passed inside the week, no test is owed. A sandbox hireling's is rolled.
9. A copy with a severed hand: it heals to one short of full; `surgery` by a copy without the Talent
   is refused; by one with it, a pass lets the last Wound heal and the infection test is owed.
10. `healer {kind: "doktor", patient: "<copy>", for: "heal"}`: the answer has 5 shillings and the
    page, the copy's player has the pay card, nothing is rolled. Paid: the Heal roll is in the open
    and the copy heals Intelligence Bonus plus SL. A copy too poor to pay keeps its coin and is not
    healed. `kind: "barber"` asks 3 shillings. `kind: "temple"` posts no card and heals; with
    `donation` the card is for that sum.
11. The "Sandbox check" macro is green. Nothing reached the campaign.

Watch list (a real table): a player's rest button on their own PC; a real illness run from catching
to its end across sessions; a real Critical Wound carried over several sessions (the morning line,
the penalty counted once); a player paying a healer from their own login.

## Readings told to Dustin, not asked

- The rest roll is an offer, as the book says "may": no player is made to roll it. (Changed
  2026-12-04: one left unrolled is rolled by code at the next sleep, not lost.)
- (Replaced 2026-12-04; was "Time passed without the rest word heals nobody".) A `pass` over a dawn
  with someone wounded is refused until it has a rest word, and only `rough` heals nobody.
- A failed rest roll still heals if SL plus Toughness Bonus is above 0, and never takes Wounds.
- A day runs dawn to dawn, as in food and water.
- A character whose player is away is not counted down while they are away.
- A daily symptom's consequence, a death included, is applied by the DM, not by code.

From the healing answers (2026-12-04; told to him in the thread "Add healing answers to the disease
plan"), besides the two changed lines above:

- A recurring NPC is one with an NPC card and a sheet of their own. Their healing rolls are seen by
  the DM alone. Away from the party they heal as someone who sleeps each night.
- The book prints no fee for a barber-surgeon. 3 shillings is the book's own hireling rule (coin
  equal to Status for a quick job) applied to the Physician rank, Silver 3.
- The book prints no fee for a temple. Shallya's is free with a donation expected, as the book says
  of her cult. No other temple has a healing price in the owned books, so the DM offers none.
- A doktor's visit is 5 shillings unless the story makes this one dear (6) or cheap (4).
- Permanent means the eleven lost parts of Core p. 180 and a badly set bone. They are told once,
  then kept on the sheet and in `due`, not repeated every morning.
- Where a penalty bears only on a limb or a sense and code cannot tell from the test, the DM adds
  it, with the "Carrying" line in front of it.
