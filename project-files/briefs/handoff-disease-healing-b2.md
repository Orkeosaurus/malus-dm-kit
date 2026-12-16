# Handoff: disease and healing (#94) Build 2

Where it stands (2026-12-16): Build 2 is coded on branch `claude/project-thread-c4nsmu` on top of Build 1, and passes
the cloud checks. It is NOT on main and has had no PC step. Build 1 went to main at 17f3e74 on Dustin's yes (12-15
7:53 PM ET) and its PC step is under way. Brief: `project-files/briefs/disease-and-healing.md`.

What is coded:
- **Infection at a fight's end** (`sick.js` `fightEnd`, on `deleteCombat` in the table's window): the fight's record
  is a flag on the combat (`malusSickFight`: tokens that took a Critical Wound, hits by a creature with Infected or
  Disease). A PC's test is owed (asker `sick-infection`), a hireling's and a recurring NPC's rolled; a fail adds the
  illness from the compendia. The system's own End Combat whispers are dropped. Clean dressings (`dressed`) drop the
  owed test of a Critical Wound.
- **`> Do: disease <who>, <name>[, test <skill>, <difficulty> | days +N | days -N | cured]`** (`do_lines.py`, `do.js`,
  `sick.js` `diseaseLine`).
- **Injuries while they heal**: a broken bone's end test and its permanent loss (the item is renamed
  "<name>, badly healed" and flagged), a bone set inside the week, a minor torn muscle's days off once, an
  amputation's Wound held until surgery, the Endurance Test after surgery; Heal endings `injury <name>` and
  `surgery <name>`; the morning line to the player; the "Carrying" line in the DM Helper's `status`.
- **A healer for hire**: DM Helper `healer` (`dm-kit/foundry/healers.json`, fee on the shop's pay card, the Heal
  rolled by code when `upkeep.js` sees the bill paid: `MalusSick.billPaid`).
- Guide parts `rules/after-a-fight.md`, `rules/sickness.md`, `rules/injuries.md`, `rules/healers.md`; three events in
  `pages.py`; the guide's one row edit; `table-rules.md`, `players-guide.md`; the sandbox card and checks.
- The PC step's scripts: `dm-kit/build-test/disease-and-healing/probe-b2.mjs` (reads only) and `test-sick-b2.mjs`
  (the brief's checks 2 to 5 and 7 to 11). Written in the cloud, never run.

NOT built, and why:
- **A Critical Wound's penalty put in a roll by code** (the brief's "Applying", the word "counted"). It needs the
  probe's findings first: which injury items change a roll by themselves. `injuries.json` holds generic rows by kind
  with `effect: "not probed"`. Until then the Carrying line tells the DM to count it.
- **A PC's poison resist as an owed test.** An NPC's resist window is rolled by tests by code #90 Build 2. Check 6 of
  the PC step is an INFO line.

Read from notes, to be confirmed by the probe before the test is trusted:
- The alias of the system's End Combat whispers (`End Combat - Infections`, `- Diseases`).
- The names of injury items in the compendia (the kind is read from the name: broken, torn, amputated or severed).
- Whether a `critical` item is created on the actor when a Critical Wound lands (the fight's record hangs on it).
- The pay card's type for a bill (`pay`).

Readings made in the build (the brief left them open; told to Dustin in the thread, he may overrule):
- A doktor's visit 5 shillings, a barber-surgeon 3, Shallya's temple free with a donation asked (the brief). A healer
  with no sheet rolls on the worked numbers in `healers.json` (Core p. 309's hireling rule; Up in Arms' Doktor).
- A permanent loss stays as the renamed injury item; which book loss applies is the DM's to say once.
- A day is 86,400 seconds when an injury's age is counted for "within a week".

Next: after Build 1's PC step passes, ask Dustin's yes, rebase on main, push, run `probe-b2.mjs`, fill
`injuries.json` and build the penalty step from what it finds, then `test-sick-b2.mjs` and the sandbox check.
