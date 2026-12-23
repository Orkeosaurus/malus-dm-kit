---
name: rule-zero-check-gaps-build
description: #110 follow-up (practice-check gaps), all LIVE, PC steps PASSED 12-23; what a stand-in's sheet attack does
---

Thread "Close the Rule Zero practice-check gaps" (2026-12-20 to 12-23), on Dustin's "add everything" (item (c) of
the 12-20 queue). #110's own fix and its three check gaps (part E) were ALREADY live (closed 12-16). What was left came
from #110's check 7 night `2026-12-15_2354`: a stand-in's "Melee (Basic) attack on Goblin 1 with Hand Weapon" was
rolled as a SKILL, so code never fought it and the DM picked the Oops! by hand; own-roll false breaks on that own-turn
attack and on a sheet parry code took as the defence. Brief project-files/briefs/rule-zero-check-gaps.md.

**LIVE, both PC steps PASSED 2026-12-23 on their first runs (his card "Yes, in its turn", don't re-ask):** main acd4dff
(checks 1 to 3) and 3c729b2 (bare hands, check 4) of `node dm-kit/build-test/rule-zero-gaps/test-rule-zero-gaps.mjs`
(`--records` = check 1 only, no Foundry). PC free from ~06:35Z, the magic 2a thread told. Nothing owed here.
- practice.js: an unasked attack roll on its PC's own turn (nothing waiting for its defence) is `setupWeapon` at the
  named foe; pure part practice-engine.js `sheetAttack`.
- Bare hands (found by reading check 1's rows: Lambert has no weapon, his "Melee (Brawling)" attacks were still skill
  rolls no code fights): the system's Unarmed item (`game.wfrp4e.config.systemItems.unarmed`, Core pp. 163, 294), made
  for that roll, never on the sheet. A grapple, a shot with nothing to shoot and a named weapon not in hand stay the
  skill. BUILD "practice 2026-12-23 bare hands".
- practice_checks.py: own-roll skips rolls code fought (`code_fought`, nearest roll owns the line) and own-turn
  attacks unless code handed them back; note check `sheet-attack`. The bridge imports it: a change needs
  restart-bridge.mjs in the PC step.
- No guide, fight.js, panel.js or bridge change.

Out of scope, still owed: item 110 (`pc_hands` 3 right nights in a row; 12-19 tally 1 right, 4 wrong) is a practice-night
count; a guide change for the DM's pc_hands wording would be a design question for Dustin.

Related: [[rule-zero-slips-build]], [[build-queue]]
