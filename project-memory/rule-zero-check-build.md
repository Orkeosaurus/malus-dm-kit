---
name: rule-zero-check-build
description: Rule Zero check on the DM's words (#127), the build: state, trial numbers, traps for push 2
metadata:
  type: project
---

Thread "Build the Rule Zero check on the DM's words" (Opus 5.6, 12-23). Brief `project-files/briefs/rule-zero-check.md`
("As built", "The trial's numbers" and "For push 2" at its end). Design and Dustin's answers: [[rule-zero-check-design]].

**State 12-23 ~14:15Z:** push 1 (rule_zero.py, hand/rule-zero.md + rule-zero-again.md, the cases, the trial, gate.py's
`Job`) is ON MAIN (last code 0ead909); nothing calls it, the game is unchanged. Its trial is DONE, numbers sent to him.
Push 2 (the bridge) is coded on branch claude/project-thread-4wnzi2, NOT on main before his yes for its PC step.

**The trial's numbers (47 slips, 498 clean replies, four full runs of the chosen way):** 40, 38, 38, 40 caught (83 in
100; bar 80); 4, 2, 4, 7 clean replies cut (0.85 in 100; bar 1); median 0.85 s, longest 2.5 s. The last code rules
(0ead909) scored on the last two runs' answers: 38 and 40, 3 and 4 cut; no run of their own. The clean number may be a
little worse on a new night (the rules were found on these nights); `held` slips 12 of 16.

**The chosen way:** three Haiku readers at once, two must find a slip; three others look again, two must say cut. Six
warm processes, 3.4 short calls a reply, under 1 in 100 of a DM turn's cost. Code settles what it can before and after.

**The trial:** `node dm-kit/build-test/rule-zero-check/trial.mjs --nights` (all recorded nights, 12 min), `--slips`,
nothing (case file alone). No Foundry, no DM turn. The full record stays on the PC in `panel\logs\rule-zero-trial\`; a
tutorial run's words are in it, so never quote those to Dustin. Launched 6+ times on 12-23: ask him before another.

**What makes Haiku judge well (for any check like this):**
- A row it must fill for each part, made by code. An easy way out ("OK", "nobody") is taken nearly every time.
- It only points, code cuts: asked for the sentence without the slip, it copies it with the slip.
- One conversation a question: in a long one it copies its own earlier style.
- Thinking can't be turned off on Haiku 5.5; low effort is the least. One read in five thought first and came too late:
  simple text, "write at once, a late answer is thrown away", and more than one reader.
- No single read came near 1 wrong in 100 (48 of 512). Votes got it to 12, code rules from reading each wrong cut by hand
  got it to 4: what code can tell for sure (dice, moves, words typed, talk about the game) is never asked.

**Facts worth keeping:**
- All 28 recorded runs were read by hand: 674 replies, 15 clear slips, 12 doubtful. Seven of the 15 are one habit: the
  scene jumps on and takes the PCs with it.
- Half of the planted slips in the case file are `held`: never tune the instructions on them.
- Two of the brief's own slip examples were clean: the token had moved just before. The check needs the players' hands.
- The panel suite runs in 17 s when split over four copies of the working tree (38 s in one); two runs in ONE folder clash.
