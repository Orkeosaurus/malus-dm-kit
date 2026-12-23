---
name: rule-zero-check-build
description: Rule Zero check on the DM's words (#127), the build: state, trial numbers, traps for push 2
metadata:
  type: project
---

Thread "Build the Rule Zero check on the DM's words" (Opus 5.6, 12-23). Brief `project-files/briefs/rule-zero-check.md`
("As built" at its end). Design and Dustin's answers: [[rule-zero-check-design]].

**State 12-23 ~09:20Z:** push 1 (rule_zero.py, hand/rule-zero.md, the cases, the trial, gate.py's `Job`) is BUILT and
reviewed on branch claude/project-thread-4wnzi2, not on main. It goes to main when the split #128 has passed its PC step;
then the trial runs on the PC (his card 12-23 08:42Z is the yes for it). Nothing calls the check yet.

**Push 2 (the bridge)** comes after the split and needs Dustin's own yes for its PC step.

**The trial:** `node dm-kit/build-test/rule-zero-check/trial.mjs --nights` (all recorded nights, about 730 Haiku calls,
15 min), `--slips` (marked and planted slips only), nothing (case file alone). No Foundry, no DM turn. The full record stays
on the PC in `panel\logs\rule-zero-trial\`; a tutorial run's words are in it, so never quote those to Dustin.

**Facts worth keeping:**
- All 28 recorded runs were read by hand: 674 replies, 15 clear slips, 12 doubtful. Seven of the 15 are one habit: the
  scene jumps on and takes the PCs with it.
- Half of the planted slips in the case file are `held`: never tune the instructions on them.
- Two of the brief's own slip examples were clean: the token had moved just before. The check needs the players' hands.
- The panel suite runs in 17 s when split over four copies of the working tree (38 s in one); two runs in ONE folder clash.
