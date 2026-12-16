---
name: disease-healing-build
description: Disease and healing #94 build state: Build 1 PASSED 12-15 ET, Build 2 coded on its branch; PC findings on injuries
metadata:
  type: project
---

Thread "Build disease and healing Build 1" (Fable medium). Brief `project-files/briefs/disease-and-healing.md`, design [[disease-healing-design]].

**Build 1 LIVE, PC step PASSED 2026-12-15 ET (12-16 02:15Z)** on Dustin's "Yes, test Build 1 now": main 17f3e74 (the build) + test fixes 75f3605, 060d2e3, 4109cc3, d599bb7. All 60 checks of `dm-kit/build-test/disease-and-healing/test-sick.mjs` (it takes `--only <n>`), sandbox check 188/188, campaign untouched. What it is: `sick-engine.js` + `sick.js` (`MalusSick`), `symptoms.json`; DM Helper `pass` needs a rest word (`easy`, `sleep`, `rough`) over a dawn with someone wounded; days come off illnesses and injuries; the Lingering test and the rest roll are owed tests; `> Heal:`; Heal endings `staunch`, `dressed`, `tend`; `roll {on}` for an NPC healer; recurring NPCs (bridge `/recurring`). Guide part `guide/helper/healing.md`.

**Readings told to Dustin, not asked:** the Lingering test is the player's roll and code applies the book's result; a symptom's failed daily test is told to the DM; a finished disease leaves the sheet. A Wounded sore's daily test at +20 (his "ok" 12-14).

**Build 2 LIVE, PC step PASSED 2026-12-15 ET (12-16 02:55Z)** on Dustin's "Yes, test Build 2 now": main c10d03f to 1e6b7c1. All 44 checks of `test-sick-b2.mjs` (`--only <n>`), sandbox check 191/191, campaign untouched. Handoff: `project-files/briefs/handoff-disease-healing-b2.md`. Infection at a fight's end, `> Do: disease`, injuries (bone end test, set bone, torn muscle, amputation until surgery), Heal endings `injury`/`surgery`, DM Helper `healer` (pay card first, healers.json), Carrying line, "(counted: ...)" in a roll's turn. **Poison piece LIVE, PC step PASSED 12-16 04:40Z** (Dustin "build", then "Yes, test the poison piece now"; main 7c12d8a to a9acbf1; `test-sick-b2.mjs --only 12`, `--only 7`, sandbox check 191/191, campaign untouched): a rule's test window for a PC that opens in a GM's window which does not play them is closed unrolled and owed in their player's window (tests.js `onRuleWindow`, asker `rule`, build b2r5); one DM line when rolled; code never applies the poison. An NPC's rule window also counts an effect on anyone on the map and a long-dash title. #94 CLOSED. Poison facts (10.1.2): scripts live in `game.wfrp4e.config.effectScripts` (an effect holds `[Script.<id>]`); Heartkill, Black Lotus and Venom put Poisoned on with no test; others ask "Endurance Test - <effect>" in the GM's window; two scripts test `!test.succeeded` and so apply on a closed window (the DM line says check the sheet). The same owed test for the same reason is owed once: a test script drops leftovers first. **Still owed:** his look at a sandbox night. Sandbox pay cards from check 10 stay in the world chat.
- A roll by code (no window) does NOT count an injury penalty the roll's window offers; a player's own window lists it ("Using Torn Muscle (Left Arm)", ticked by itself). Code never adds it to a PC's roll.
- A line made in the table's window while quiet reaches other GM windows' `MalusSick.log.lines` by socket; `MalusTests.ask("force", [n])` forces a die in the table's window.

**PC findings (WFRP4e 10.1.2, don't probe twice):**
- An injury or Critical Wound put on a sheet with no `system.location.key` opens a "Left or Right?" dialog (`LocationalItemModel._preCreate`) and hangs the hidden login. Give `location.key` (`l`+value, e.g. `lArm`) and `value`, or make it from data.
- Most Critical Wound items run an `immediate` script as they land; `Minor Arm Cut` and `Ragged Wound` do not.
- A Critical Wound's `_onCreate` takes its Wounds off and writes `minorInfections` on the combat (flag `wfrp4e`). The fight's-end whispers are aliased "End Combat - Infections" and "End Combat - Diseases".
- 27 injury items (Core): Broken/Torn x Arm, Leg, Body, Head x Minor/Major; Amputated Arm, Hand, Finger, Leg, Foot, Toe, Ear, Eye, Nose, Teeth, Tongue. Almost every penalty is a script in the roll's window; Broken Body and Amputated Nose's Fellowship are changes on the sheet. Rows in `dm-kit/foundry/injuries.json`.
- Foundry counts a whispered roll as `visible` in every client; our `hiddenRoll` flag is what keeps the card undrawn. A test checks the DOM, not `visible`.
- Sandbox check: a line that expects "Refused" needs its own `bad` pattern.

Related: [[build-queue]], [[tests-by-code-build]], [[shopping-build]], [[pc-step]]
