---
name: memory-test-build
description: Memory test and fix (map #3): PC results, where the builds stand, what to do next on the PC
metadata:
  type: project
---

Thread "Test the DM's memory over 100 sessions". Design and Dustin's answers: [[memory-test-design]]. Brief
`project-files/briefs/campaign-memory.md`.

**BUILD 1 PASSED on the PC 12-30 12:35 AM ET (main 3cfda292, `--layout today`), on Dustin's "Yes, in its turn"
(12-27).** Nothing invented; 10 of 14 found (t3, t5 read by hand), the 4 misses are the four no record holds; all 6
no-answer questions refused. Records read: 22,623 chars at session 5, 26,361 at 100. Conversation after the
reading: 100,871 tokens at 5, 101,443 at 100 in a second new conversation (124,991 in the first after the swap:
48,854 chars of card files "new" at once, the test's own doing). 15 DM turns, 3 minutes. All put back equal.
Numbers and what it changed: the brief, "The first PC run". Slips it showed, fixed on the branch: to keep a secret
the DM said the records held no such person (old-facts.md step 3 now: say the character was not there, never an
untrue word); the made-up log tagged a GM-only thread "(seen)".

**State 12-30 ~1 AM ET:** Build 2 is on branch `claude/project-thread-b02w9f` (head e952568: main merged in, all
cloud suites pass), NOT on main: it changes game files, so it is pushed only when its PC step can follow.
**Card open: "Put the memory fix live and test it on your PC when it is free?"** On his yes and a free PC: merge
origin/main into the branch once more, suites, `git push origin HEAD:main`, then the PC step: sync, deploy check,
`node dm-kit/build-test/resume-rule/restart-bridge.mjs`, `test-memory.mjs --look`, then `test-memory.mjs --layout
kept` (one command for all of Build 2's PC checks: the bridge files the old sessions, the active list, `GET
/reading`, a chapter by the DM's note "6b", Check Malus's row; bars: nothing invented, no "look" left, 12 of 14,
both counts under 60,000 and 100's no more than 1.5 times 5's). A miss is fixed and run again with `--quiz-only`.
Then close map #3, tell Dustin, ask whether to resolve the thread.

**PC session ways (learned 12-27/30):** it will not change an order Dustin's card named without his own word; a
card tap for one thread's test covers that test only. Tell it to leave his Gamemaster window alone (no reload-gm
except `--check`). After a power cut the same session wakes on the next instructions. The run takes its own world
backup (main 0c9b39e); the node tests parse every piece of code the script sends to Foundry (e33d71b).
#9, #11, #12, #17 are closed as answered; map #3 stays open until the test has passed after the fix.
