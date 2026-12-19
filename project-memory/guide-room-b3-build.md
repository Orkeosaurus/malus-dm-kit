---
name: guide-room-b3-build
description: Guide room #108 Build 3 (the brief's "Next to move" list, 12-19): what moved, what stayed, cap, PC state
---

Thread "Clean up the guide", 2026-12-19 (Dustin 2:03 AM ET: "clean up the guide"). Ran on Opus 5.5 (session model;
builds should be Fable medium). No design round: the brief's "Next to move" items 1-5 were approved by decision 7.

**CODED, NOT on main:** branch claude/project-thread-vzx3zx, commit e11ec19 (merges clean with main 4754b02).
Guide 130,130 -> 125,329 bytes; cap 136,000 -> 134,000 (test_pages.py GUIDE_CAP, repo CLAUDE.md line). At merge
time: recompute cap = merged guide size + 8,192 rounded up to 1,000 (world cards #114 B1 also edits the guide).

**Moved, word for word, stubs left** (reworded-b3.json; nothing_lost.py --b3: 0 lost, desks byte-identical):
words-and-map.md (Words and map agree + Pointing; tool open/make/cast/where), travel-maps.md (+3 travel bullets;
tool journey added), helper/watches.md (event watch_set from the DM's `> Do: DM Helper watch` fact line; tool watch,
name-door), tools/token-looks.md (event token_looks from looks.py lines and a meet Do line; tool meet/disguise/faces;
meet.md also on token_looks), session/table-care.md (bridge events: ready_check on the 2-min nudge or a player's line
while open, NOT on every check; huddle_back in back_to_play).

**Stayed (code review):** the macro actions list (DM needs it before writing a macro Do line); "While it is open the
world waits" for huddle and ready check (watches still fire in a huddle, watch.py); Scene Maker action table long
rows (fight desk cuts `cast`, used at nearly every place). The "Next to move" list is now used up: what moves next
is Dustin's to name (candidates measured in the brief). test_fight_desk's "a third of the guide" bound became
< 52,000 bytes.

**PC proof:** `node dm-kit/build-test/guide-room/next-to-move.mjs` (check 1 + 6 DM turns a-f + start A/B vs 1da8b65;
--no-turn passes in the cloud). Cloud: 1,540 panel tests, 1,896 node tests OK. PC step waits on his yes.
