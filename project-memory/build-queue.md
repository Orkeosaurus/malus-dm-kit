---
name: build-queue
description: The order queued builds run in, what is still to build or still owes a PC step, and what is designed but not queued (compacted 2026-11-28; every step has a GitHub issue and a brief that lists its shared files)
metadata:
  type: project
  modified: 2026-12-04T12:30:00.000Z
---

**Rule:** one build at a time on the shared files (bridge.py, panel.js, combat.js, scene-maker.js, dm-helper.js,
do.json, dm-kit/CLAUDE.md). PC steps need Foundry open and no player in the game. Dustin places every build; a
build he did not place goes at the END. Each brief (`project-files/briefs/`) says what its build shares.

**Done and live:** #31, #25 B3 and B1, #27, #2 B1, #32, #24 B1, #33, #34, #35, #28 B1-B3, #30 B1, #50 B1-B2, #51,
#52, #57, #56 B1-B2, #54 B1-B2 (sandbox only), #75 B1-B2, #55 Night of Blood and its DM-side half, #36, #37,
#38 B2, #41, #42, #53, #76, #49.

**Still to build or owing a PC step, in order (2026-11-28; check the issue before acting). Each place is Dustin's
word, dated ET:**
1. NPC state and movement #24 Build 2: DONE, PASSED 11-28 ([[npc-build-2-state]]).
2. DM in normal chat #25 Build 2: DONE, PASSED 11-27 ([[dm-in-chat-build]]).
3. Adventure loader #55: Build 3 PASSED 11-27; Build 2 (modules) DONE, PASSED 12-04 (6ad8e0b)
   ([[adventure-loader-modules-build]]).
3a. GUIDE LOOK-UPS #89 (12-03 5:11 AM, "recc": next after adventure loader Build 2): two builds, Build 2 right
   after Build 1; Build 1 rewrites dm-kit/CLAUDE.md, so it runs alone; briefs/guide-lookups.md
   ([[guide-lookups-design]]). Builds 1 and 2 PASSED 12-04 (..80538c5): DONE ([[guide-lookups-build]]).
4, 5. Square grids #83 and GM guide reread #87: DONE, PASSED 12-03 ([[square-grid-design]], [[gm-guide-reread]]).
6. World timeline #30: Builds 2 and 3 DONE; B3 (novels + newssheets) PASSED 12-04 at f2a27a7 ([[world-timeline-build-3]]). Branching #45 is designed, not queued.
7. Player tastes #77: DONE, PASSED 12-04 at 7b2e07d ([[player-tastes-build]]). NEXT IN THE QUEUE: 8, Food and water #80.
8. Food and water #80 (11-28 12:52 AM, "q it": at the END): briefs/food-and-water.md ([[food-water-design]]).
9. Weapon ranges #81 (11-28 1:59 AM, "recc": after food and water): briefs/weapon-ranges.md; installs Range
   Finder 1.0.3 ([[weapon-ranges-design]]).
10. Fallen to Chaos #82 (11-28 2:10 AM, "q it": at the END): two builds; briefs/fallen-to-chaos.md; PC step on
    sandbox copies only ([[fallen-pc-design]]).
11. Engaged status #85 (11-28 4:29 AM, "ok": after Fallen to Chaos): two builds; briefs/engaged-status.md
    ([[engaged-status-design]]).
12. Advantage tokens #86 (11-28 5:27 AM, card: after Engaged #85): briefs/advantage-tokens.md
    ([[advantage-tokens-design]]).
13. Routine blows #88 (12-03, "recc": last, after #86): two builds; briefs/blows-by-code.md.
14. AUTOMATION ITEMS (12-03 11:58 PM, "recc": at the END after #88, in this order; [[automation-items-design]]):
    tests by code #90 B1 (foundation), Psychology #91, magic #93 B1, Corruption #92 (needs #82 B1), disease and
    healing #94 B1 then B2, tests by code #90 B2, shopping #95.
15. Rolled character for recurring NPCs #96 (12-04, NOT placed by Dustin, so at the END): one build;
    briefs/npc-quirks.md; waits for his answers to two questions ([[npc-quirks-design]]). Shares the card
    marker `rolled:` with the greenskin nemesis design; whichever builds first makes the route to the card.

**Designed or owed, NOT queued (Dustin places them):** #40 three things to watch at the next sandbox night; #43
his look at the 25 "not sure" music tracks; #45 branching timeline (brief ready); #59 his look at the effects;
#79 future fight test; magic #93 Build 2 (a player's caster: his word 12-03, not until a PC can cast or pray); #84 walk-in still playing in the Gamemaster window (needs-triage); a real fight still
owed for the fight desk (#33) and the hidden-window fix (#52).

Related: [[sandbox-design]], [[music-fit-build]], [[pc-step]]
