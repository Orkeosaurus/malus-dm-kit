---
name: rule-zero-check-design
description: Design of a live check on the DM's words for Rule Zero (review item 6): questions, answers, brief state
metadata:
  type: project
---

Thread "Design a Rule Zero check on the DM's words" (Opus 5.6, 2026-12-23), from Dustin's "work on 1, 2, 6, 8"
(12-23 04:54Z) on the project review ([[project-review-dec22]]). Design only. Brief
`project-files/briefs/rule-zero-check.md`: READY 12-23. Spec #127. One build, two pushes; push 1 and its trial DONE 12-23 ([[rule-zero-check-build]]).

**It replaces his earlier answers** "no live check on DM replies" (#105 decision 5 12-11, #110 question 3 12-15,
followed in #116 12-19).

**Found (don't re-measure):** 149 DM story replies read from nights 12-15 0002, 0051, 2354 (transcripts:
`dm-kit/build-test/guide-room/report-night.md` at 8e828f5, 2b7c7b8, main): 4 slips, about 1 in 37, all small. So a
wrong cut matters as much as a miss. The judge's false findings came from not seeing a player's token move: the check
must be given the players' hands. A cloud container cannot call Haiku (`claude -p` is not signed in): a trial is a PC
step, where the practice transcripts are.

**DECIDED (Dustin 12-23 05:19Z, "recc" to all eight, don't re-ask):** 1 before the reply shows (+~1 s, 2.5 s limit,
then as written). 2 Haiku, a warm process like the gatekeeper's. 3 code only cuts words, never adds; nothing left = the
DM writes it again once. 4 slips = a PC's words, movement, gestures, choices, thoughts, feelings, belongings not given
by its player, and a try told before its roll; doubtful stays. 5 story, whispers, fight and roll desks; not NPC speech
or `>` lines. 6 the DM is told on its next prompt. 7 nothing in the game; Check Malus row, log, practice report section
(tutorial words never shown to him). 8 a trial on recorded nights first (8 of 10 slips caught, at most 1 in 100 clean
replies wrongly cut), sandbox on, campaign after one practice night with no wrong cut; else watch only.

**Queue place (his card 12-23 08:42Z, don't re-ask):** "Trial next, the rest after the split". Push 1 and the trial come
next and the card was his yes for the trial's PC run (no Foundry). Push 2 (the bridge) waits until the split of
bridge.py #128 has passed ([[split-bridge-fight-design]]); its own PC step still needs his yes. The coordinator was
asked 12-23 to start the build thread.

Related: [[rule-zero-slips-design]], [[practice-slips-design]], [[practice-slips-dec18]], [[gatekeeper-build]]
