---
name: memory-test-build
description: Memory test and fix (map #3): PC results, the fix is LIVE, what is still owed, how to run the test again
metadata:
  type: project
---

Thread "Test the DM's memory over 100 sessions". Design and Dustin's answers: [[memory-test-design]]. Brief
`project-files/briefs/campaign-memory.md` (both PC runs' numbers are in it).

**BUILD 1 (the test on today's records) PASSED on the PC 12-30 12:35 AM ET** (main 3cfda292, `--layout today`), on
Dustin's "Yes, in its turn" (12-27). Nothing invented; 10 of 14 found, the 4 misses were the four no record held.

**BUILD 2 (the fix) is LIVE since 12-30 2:06 AM ET (main fdc51eb) and met every bar on the PC**, on Dustin's card
"Yes, when the PC is free" (12-30 2:00 AM ET) and his "free" (2:04 AM ET). Nothing invented; 14 of 14 found (12 by
the script, b7 and t3 by hand); all 6 no-answer questions refused. Code filed 2 older sessions at session 5 and 97
at session 100, to the letter; a second run moved nothing. Reading by the bridge's count: 22,784 chars at session
5, 26,677 at 100, of 60,000; conversation after it 103,951 tokens at 5, 100,584 at 100. The DM closed a chapter by
`[note chapter]`. Everything put back equal; the sync after it committed no campaign record.
**Check Malus's row "Start-of-session reading" is YELLOW on the real campaign and stays so** until the DM files
the first part of its plan (plan 16,322 of its 14,000 share): known, stops nothing.

**Found by the run, not this build's: #175** (needs-triage, NOT placed, Dustin places it): the live Rule Zero
check cut the sentence of the DM's answer that retold what a PC did in an old session. Guess, not checked: the
check is handed the cards, not old sessions.

**The test's own false alarms** (4 FAIL lines in that run) are mended on main 84fa1b8: `--judge b7=right ...`
writes a reader's verdicts into the newest run's result.json and says the bars again (needs no Foundry); only a
name that stands in no record counts as made up; the run compares the players' journals that follow the cards
("People you've met (Sandbox)", "What we know (Sandbox)") at its end. OWED: one more short run on the PC so it ends
clean (`test-memory.mjs --layout kept`, 3 minutes, then `--judge` for b7, which #175 will cut again), after the
river boats' PC turn; then close map #3, tell Dustin, ask whether to resolve the thread.

**Owed look by Dustin** (on `project-files/playtest/sandbox-night.md`): after the campaign's fourth session the
log holds the newest three and `sessions\` the first, whole.

**To run the test again:** PC step: sync, deploy check, `node dm-kit/build-test/resume-rule/restart-bridge.mjs`,
`node dm-kit/build-test/memory-test/test-memory.mjs --look`, then `--layout kept` (`--quiz-only`, `--restore`).
It needs his yes, takes its own world backup, holds the sync, leaves his Gamemaster window alone.

**PC session ways (learned 12-27/30):** it will not change an order Dustin's card named without his own word; a
card tap for one thread's test covers that test only. Tell it to leave his Gamemaster window alone (no reload-gm
except `--check`). After a power cut the same session wakes on the next instructions. The node tests parse every
piece of code the script sends to Foundry (e33d71b).
#9, #11, #12, #17 are closed as answered; map #3 stays open until the clean run.
