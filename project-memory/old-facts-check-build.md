---
name: old-facts-check-build
description: #177, the check on what the DM tells of old sessions: Dustin's four answers, state, how it works, what is owed
metadata:
  type: project
---

Thread "Stop old details slipping into the DM" (Opus 5.6, 1-1 to 1-2; Dustin: "start 177"). Brief
`project-files/briefs/old-facts-check.md`. Background: [[memory-test-build]], the lessons in [[rule-zero-check-build]].

**Dustin 1-1 10:24 PM ET: "recc" to all four (don't re-ask):**
1. Code searches the old records first and hands the DM the lines; a small Haiku then checks the answer against them
   before the table sees it; plus two sentences in the guide's old-facts part.
2. On a slip the DM writes the answer again once, shown what was wrong; if it is still there, that sentence is cut.
3. Strict on names, days, sums, and who did, said, saw or knows it; loose wording passes.
4. On in the sandbox and the campaign together once its PC test passes.

**State:** CLOUD-DONE 1-1 about 10:50 PM ET on branch `claude/project-thread-62lq00` (main merged in), NOT on main; all
cloud suites pass, reviewed, the review's eleven faults mended. Switch OFF by default. **His yes to the PC test is IN**
(card 1-1 10:47 PM ET, "Yes, at its turn in the line"): after the adventure packs; about 45 minutes, a guess, silent. The real
Haiku has read nothing yet: how many slips it catches is unknown until the trial.

**PC step** (brief, "How to check it worked"): merge main in, push, deploy, bridge restart;
`node dm-kit/build-test/old-facts-check/trial.mjs --once`, then in full (bar: 8 in 10 slips caught, at most 1 clean answer in 10
sent back, median under 3 s); `test-memory.mjs --layout kept --quiz-only --forget-notes --old-facts`, a reader on all 20
answers; passed: `hand-config.json` "old_facts" on for both modes, by a cloud commit.

**How:** `panel/old_records.py` (search), `panel/old_facts.py` (check), `panel/bridge_old_facts.py`, `hand/old-facts.md`;
switch `hand-config.json` "old_facts": off | search | on; `GET/POST /old-facts`; log `old-facts.log` (holds story).

**With #175** ([[old-session-retells-build]]; it goes first in the line): one clash, the import block in bridge.py: keep both
(tried 1-1, both builds' tests pass together). It has its own record reader (`rule_zero.filed_lines`); folding the two into
one is a tidy-up nobody needs for either test.

**Learned:** a fake DM process in a bridge test needs `dm.kill` stubbed when it ends in an error, or the turn waits 15 minutes.
