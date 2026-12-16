---
name: disease-healing-build
description: Disease and healing #94 build state: Build 1 PASSED 12-15 ET, Build 2 coded on its branch; PC findings on injuries
metadata:
  type: project
---

Thread "Build disease and healing Build 1" (Fable medium). Brief `project-files/briefs/disease-and-healing.md`, design [[disease-healing-design]].

**Build 1 LIVE, PC step PASSED 2026-12-15 ET (12-16 02:15Z)** on Dustin's "Yes, test Build 1 now": main 17f3e74 (the build) + test fixes 75f3605, 060d2e3, 4109cc3, d599bb7. All 60 checks of `dm-kit/build-test/disease-and-healing/test-sick.mjs` (it takes `--only <n>`), sandbox check 188/188, campaign untouched. What it is: `sick-engine.js` + `sick.js` (`MalusSick`), `symptoms.json`; DM Helper `pass` needs a rest word (`easy`, `sleep`, `rough`) over a dawn with someone wounded; days come off illnesses and injuries; the Lingering test and the rest roll are owed tests; `> Heal:`; Heal endings `staunch`, `dressed`, `tend`; `roll {on}` for an NPC healer; recurring NPCs (bridge `/recurring`). Guide part `guide/helper/healing.md`.

**Readings told to Dustin, not asked:** the Lingering test is the player's roll and code applies the book's result; a symptom's failed daily test is told to the DM; a finished disease leaves the sheet. A Wounded sore's daily test at +20 (his "ok" 12-14).

**Build 2: coded on branch `claude/project-thread-c4nsmu` (5d26f4d), NOT on main, no PC step yet.** Handoff: `project-files/briefs/handoff-disease-healing-b2.md`. Infection at a fight's end, `> Do: disease`, injuries (bone end test, set bone, torn muscle, amputation until surgery), Heal endings `injury`/`surgery`, DM Helper `healer` (pay card first, healers.json), Carrying line. Its PC test `test-sick-b2.mjs`; probe `probe-b2.mjs` PASSED 12-16. Not built: the word "counted" in a roll's turn (its PC test first reads what a roll records), a PC's poison resist as an owed test.

**PC findings (WFRP4e 10.1.2, don't probe twice):**
- An injury or Critical Wound put on a sheet with no `system.location.key` opens a "Left or Right?" dialog (`LocationalItemModel._preCreate`) and hangs the hidden login. Give `location.key` (`l`+value, e.g. `lArm`) and `value`, or make it from data.
- Most Critical Wound items run an `immediate` script as they land; `Minor Arm Cut` and `Ragged Wound` do not.
- A Critical Wound's `_onCreate` takes its Wounds off and writes `minorInfections` on the combat (flag `wfrp4e`). The fight's-end whispers are aliased "End Combat - Infections" and "End Combat - Diseases".
- 27 injury items (Core): Broken/Torn x Arm, Leg, Body, Head x Minor/Major; Amputated Arm, Hand, Finger, Leg, Foot, Toe, Ear, Eye, Nose, Teeth, Tongue. Almost every penalty is a script in the roll's window; Broken Body and Amputated Nose's Fellowship are changes on the sheet. Rows in `dm-kit/foundry/injuries.json`.
- Foundry counts a whispered roll as `visible` in every client; our `hiddenRoll` flag is what keeps the card undrawn. A test checks the DOM, not `visible`.
- Sandbox check: a line that expects "Refused" needs its own `bad` pattern.

Related: [[build-queue]], [[tests-by-code-build]], [[shopping-build]], [[pc-step]]
