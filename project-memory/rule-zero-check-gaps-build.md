---
name: rule-zero-check-gaps-build
description: #110 follow-up (practice-check gaps from night 2026-12-15_2354): what was left, built, where, PC test
---

Thread "Close the Rule Zero practice-check gaps" (Opus 5.5, 2026-12-20), on Dustin's "add everything" (item (c) of
the 12-20 queue). #110's own fix and its three check gaps (part E) were ALREADY live (main 9ce3af4 to bfa4794, closed
12-16); the coordinator's "three practice-check gaps" line was stale. What was left came from #110's check 7 night
`2026-12-15_2354`: a stand-in's "Melee (Basic) attack on Goblin 1 with Hand Weapon" was rolled as a SKILL
(practice.js act() setupSkill), so code never fought it and the DM picked the Oops! by hand (the judge was right);
own-roll false breaks on that own-turn attack and on a sheet parry code took as the defence.

**CODED, NOT on main:** branch claude/project-thread-thoex6 (ae8003f, review fixes 740f162; merges clean with main
8c7eac4). Brief project-files/briefs/rule-zero-check-gaps.md. Practice BUILD "practice 2026-12-20 sheet attacks".
- practice.js: an unasked attack roll on its PC's own turn (no open handler on it) is `setupWeapon` at the named foe
  (foe not in sight: targets released); stale oppose flag cleared (fight.js clearStaleOppose); result "rolled an
  attack with <weapon> at <foe> from the sheet". Pure part practice-engine.js `sheetAttack` (kind from words, shields last).
- practice_checks.py: own-roll skips rolls code fought (`code_fought`: "attacked"/"shot"/"defended with", nearest roll
  owns the line) and own-turn attacks unless code handed them back ("Code resolved nothing"); new note check
  `sheet-attack` (own-turn attack no fight line came for).
- No guide, fight.js, panel.js or bridge change.

**PC test (in turn, with his yes; after #120/#121 and skycraft slips #118):** merge to main, then
`node dm-kit/build-test/rule-zero-gaps/test-rule-zero-gaps.mjs` (`--records` = check 1 only, no Foundry).

Out of scope, still owed: item 110 (`pc_hands` 3 right nights in a row; 12-19 tally 1 right, 4 wrong) is a practice-night
count; a guide change for the DM's pc_hands wording would be a design question for Dustin.

Related: [[rule-zero-slips-build]], [[build-queue]]
