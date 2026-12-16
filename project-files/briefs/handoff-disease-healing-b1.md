# Handoff: disease and healing (#94) Build 1

Where it stands (2026-12-16): DONE. Build 1 is on main (17f3e74) and its PC step PASSED on 2026-12-15 ET: all 60
checks of `test-sick.mjs`, the sandbox check 188 of 188, the campaign untouched. This note is kept for what the
build chose. Build 2's note is `handoff-disease-healing-b2.md` (on its branch until its PC step).

What is there:
- `dm-kit/voice/foundry-module/malus-narrator/sick-engine.js` (pure rules) and `sick.js` (its hands in Foundry;
  `globalThis.MalusSick`), `dm-kit/foundry/symptoms.json` (in `tools/deploy-map.json`).
- `dm-helper.js`: `pass` (the rest word, the refusal, the stop at a dawn with a PC's test due), `tick` (a hand move),
  the due line, `roll {on}` for an NPC healer. `panel.js`: a Heal line's endings and the roll hook's hand-off.
  `fight.js`: `> Heal:`. The bridge: `GET /recurring` (`npc_cards.py`).
- The guide part `dm-kit/guide/helper/healing.md` (comes with `pass`), one row edit in the guide's look-ups table,
  `table-rules.md`, `players-guide.md`, the sandbox's card, tests and check entries.
- Tests: `tools/test/sick-engine.test.mjs`, `tools/test/sick-foundry.test.mjs` (a mocked Foundry and test engine),
  `dm-kit/panel/test_npc_cards.py`.
- The PC step's script: `dm-kit/build-test/disease-and-healing/test-sick.mjs` (the brief's checks 1 to 13 and 14's
  campaign half; passed on the PC 2026-12-15 ET).

Choices made in the build (the brief left them open; told to Dustin in the thread):
- The Lingering test goes through the test engine and code applies the book's result, in place of the system's own
  `finishDuration()`, which opens its window in whichever window pressed the counter (here the hidden Claude login).
- The rest offer is an owed "Rest" Endurance test (Average +20) whose result code applies, in place of the sheet's
  Rest button, whose card carries a second "Apply Healing".
- A daily symptom's failure is told to the DM, who applies it (the brief). A Wounded sore's daily test is at +20
  (Dustin's "ok", 2026-12-14).
- A disease that ends is deleted from the sheet, as the system itself does at the end of its duration.

What the PC step's probe must confirm (the system calls were read from research notes, not run): `decrement()` on a
disease and an injury, the field names (`system.incubation`, `system.duration`, `system.symptoms.value`), the units
the compendia use, and that a change written in `preUpdateActor` is kept.

