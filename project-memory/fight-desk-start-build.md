---
name: fight-desk-start-build
description: Fight desk's start back under 30K tokens (#130): LIVE, PASSED; what fills it, its guard test
metadata:
  type: project
---

Thread "Shrink the fight desk's start under its limit" (Opus 5.6, 12-23), from Dustin's "swarm it again even more".
Brief `project-files/briefs/fight-desk-start.md`. Desk itself: [[fight-desk-build]].

**LIVE, PASSED 12-23, second PC run** (main 0a6c02f4 + 82f5ce54; his card "Yes, in its turn" 19:32Z; #130 CLOSED). Real
sandbox fights start at 24.1K to 26.2K tokens (five fights); 36.0K before the build that day.

**Why it was 39K** (PC usage log, 36 fight logs): guide copy grew 12K to 20.4K; Claude Code's own programmer instructions
3.6K; descriptions of 9 Foundry tools 6K; first prompt and `status` about 7K. The kit counted 4 characters a token; the PC's
figures give 2.6 for this text, so the old guard test let the growth through.

**What changed:** `--system-prompt` in place of `--append-system-prompt` (the folder's CLAUDE.md still loads); two Foundry
tools by a fixed list (`fight_desk.OWN_TOOLS`); `look_ups` (five rare rules brought by code once a fight, `pages.Bringer
only=`) and `leave_out` in `fight-config.json`; HEAD.md answers `> (quiet)` to a message nobody has to act on. The limit
stays 30K, written once (`fight_desk.START_TOKENS`).

**For other builds:** `test_the_start_stays_under_its_limit` (test_fight_desk.py) fails when a build makes the sections the
desk copies longer than about 3,700 more characters. The way out: a rule needed now and then goes in `look_ups`, a line that is
not a fight's in `leave_out` (both in fight-config.json AND its copy in fight_desk.py).

**Trap for sandbox fight tests:** a PC played from Dustin's Gamemaster window counts as away while that window is closed, and
is left off the tracker unless the DM's `> Combat: start` line names them. Have the test's order ask for the name.

**Not seen live yet:** the desk's `> (quiet)` answer (unit tests only).

**Seen in the PC run, not this build's, filed as #133 (Dustin 12-23 "file as issue"); causes found and fix coded 12-25 ([[turn-sheet-engaged-build]]):** the turn sheets read
"Engaged with: nobody" after melee blows (12 of 13 checked sheets in the 12-09 and 12-23 fights; the 12-08 fight was right).
The bandit told as running out while his token stayed put ("walled off from there") is noted in it.

**Not built, offered:** more look-ups for the desk (spells and prayers, mounted fights, Surprise, Fear) at no start cost; the
roll desk still counts 4 characters a token (its text is about 10,250 real tokens, its test says 10,000).

Related: [[fight-desk-build]], [[split-bridge-fight-design]], [[build-queue]], [[pc-step]]
