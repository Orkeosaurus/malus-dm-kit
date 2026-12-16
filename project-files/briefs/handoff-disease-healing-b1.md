# Handoff: disease and healing (#94) Build 1

Where it stands (2026-12-16): Build 1 is coded on branch `claude/project-thread-c4nsmu`, rebased on main, and passes
the cloud checks. It has NOT had its PC step and is not on main. Brief: `project-files/briefs/disease-and-healing.md`.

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
  campaign half; written in the cloud, never run).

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

Build 2 (infection, poison, catching a disease, Critical Wounds while they heal, healers for hire) is not started.
