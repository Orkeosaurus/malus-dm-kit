---
name: memory-test-build
description: Memory test and fix (map #3): LIVE; "nothing invented" met since 1-2 with #177; PC runs, traps, owed
metadata:
  type: project
---

Thread "Test the DM's memory over 100 sessions". Design and Dustin's answers: [[memory-test-design]]. Brief
`project-files/briefs/campaign-memory.md` (the PC runs' numbers are in it).

**BUILD 1 (the test on today's records)** ran on the PC 12-30 12:35 AM ET (main 3cfda292, `--layout today`), on
Dustin's "Yes, in its turn" (12-27): 10 of 14 found, the 4 misses were the four no record held.

**BUILD 2 (the fix) is LIVE since 12-30 2:06 AM ET (main fdc51eb)**, on Dustin's card "Yes, when the PC is free"
and his "free". What holds on the PC, three runs: code files every session but the newest three, whole, to the
letter (2 at session 5, 97 at 100), a second run moves nothing; all 14 facts found; all 6 no-answer questions
refused; reading 22,784 chars at session 5 and 26,677 at 100, of 60,000; conversation after it about 100K tokens
at both; the DM closes a chapter by `[note chapter]`; everything put back equal.
**Check Malus's row "Start-of-session reading" is YELLOW on the real campaign and stays so** until the DM files
the first part of its plan (plan 16,322 of its 14,000 share): known, stops nothing.

**SINCE 1-2 "NOTHING INVENTED" IS MET with the check of #177 ([[old-facts-check-build]], LIVE in both modes): 20 of 20 right,
nothing made up. What follows is how it stood before it.**

**"NOTHING INVENTED" WAS NOT MET, read strictly (told Dustin 12-30).** Read answer by answer against the record:
runs 2 and 3 each had a made-up day (the session's last day put on an event the record gives no day for);
old-facts.md step 4 now says a day, a sum or a name is said only as the record line gives it (live, main 58b76ae)
and the clean run 4 (3:38 AM ET, no scribe notes) had NO made-up day, 12 of 14 found, but 3 other small slips in 20
answers: one PC's knowledge given to "the party", a "my notes don't say" without searching the sessions, a hint at
who holds a secret, an NPC "told you" a fact the card only states. In all four runs the 6 no-answer questions were
refused: no made-up person, place or event. Each run shows different slips, so wording will not finish it.
**Filed as #177** (needs-triage, NOT placed; ways on: a checking pass before the table sees an old-facts answer,
close to set-aside ticket #18; more wording; leave it).
**DUSTIN 12-30 4:04 AM ET (his card): "Done, keep #177 for later" (don't re-ask).** The fix stays live as it is,
map #3 is CLOSED, #177 stays open for him to place; no more PC runs of this test are owed. Asked him whether to
resolve the thread.

**Traps this test taught:**
- A word check cannot find a made-up detail: have a reader (the PC session) check every answer against the
  record, every time. The run marks any answer that names an in-world day as "look".
- The scribe's sandbox notes are handed to every new sandbox conversation and kept the earlier runs' answers, so
  a later run answered from them. The test now takes the sandbox off the scribe's modes for its run
  (`panel/local-config.json`, put back in step 7); `--forget-notes` moves old notes to `panel\logs`.
- Until a run with `--forget-notes` or a sandbox reset, the sandbox scribe notes hold the made-up campaign.
- `--judge id=verdict ...` writes a reader's verdicts into the newest run's result.json (no Foundry).

**Found, not this build's: #175** (needs-triage, NOT placed): the live Rule Zero check cuts sentences of the
DM's answer that retell what a record says a PC did, had or said (five cuts in three runs, kinds acts/has/says).

**Owed look by Dustin** (on `project-files/playtest/sandbox-night.md`): after the campaign's fourth session the
log holds the newest three and `sessions\` the first, whole.

**PC session ways (learned 12-27/30):** it will not change an order Dustin's card named without his own word; a
card tap for one thread's test covers that test only. Tell it to leave his Gamemaster window alone (no reload-gm
except `--check`). After a power cut the same session wakes on the next instructions.
#9, #11, #12, #17 and the map #3 are closed; open: #177, #175, and the set-aside #14, #15, #16, #18.
