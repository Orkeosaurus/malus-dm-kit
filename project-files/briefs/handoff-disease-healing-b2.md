# Handoff: disease and healing (#94) Build 2

Where it stands (2026-12-16): DONE but for one piece. Build 2 is on main (c10d03f to 1e6b7c1) and its PC step PASSED
on 2026-12-15 ET (12-16 02:55Z): all 44 checks of `test-sick-b2.mjs` (it takes `--only <n>`), the sandbox check 191 of
191, the campaign untouched. Still open: a PC's poison resist as an owed test (below). Brief:
`project-files/briefs/disease-and-healing.md`.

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
- **A PC's poison resist as an owed test.** An NPC's resist window is rolled by tests by code #90 Build 2. A PC's
  opens in their player's window as the system has it, but is not yet kept as an owed test. Check 6 of the PC step
  is an INFO line.

What the PC step found and the build did with it (2026-12-16):
- A roll made by code (no window) does not count an injury's penalty that the roll's window offers: target 42 with a
  torn arm. In the player's own window the system lists it ("Using Torn Muscle (Left Arm)", ticked by itself) and
  the target is 32. So code never adds such a penalty to a PC's roll; the Carrying line says where each is counted,
  and the roll's turn carries "(counted: ...)" read from the roll's own list (`sick.js` `counted`, `panel.js`
  `describe`). Choosing a penalty by code where a test names the limb was not built: the system's window does it.
- `injuries.json` holds the 27 injury items by name with what each item's own effect does.

Read from notes, all confirmed by the probe and the test:
- The alias of the system's End Combat whispers (`End Combat - Infections`, `- Diseases`).
- The names of injury items in the compendia (the kind is read from the name: broken, torn, amputated or severed).
- Whether a `critical` item is created on the actor when a Critical Wound lands (the fight's record hangs on it).
- The pay card's type for a bill (`pay`).

Readings made in the build (the brief left them open; told to Dustin in the thread, he may overrule):
- A doktor's visit 5 shillings, a barber-surgeon 3, Shallya's temple free with a donation asked (the brief). A healer
  with no sheet rolls on the worked numbers in `healers.json` (Core p. 309's hireling rule; Up in Arms' Doktor).
- A permanent loss stays as the renamed injury item; which book loss applies is the DM's to say once.
- A day is 86,400 seconds when an injury's age is counted for "within a week".

Next: the PC's poison resist, if Dustin wants it built; his look at a sandbox night.

## The poison piece (2026-12-16)

What the PC showed (probe-poison.mjs, read-only): the named poisons either put Poisoned on with no test (Heartkill,
Black Lotus, the Venom trait) or ask an Endurance test from their own script, titled "Endurance Test - <effect>" (some
with a long dash), in the window where the script runs: a GM's. Built in `tests.js` (`onRuleWindow`, build b2r5) and
`tests-engine.js` (`ruleTitle`, `ruleEffect`, `ruleSpec`, the two DM lines): such a window for a PC, in a GM's window
that does not play them, is closed unrolled (round-end.js's closer, so the script gets an empty test) and the test is
owed in their player's window (asker `rule`). When it is rolled the DM gets one line; code does not run the poison's
script again and puts nothing on. An NPC's window now also counts an effect on anyone on the map (the attacker's
weapon). Known limit: two module scripts test `!test.succeeded`, so they put their Poisoned on when the window is
closed; the DM's line says to check the sheet first. Guide: `guide/rules/sickness.md`. PC check: `test-sick-b2.mjs --only 12`.
