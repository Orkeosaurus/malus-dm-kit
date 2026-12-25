---
name: rule-zero-check-build
description: Rule Zero check on the DM's words (#127): live on both switches, its numbers, how to change it safely
metadata:
  type: project
---

Thread "Build the Rule Zero check on the DM's words" (Opus 5.6, 12-23 to 12-25). Brief
`project-files/briefs/rule-zero-check.md` (what was built and every number: its last four sections). Design and Dustin's
answers: [[rule-zero-check-design]].

**LIVE on `cut` in the sandbox AND the campaign since 12-25; #127 CLOSED; nothing owed.** PC test PASSED 12-23 (main 0d3a7ad),
practice night PASSED 12-25 (37 replies read, 0 cut, none missed), wrong-cut fix PASSED 12-25 (main 80c6800 / 12bd1bf1).
Dustin's card 12-23 19:34Z (don't re-ask): "the campaign only watches until one practice night has no wrong cut."

**The fix of 12-25** (3 wrong cuts in 16 reads of other builds' sandbox tests; none on the practice night):
- The check is told what code tells the DM of a PC (`Z.by_code`: helper lines, Wounds, Conditions, GM moves). A NEW player
  button needs nothing extra when it tells the DM by `K.say` with the PC's first name in the line.
- The private catch-up for a joiner is NOT read (it tells the past). An exception to his decision "whispers too"; told him.
- Past tense about a PC ("You paid for the cart") is a recap, never cut.

**Look at `panel\logs\rule-zero.log` after a real session** (words before and after each cut). A tutorial run's words are in it
too: never quote those to Dustin.

**The trial's numbers (47 slips, 498 clean replies):** 83 in 100 slips caught, 0.85 in 100 clean replies cut, median 0.85 s,
longest 2.5 s. `held` slips 12 of 16. After a code change score the recorded answers again (cloud, no Haiku) before the PC.

**The chosen way:** three Haiku readers at once, two must find a slip; three others look again, two must say cut. Six
warm processes, 3.4 short calls a reply, under 1 in 100 of a DM turn's cost. Code settles what it can before and after.

**The trial:** `node dm-kit/build-test/rule-zero-check/trial.mjs --nights` (all recorded nights, 12 min), `--slips`,
nothing (case file alone). No Foundry, no DM turn. Launched 6+ times on 12-23: ask Dustin before another. Short live test:
`test-rule-zero-check.mjs --only 1,2,3,9,10` (1 min).

**What makes Haiku judge well (for any check like this):**
- A row it must fill for each part, made by code. An easy way out ("OK", "nobody") is taken nearly every time.
- It only points, code cuts: asked for the sentence without the slip, it copies it with the slip.
- One conversation a question: in a long one it copies its own earlier style.
- Thinking can't be turned off on Haiku 5.5; low effort is the least. One read in five thought first and came too late:
  simple text, "write at once, a late answer is thrown away", and more than one reader.
- No single read came near 1 wrong in 100. Votes got it from 48 of 512 to 12, code rules to 4: what code can tell for sure
  (dice, moves, words typed, talk about the game) is never asked. Most wrong cuts are a fact the check was not given.
- Half of the planted slips in the case file are `held`: never tune the instructions on them.
