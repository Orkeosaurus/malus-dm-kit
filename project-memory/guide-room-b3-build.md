---
name: guide-room-b3-build
description: Guide room #108 Build 3 (the brief's "Next to move" list, 12-19): what moved, what stayed, cap, PC result
---

Thread "Clean up the guide" / "Free up room in the DM guide again", 2026-12-19 (Dustin 2:03 AM ET: "clean up the
guide"). Ran on Opus 5.5. No design round: the brief's "Next to move" items 1-5 were approved by decision 7.

**LIVE, PASSED 12-19** (Dustin's card "Next on the PC", 18:05Z; main 85ae649, test fix a0ee0b7, brief c673bf7).
Guide 130,130 -> 125,329 bytes; cap 136,000 -> 134,000 (test_pages.py GUIDE_CAP, repo CLAUDE.md line). Conversation
start A/B 81,768 -> 80,023 tokens (-1,745). 1,581 panel tests on the PC. The PC step ran with Dustin away: the first
RC session stopped at an approval prompt (unknown command); a second one told to run ONLY allow-listed commands
(no git, cd, pipes; confirm a commit by reading a file it adds) ran clean.

**Moved, word for word, stubs left** (reworded-b3.json; nothing_lost.py --b3: 0 lost, desks byte-identical):
words-and-map.md (Words and map agree + Pointing; tool open/make/cast/where), travel-maps.md (+3 travel bullets;
tool journey added), helper/watches.md (event watch_set from the DM's `> Do: DM Helper watch` fact line; tool watch,
name-door), tools/token-looks.md (event token_looks; tool meet/disguise/faces; meet.md also on token_looks),
session/table-care.md (bridge events: ready_check on the 2-min nudge or a player's line while open, NOT on every
check; huddle_back in back_to_play).

**Stayed (code review):** the macro actions list; "While it is open the world waits" (watches fire in a huddle);
Scene Maker action table long rows (fight desk cuts `cast`). The "Next to move" list is used up.

**PC findings, not this build's (in the brief):** DM asked the ready question on a `> (OOC)` line (guide keeps
(OOC) for answering [OOC chat]); in a sandbox turn the DM put Miri "back by the well", a spot her player never named;
an NPC claimed Gundrik owed him, which his sandbox card leaves to Dustin. Proof: `next-to-move.mjs` (--only writes
report-b3-<only>.md). Next for this thread: the tightened-English rewrite ([[guide-tightening-design]]).
