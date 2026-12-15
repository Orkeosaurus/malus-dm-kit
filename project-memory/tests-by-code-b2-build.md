---
name: tests-by-code-b2-build
description: Tests by code #90 Build 2 as built 12-15: branch, what it does, choices told to Dustin, what waits
metadata:
  type: project
---

Thread "Build tests by code Build 2" (Opus 5.5), 2026-12-15. Brief `project-files/briefs/tests-by-code.md` has an
"As built: Build 2" section. Spec #90.

**State:** LIVE, PASSED its PC step 12-15 (run 4 at 80c81fe, ~22:12Z; main a138592 to 80c81fe; Dustin's yes 12-15
"Yes to all four"). Spec #90 closed (both builds passed). Owed: his look at a sandbox night (card lines opposed-test,
extended-test, unseen-roll).

**Found in the PC step (four runs):** WFRP4e 10.1.2's SkillTest (class TestWFRP) keeps its setup context as
`test.options` (= `preData.options`), NOT `test.context`: read `test.options.extended` for an Extended roll's item.
`setupExtendedTest` sets `context.fields` anew (difficulty from the item): modifier/SL bonus ride in `malusFields`,
put back by panel.js patchSetup. The 3 s post-roll engine mark now holds only that same roll (it swallowed the PC's
next test). `game.wfrp4e.opposedHandler` needs a target or a message: our own comparison stands. Reading a chat
message's `system.test` rebuilds the test and throws on an old card whose actor is gone. The player's window shows
gold buttons on the DM's chat message (`.mdm-chat-preset`), not in the panel box.

**What it is:** test line endings `against <NPC>'s <test>`, `against 45`, `<Difficulty> for them`, `hidden`,
`extended N, <name>`; code rolls the NPC's side once a line in the table window and sends one roll turn with the outcome
(Core p. 153, Size p. 341); PC vs PC = the other PC's side is an OWED test (gold button after the first side rolls);
Extended Tests on the system's item, put on the sheet by the table window as the reply comes in; `> Do: extended drop`;
DM Helper `notice` (unseen roll, `cost: false` required, allow-list `dm-kit/foundry/unseen-rolls.json`); NPC rule
windows (title names an effect) submitted in the open. Guide parts `guide/helper/opposed.md`, `notice.md`.

**Readings told to Dustin (not asked):** PC vs PC runs one side after the other; several PCs on one line meet one NPC
roll; a Fortune reroll meets the same NPC roll.

**Shopping #95 haggle** can use a line `against <seller>'s Haggle`, or `opposedOutcome`/`opposedText` in tests-engine.js.

**PC step:** world backup, restart-bridge, reload-gm, then `node dm-kit/build-test/tests-by-code/test-tests-b2.mjs`
and `node dm-kit/build-test/sandbox/test-check.mjs`. It settles: does `setupExtendedTest` pass our context (forced die,
`malusOwed`), the Extended Test item's field names, the system's Opposed Test outside a fight.

Related: [[tests-by-code-build]], [[build-queue]], [[automation-items-design]], [[pc-step]]
