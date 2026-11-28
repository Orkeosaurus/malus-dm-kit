---
name: build-queue
description: The order queued builds run in, what is still to build or still owes a PC step, and what is designed but not queued (compacted 2026-11-28; every step has a GitHub issue)
metadata:
  type: project
  modified: 2026-11-28T09:30:45.766Z
---

**Rule:** one build at a time on the shared files (bridge.py, panel.js, combat.js, scene-maker.js, dm-helper.js,
do.json, dm-kit/CLAUDE.md). PC steps need Foundry open and no player in the game. Dustin places every build; a
build he did not place goes at the END.

**Done and live (history is in each build's own memory file and its closed issue):** #31, #25 B3 and B1, #27,
#2 B1, #32, #24 B1, #33, #34, #35, #28 B1-B3, #30 B1, #51, #52, #57, #56 B1-B2, #54 B1-B2 (sandbox only), #75 B1-B2,
#55 Night of Blood and its DM-side half, #36, #37, #38 B2, #41, #42, #53, #76, #49.

**Still to build or owing a PC step, in order (compiled 2026-11-28 from the index; check the issue before acting):**
1. NPC state and movement #24 Build 2: built, on its branch, waits for the PC slot ([[npc-build-2-state]]).
2. DM in normal chat #25 Build 2: building ([[dm-in-chat-build]]).
3. Effects #50 Build 2: PASSED and LIVE 812e90f 11-28, thread closed ([[effects-build-2]]); #59 (his look) remains.
4. Adventure loader #55 Build 3 (long books): pushed 574dd8c, PC step owed; Build 2 (modules) after it
   ([[adventure-loader-build]], [[long-books-by-part-build]]).
5. Square grids back on the maps #83 (Dustin, 2026-11-28 2:13 AM ET, "recc" to "next in line, ahead of the world
   timeline, player tastes, food and water, and weapon ranges"): one build; brief briefs/square-grid.md; shares
   scene-maker.js, dm-helper.js, dm-kit/CLAUDE.md; weapon ranges #81 is gone over after it ([[square-grid-design]]).
6. World timeline #30 Build 2, then Build 3 ([[world-timeline-design]]).
7. Player tastes #77 (Dustin, 2026-11-26 7:32 PM ET, "yes"): queued at the end; brief briefs/player-tastes.md;
   shares bridge.py, panel.js, table_hand.py, dm-kit/CLAUDE.md ([[player-tastes-design]]).
8. Food and water #80 (Dustin, 2026-11-28 12:52 AM ET: "q it"): queued at the END, after #77 (he named no
   place); one build; brief briefs/food-and-water.md; shares dm-helper.js, do.json, dm-kit/CLAUDE.md
   ([[food-water-design]]).
9. Weapon ranges on the map #81 (Dustin, 2026-11-28 1:59 AM ET, "recc" to "at the end, after food and water"):
   one build; brief briefs/weapon-ranges.md; installs Range Finder 1.0.3; new narrator module files only, none of
   the shared files ([[weapon-ranges-design]]).
10. Fallen to Chaos #82 (Dustin, 2026-11-28 2:10 AM ET: "q it"): queued at the END, after #81 (he named no
   place); two builds (1 the fall, 2 the hook); brief briefs/fallen-to-chaos.md; shares do.js, dm-helper.js,
   party.js, fight.js, dm-kit/CLAUDE.md; its PC step runs on sandbox copies only ([[fallen-pc-design]]).
11. Engaged status #85 (Dustin, 2026-11-28 4:29 AM ET, "ok" to "both builds at the end, after Fallen to Chaos"):
   two builds (1 the status on tokens, the ranged rules, Broken; 2 outnumbering, Swarm, Unstable); brief
   briefs/engaged-status.md; shares fight.js, npc.js, npc-rules.js, watch.js, the Round-end engine, do.js, do.json,
   dm-kit/CLAUDE.md; reach on squares is #83's ([[engaged-status-design]]).
12. Advantage tokens on the map #86 (brief ready 2026-11-28, 5:25 AM ET; Dustin has NOT placed it yet, a card asks:
   so at the END by the rule above): one build; brief briefs/advantage-tokens.md; new narrator module files plus
   combat.js, do.js, do_lines.py, dm-kit/CLAUDE.md ([[advantage-tokens-design]]).

**Designed or owed, NOT queued (Dustin places them):** #40 three things to watch at the next sandbox night
(ready-for-human); #43 his look at the 25 "not sure" music tracks; #45 branching timeline (brief ready);
#79 future fight test; #84 walk-in still playing in the Gamemaster window (filed 11-28, needs-triage); a real fight still owed for the fight desk (#33) and the hidden-window fix (#52).

Related: [[sandbox-design]], [[music-fit-build]], [[pc-step]]
