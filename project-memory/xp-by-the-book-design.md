---
name: xp-by-the-book-design
description: Design "Award XP by the book each session" - the DM proposes the night's XP from the record, Dustin approves on a card before it reaches the sheets; his five answers ("recc", 2026-12-04), spec #97, brief READY, queued at place 9b after #99 Build 1
metadata:
  type: project
  modified: 2026-12-05T02:18:15.654Z
---

Thread "Award XP by the book each session" (design, Fable, 2026-12-04). Dustin sent the idea on from another chat
("Send that one"): at each session's end the DM looks back over the night, proposes each player's XP by the Core
rules with a one-line reason, and he approves before it goes on the sheets.
Brief (READY): `project-files/briefs/xp-by-the-book.md`. Spec #97. BUILT and PASSED 2026-12-06: see [[xp-by-the-book-build]].

**Dustin's answers, "recc" to all five (2026-12-04 9:17 PM ET; don't re-ask):**
1. The proposal goes to him alone, in the Gamemaster window; the DM tells the table after his OK.
2. He approves on a card (one row per award; he can change an amount or strike a row; Approve). Code holds every
   XP award in the campaign until he presses it.
3. Night ends before he answers: nothing on the sheets, the card waits and comes back when he next opens the game,
   the players hear the awards at the next session's start.
4. Ambitions and Grudges: the DM reads them off the sheet, proposes any that look settled, asks the players once
   whether it missed one; his OK settles it. The player still picks the next Ambition and writes their own Grudges.
5. Queue: right after food and water #80. #99 Build 1 had been placed there two minutes earlier, so this is place
   9b in [[build-queue]], after #99 B1 (told to him).
Told with round 1, no objection: the same card carries the adventure-end Fate/Resilience proposal; sandbox unchanged.

**Found (don't redo):** the DM already awards XP at closing by Core p. 264 with reasons, by `> Do: xp`, and knows
Ambitions 50/500, Grudges 25/50 and the half/quarter absent rule. New: the look back over the scribe notes before
proposing, the code gate (`panel/awards.py`, `malus-narrator/awards.js`, `"awards": "ask"` in do-config.json), a
read-only DM Helper `ambitions`, a tripwire notice for XP raised outside an approval, guide part `session/xp.md`.
Core has NO "surviving danger" award: one grade for the whole table (75/100/125), +25 to 50 to a player for
roleplay or teamwork, Ambitions/Grudges, a published adventure's listed awards (told to Dustin).
Book slip the build fixes: the Dwarf book gives ONE new Grudge a session free; only each extra one costs 1 Fortune
(closing.md and table-rules.md say every added Grudge costs 1).
Not confirmed from the cloud: the sheet paths for Ambitions (`system.details["personal-ambitions"]`, expected) and
where the Dwarf module keeps Grudges; the build reads one PC first.

Related: [[gm-guide-reread]], [[do-lines-build]], [[dm-gm-craft-design]], [[spend-reminders-design]]
