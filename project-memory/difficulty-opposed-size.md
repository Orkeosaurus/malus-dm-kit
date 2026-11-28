---
name: difficulty-opposed-size
description: Test difficulty (Core p. 153), the Combat Difficulty table (p. 161), Opposed Tests (p. 153) and Size (pp. 162, 341) checked in the DM's rules 2026-11-28; what was found, what changed, the build test and its status
metadata:
  type: project
  modified: 2026-11-28T10:12:12.009Z
---

Dustin 2026-11-28 (project chat, ~5 AM ET): pasted the Core Difficulty Table, "yes" to checking the DM picks
difficulty by it; then "i know difficulty is also effected by the size of the target"; then a list incl. "are we
using the combat difficulty table", "is the dm/gatekeeper correctly assigning difficulty for tests", "is it correctly
doing opposed tests", "how is the outcomes table handled and criticals and fumbles". Thread "Check the DM picks test
difficulty right".

**Found (read in the book, the WFRP4e 10.1.2 code on the PC, the kit):**
- Gold buttons use the system's own difficulty keys (labels match p. 153). World setting `testDefaultDifficulty`
  is off, so a sheet roll defaults to Challenging everywhere (code `_defaultDifficulty`).
- The gatekeeper never sets a difficulty (it only routes lines); the roll desk only tells results.
- The book has no default outside a fight: the GM judges by the task (p. 153 example: normal tracking Average +20);
  Challenging is the default in a fight (p. 158) and for an unmarked Opposed Test (p. 153).
- The rules digest's Combat Difficulty rows were wrong (soft cover -20, medium -30, 13+ group +40, 7-12 +20);
  the book says -10, -20, +60, +40. foundry-auto-modifiers.md and fight.js had them right.
- Size: the system adds, with the target targeted: melee vs larger +10 (p. 341), the shooting table (p. 162),
  +0 SL when only size made the hit (errata), defending with Melee vs larger -2 SL/step, Damaging/Impact and the
  multiplier, mounts +20/-10. Fight lines target the token, so always applied there. NOT automated: Opposed
  Strength by Size (2+ steps wins outright; 1 step needs a Critical), Fear from size without a trait.
- System opposed tie: equal SL goes to the higher TARGET number, a full tie to the defender (book: higher skill,
  then stalemate/reroll).
- Doubles: the system flags criticals/fumbles only on attacks (`criticalsFumblesOnAllTests` off), but the DM's
  guide counts doubles on every test ("a critical success always pays something extra", video findings).
  Decision card to Dustin 2026-11-28: book's optional rule ON + setting on (recc) or doubles only in fights.

**Changed (main c11226f):** dm-kit/CLAUDE.md "You set the difficulty" (judge by the task, p. 153 example, p. 158
default, adventure's own difficulty as written, p. 161 table); new "Opposed Tests (Core p. 153" bullet; roll brief:
no brief for an Opposed Test. Digest: Combat Difficulty table fixed, size +0 SL, Size +10/Opposed Strength/Swarm.
Foundry digest: Size from the code, opposed tie. Sandbox card "size" line.

**Build test:** `node dm-kit/build-test/difficulty/test-difficulty.mjs` (`--no-turn` cloud; six DM turns a-f:
easy task Average or easier, hard task Difficult..-30, opposed both failed, opposed tie, Opposed Strength vs Ogre,
shooting a targeted troll with no size/range mod). Six DM turns: don't rerun needlessly.

**Status:** pushed c11226f; PC step running 2026-11-28.

Related: [[assistance-rule]], [[failed-tests-no-prone]], [[weapon-ranges-design]], [[engaged-status-design]], [[pc-step]]
