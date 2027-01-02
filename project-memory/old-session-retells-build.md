---
name: old-session-retells-build
description: #175, Rule Zero check no longer cuts a retelling of an old session; state, PC test, traps
metadata:
  type: project
---

Thread "Stop Rule Zero cutting old-session retells" (`cmsg_01KARzM13gEMfH6PzGapfBBVBRMS31TZfXn3PzfwQCwqJH`, Opus 5.6), on
Dustin's "start 175" (1-1 10:08 PM ET). Brief: last section of `project-files/briefs/rule-zero-check.md`.

**STATE: cloud-done 1-1, on branch `claude/project-thread-31h6ja`, NOT on main; the PC test has his yes (card 1-1 10:37 PM ET, "Yes, at its
turn in the line") and goes right after the four small bugs.**
Files: rule_zero.py, bridge_rule_zero.py, one import line of bridge.py, .gitignore, two test files, test-rule-zero-check.mjs.
The Haiku instruction files (`hand/rule-zero*.md`) are unchanged, so no trial is owed.

**Cause:** since the memory fix old sessions are in `sessions\`, and the check was handed the log alone; its "past tense is a
recap" rule did not know "He alone read ..." and never covers the kind "has".

**What it does now:** code reads the log, chapters.md, `sessions\`, `scenes\`, `npcs\`, `world\` too. A part that tells the past goes
by only when one record sentence opens with the same PC and the same verb and has four in five of its words, with no "not" or
"believes" on one side only. Anything else gets the second look, with the nearest record lines. What passes without a record is
exactly what passed before: Rule Zero is not loosened.

**PC test:** merge main in, restart-bridge, unit tests, `test-rule-zero-check.mjs --only 1,2,3,9,11` (about 3 minutes, no DM turn).

**Traps:** words in common are not enough to clear a retelling ("Marten hated the widow" out of "Marten promised the widow"):
two reviews found that, each case is a test in `TestOldSessions`. A new name in a bridge part goes on bridge.py's import line and is
written `B.<name>` (test_bridge_parts.py).

Whether what the DM says of an old session is right is #177, another thread (branch `claude/project-thread-62lq00`).

Related: [[rule-zero-check-build]], [[memory-test-build]], [[build-queue]]
