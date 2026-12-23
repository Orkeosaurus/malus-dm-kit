---
name: fight-desk-start-build
description: Fight desk's start back under 30K tokens (#130): state, what fills it, its guard test, PC step
metadata:
  type: project
---

Thread "Shrink the fight desk's start under its limit" (Opus 5.6, 12-23), from Dustin's "swarm it again even more".
Brief `project-files/briefs/fight-desk-start.md`. Desk itself: [[fight-desk-build]].

**State 12-23: BUILT on branch `claude/project-thread-kfcssu` (d6087c13), NOT on main.** Panel tests 1,907 OK, node 2,150 OK,
code review done and fixed. Its PC step waits on Dustin's yes (card) and its turn in the PC queue.

**Why it was 39K** (PC usage log, 36 fight logs): guide copy grew 12K to 20.4K; Claude Code's own programmer instructions
3.6K; descriptions of 9 Foundry tools 6K; first prompt and `status` about 7K. The kit counted 4 characters a token; the PC's
figures give 2.6 for this text, so the old guard test let the growth through.

**What changed:** `--system-prompt` in place of `--append-system-prompt` (the folder's CLAUDE.md still loads); two Foundry
tools by a fixed list (`fight_desk.OWN_TOOLS`); `look_ups` (five rare rules brought by code once a fight, `pages.Bringer
only=`) and `leave_out` in `fight-config.json`. Expected start 26K to 28K. The limit stays 30K, written once
(`fight_desk.START_TOKENS`).

**For other builds:** `test_the_start_stays_under_its_limit` (test_fight_desk.py) fails when a build makes the sections the
desk copies longer than about 4,000 more characters. The way out: a rule needed now and then goes in `look_ups`, a line that is
not a fight's in `leave_out` (both in fight-config.json AND its copy in fight_desk.py).

**PC step:** bridge restart, then `desk-start.mjs` (a minute), `test-desk.mjs --only 1,2,3`, then bridge.log for lost names.

**Not built:** more look-ups for the desk (spells and prayers, mounted fights, Surprise, Fear) at no start cost; the roll desk
still counts 4 characters a token (its text is about 10,250 real tokens, its test says 10,000).

Related: [[fight-desk-build]], [[split-bridge-fight-design]], [[build-queue]], [[pc-step]]
