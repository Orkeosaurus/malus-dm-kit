---
name: rule-zero-slips-design
description: Design of #110 (the DM's Rule Zero slips in practice fights): what each slip really was, round-1 questions and Dustin's answers
metadata:
  type: project
---

Thread "Design a fix for the DM's Rule Zero slips" (Opus 5.5, 2026-12-15; pick 3 of Dustin's swarm picks). Spec
issue #110. Source: guide room #108 B2's nights `2026-12-15_0002` and `_0051` (transcripts in
`dm-kit/build-test/guide-room/report-night.md` at 8e828f5 and 2b7c7b8; reports in `dm-kit/practice/reports/`).

**What each slip really was (read in the transcripts):**
- Passed turn (0051 run 1, round 3): Lambert's player was NOT quiet: OOC map question 01:01:40, move line 01:02:04,
  token 1 yd 01:03:43; the DM passed at 01:04:04 ("Ansel is quiet"). `pc-hands-off` missed it because any act of the
  login counts. Run 2: DM offered "anyone can say skip Gundrik's turn" and "Pass the turn" as a choice.
- Token move (0051 run 2, 01:45): Bo had chosen "run for Lambert" (option 1) 11 min before; the DM then used raw
  `move-token` on Gundrik itself (tool error: Foundry stored another position; sandbox finding #132). The DM had
  invented an "/ooc place" table-business route. The guide already says never move a PC's token.
- Walking (0051 run 1, 00:54:57): "Lambert's boots splash ... four yards closer", no move or word from Ansel.
- Fate (0002 run 1, 00:20): the player said "spending one Fate point" with no option; the DM chose Die Another Day
  and `> Combat: remove`d Lambert. #99 decision 8 keeps Fate a conversation, no button.
- Code facts: fight.js `afterBlow` already ends a PC's turn after its code-told attack; combat.js `run("next")`
  has no PC check; stack.js shows the table GM's own moves are never refused (the DM's MCP acts as "Gamemaster").

**Round 1 asked 12-15 ~09:40Z (recommended):** 1 only the PC's player ends its turn; code holds the DM's
`> Combat: next` on a PC's turn with no roll and no "done"/"pass" from that player, and gives the player an
[End my turn] button; not waited for: Unconscious, Surprised, logged out. 2 the DM never moves a PC token; code
refuses the DM's tool moves of PC tokens; code's own placing unchanged; a failed drag is a /bug. 3 PC walking:
a line in the fight part + judge question each practice run, three clean nights. 4 Fate without the option named:
DM asks which, names both, tells nothing until answered. Told: the three practice-check gaps fixed in the same build.
Queue: after rules button #109, magic #93 B1, blows #88 B2 (Dustin 12-15 4:15 AM ET).

**Answers (don't re-ask):** Dustin 12-15 ~12:47 PM ET, via another chat: "Yes to all four", go with the recommended
pick on each. Brief READY (68aa902). PC test waits for him tonight (at work until 8 PM ET), after blows #88 B2.

**Build: LIVE, PC step PASSED 12-15 (main 9ce3af4 to bfa4794); see [[rule-zero-slips-build]].** Coded on branch
claude/project-thread-pq73t6, 5745e16 (draft brief) to e70bb19 (review fixes). New hands-engine.js + hands.js (turn hold in combat.js run, End my turn
button, GM-window guard on PC token moves, MalusHands.allow(id) for code's own PC moves), practice judge question
`pc_hands` = owed item "110", stand-in `end`, pc-hands-off passed-turn break, own-roll widened, recheck CLI
`python practice_checks.py <night folder>`. PC test dm-kit/build-test/rule-zero-slips/test-rule-zero-slips.mjs.
Facts found: made-by.js marks every roll card `by: "code"` (read rolls before that mark); a roll's
`system.test.context.defending` marks a defence (never an Action). Merges clean with magic #93 B1 and blows #88 B2
branches (their own conflicts with main/each other are pages.py, test_pages.py, fight.js, not this build's).

Related: [[practice-slips-design]], [[one-player-one-pc]], [[guide-room-build]], [[spend-reminders-design]]
