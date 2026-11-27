---
name: build-queue
description: The order queued builds run in (coordinator, 2026-11-20), their GitHub issue numbers, what is designed but not queued, and the PC step order for 2026-11-21
metadata:
  type: project
  modified: 2026-11-26T21:40:00.000Z
---

Moved here from the MEMORY.md index on 2026-11-21 (thread "Open issues for the queued builds") to keep the index small.

**Rule:** one build at a time on the shared files bridge.py, panel.js, combat.js, scene-maker.js and dm-kit CLAUDE.md. PC steps need Foundry open and no players in the game.

**Queue (coordinator, 2026-11-20), every step has a GitHub issue since 2026-11-21:**
1. dm-fresh-conversations #31 (PC step PASSED 2026-11-21; live; a real night's report owed)
2. dm-in-chat Build 3 #25 (what players see; PC step PASSED 2026-11-21 at e804033, live)
3. session-opening #27 (LIVE: on main, PC step PASSED 2026-11-23 at 904cf07: [[session-opening-build]])
4. token placement Build 1 #2 (PASSED 2026-11-26 at b3bee11, live: [[token-placement-build]])
5. fights-by-code #32 (PASSED 2026-11-23 at ef7981e, live, closed)
6. NPC state/movement Build 1 #24
7. haiku-fights-and-help #33 (PASSED 2026-11-23 on the tenth run at 014f45c, closed; its part B was built with #35)
8. dm-in-chat Builds 1 then 2 #25
9. haiku-small-jobs #34 (token-art Build 1 PASSED; needs the Gemma fix's PC step #39)
10. haiku-gatekeeper #35 (PASSED 2026-11-23 at 0836150, live, closed)
11. handouts Builds 1, 2, 3 #28
12. world timeline B1 engine, B2, B3 #30 (B1's data half touches no shared file and can run any time)
13. lights that burn down #51: PASSED and live 2026-11-23 at 6dffe6b (Dustin, 2026-11-23: "queue it", then "start 51"; brief briefs/lights-burn.md; shares scene-maker.js and dm-kit/CLAUDE.md: [[lights-burn-design]])

Region travel Build 2 (#20) runs in its own thread; it is on main, PC step owed.

**Adventure loader #55 (Dustin, 2026-11-23, his answer 12 in [[adventure-loader-design]]):** Build 1's load half (tools, the Night of Blood pack; no shared file) starts on his word; its table half (bridge.py, dm-helper.js, dm-kit/CLAUDE.md) goes NEXT after the builds now on the PC, ahead of the rest of the queue, because session one needs Night of Blood back. Build 2 waits for handouts Build 1 (#28).

**Designed or owed, NOT queued (Dustin places them):** sandbox Build 2 run-through #36; three sandbox gaps (copies' owners, the inn's daylight, hirelings' trappings) #37; music-fit Build 2 upkeep #38; three things to watch at the next sandbox night #40 (label ready-for-human: no Prone on a fail, the GM screen player side from a player login, the no-token chat line).

**Waiting on Dustin (opened 2026-11-21 on his "put all this problems as open issues"):** #41 always-on GM screen strip (needs-info), #42 plain pictures for uncarded hirelings and lone strangers (needs-info), #43 his look at the 25 "not sure" music tracks (ready-for-human).

**Usage builds (coordinator, 2026-11-21, 03:55 UTC):** Dustin said "start 32"; the thread "Build the Haiku usage cuts" holds bridge.py, panel.js and combat.js and builds them in the order #34, #32, #35, #33. No other thread writes for them.

**#52 hidden-window fix (coordinator, Dustin "ok" 2026-11-24):** put first, ahead of #57, #56, #54; PASSED on the PC 2026-11-24 at c60af6a ([[hidden-window-clock]]). #57 gather table PASSED on the PC 2026-11-25 at c3f5aef, live ([[gather-table-build]]); #56 do-lines Build 1 PASSED 2026-11-25 ([[do-lines-build]]); #54 Build 1 (rolls) PASSED 2026-11-25 at bdf7602, sandbox only ([[roll-desk-build]]); its count says ~1.5% saved; Dustin 2026-11-26 "Finish it, sandbox only" (kept); #54 Build 2 next unless he says otherwise.

**Round end #75 (Dustin, 2026-11-26 "recc"):** Build 1 (the round end in fights) goes NEXT, ahead of #54 Build 2 and #56 Build 2; Build 2 (the round counter) right after it. Build 1 PASSED 2026-11-26 at cd654c4, live ([[round-end-build]]); Build 2 PASSED 2026-11-26 at d01da33, live ([[round-counter-build]]); #24 freed combat.js, do.js, do_lines.py, do.json, dm-helper.js for Build 2 (2026-11-26). Brief briefs/round-end.md; shares fight.js, combat.js, bridge.py, panel.js, do.js, dm-helper.js, dm-kit/CLAUDE.md ([[round-end-design]]).

**Player tastes #77 (Dustin, 2026-11-26 7:32 PM ET, "yes" to adding it to the queue):** queued at the END, after what is already queued (he named no place; the coordinator was told). One build; brief briefs/player-tastes.md; shares bridge.py, panel.js, table_hand.py and dm-kit/CLAUDE.md ([[player-tastes-design]]).

Related: [[session-opening-build]], [[dm-usage-cut-design]], [[haiku-small-jobs-design]], [[sandbox-design]], [[music-fit-build]], [[local-model-vram]], [[repo-sync-stuck-checks]]
