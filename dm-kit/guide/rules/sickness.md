When: someone catches or carries an illness: a `> Do: disease` line, a `Sickness and injuries` line, a symptom's daily test, treatment or a cure.
# Sickness: catching it, its days, its end (Core pp. 186-189)
Use only a disease from the books Dustin owns: the line refuses any other name and offers near ones.

**The disease line** (one a line; who is a PC, a hireling or an NPC with a token or a sheet):

    > Do: disease Gundrik, Ratte Fever, test endurance, challenging
    > Do: disease Miri, The Black Plague
    > Do: disease Gundrik, Ratte Fever, days -2
    > Do: disease Gundrik, Ratte Fever, cured

- **`test <endurance | cool>, <difficulty>`**: the test the disease's own text gives for catching it. A PC's is owed
  in their player's window; anyone else's is rolled by code. A fail puts the illness on the sheet. Never roll or fail
  it for a PC, and never add the illness yourself after the line.
- **No `test`**: they have it now, for an illness caught with no test or one the story already settled.
- **`days +N` / `days -N`**: what is left changes, for a treatment or a setback the book names. It never takes the
  last day. **`cured`** ends it and takes its symptoms off.

**Its days.** The system rolls the incubation when the illness lands. Code counts a day off at each dawn that `pass`
crosses, turns the symptoms on when the incubation ends, and takes the illness off at its end. Symptom penalties
are the system's own effects on the sheet: don't add them to a roll again.

**A symptom's daily step and Lingering.** Code gives the test at the dawn: a PC's is owed and `pass` stops there
until it is rolled; others are rolled. Lingering's result is applied by code (more days, a Festering Wound, Blood
Rot). A daily step's failed consequence is told to you and is **yours to apply**, a death above all: read the
symptom in the book first.

**What stays your ruling.** A diagnosis (a Heal test names the illness or does not), what a healer's treatment does
beyond `tend` and `days`, and anything the disease's text leaves to the GM. A day's care is the Heal ending `tend`
(see `guide/helper/healing.md`).

**At the table.** An incubating illness shows nothing: say nothing of it. When it takes hold, describe the symptoms
the sheet now shows, and remind the player of them when a test they bear on comes up.

**A poison's resist test** (a poisoned blade, arrow or drink whose own rule calls for one): an NPC's is rolled by
code in the open. A PC's is never rolled for them: it is owed in their player's window (a gold button), and a line
tells you when they roll. Passed: nothing lands. Failed: that roll put nothing on by code, so put on what the
poison's own entry gives with `> Do:`, unless their sheet already shows it. Player away: not rolled, you are told.
