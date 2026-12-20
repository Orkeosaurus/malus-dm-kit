---
name: surprise-guide-build
description: #124 DM guide on Surprise / a Surprised PC's Turn: what was built, PC passes, choices made, what's owed
---

Thread "Fix the guide on a Surprised PC's turn" (Dustin 12-20 02:45Z "start 119 122 124 125"). Issue #124, found by
the #79 test ([[future-fight-rules-test]]): on a Surprised PC's Turn the DM offered "bargain, run or fight", no Resolve.
Dustin's "yes" 12-20 04:03Z: merge + PC step in its turn (after #122's).

**LIVE on main 12-20:** 3aa2848 (code), 05b97d1 (do-lines test), 7ba49b4 + d1e9d4c (judge wording), 4b7d628 + 49eb6de
(guide part fixes from the PC passes).
- New part `dm-kit/guide/fights/surprise.md` (2.9 KB): work Surprise out before `> Combat: start`, ONE Opposed line
  for all PCs naming ONE token, the lowest Stealth (Agility with no skill), never a group or bare number; the stake
  named as "Surprised" (no Move, no Action, no defence) with the rolls; losers get `> Do: condition <token>,
  Surprised`; each Surprised PC's player told the rules + 1 Resolve removes it (p. 157); a Surprised foe's Turn; a
  Surprised PC's Turn (no Move or Action offered, wait for the player's word); it ends by code (#123's lines).
- Brought by a new pages.py event `surprise`: do.js answers a Surprised condition line with `ok: <name> is Surprised
  (Core p. 169)` (the DM's own Do lines never reach the digest); npc-rules.js turn-sheet note; watch.py's "is now ...
  Surprised" line; ambush words. fight_start parts were full (8,186 of 8,192), hence a part. Guide 119,756.
- The options note's Resolve button spends the point AND takes the Condition off by code: the DM writes
  `resolve -1` + `condition ..., off` only for a spend in words.

**PC step 12-20 ~05:45-06:40Z, four passes:** sync green, deploy clean, bridge restarted (pid 14284); do-lines
`test-do.mjs --only 2 --no-new` ALL PASS (Surprised fact); DM turns c, d PASS (code + Haiku). Turn a varied run to run
(Bandit 2's Stealth / 31 / "the hidden watchers'"; stake "caught flat-footed"): guide fixed twice; pass 4 code check
PASS, Haiku FAIL only on "You both come up on the fallen tree" (the test's own scene gives it; judge fixed d1e9d4c, not
rerun). The DM test was launched 4 times; a 5th needs a card. **Card posted ~06:40Z: "Pass it" (recc) / run turn a once
more (after #125) / stop and show.** PC handed to #125's thread ~06:40Z.

**Two readings chosen without a card (told to Dustin; his to overrule):** the DM names the stake before the spotting
roll; on a Surprised PC's Turn the DM waits for the player's word, code's #110 guard unchanged.

**DONE, PASSED: his card "Pass it" 12-20 06:22Z. #124 CLOSED with a results comment.** Owed: his look at a real
ambush at a sandbox night (none filed).

Related: [[build-queue]], [[rule-zero-slips-design]]
