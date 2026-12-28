---
name: build-queue
description: The order queued builds run in, what is still to build, and what is designed but not queued (compacted 2026-12-05; every step has a GitHub issue and a brief that lists its shared files and each place's reason)
metadata:
  type: project
  modified: 2026-12-05T02:22:47.926Z
---

**AUTO-CHAIN (Dustin 12-08 1:28 AM ET, "start some builds automatically once the practice player is done... keep it moving"):** when a build PASSES, the coordinator starts the next queued build at once (Opus medium), no "work on something" needed. Only real questions/approvals wait for him. Don't re-ask.

**Rule:** one build at a time on the shared files (panel.js, combat.js, scene-maker.js, dm-helper.js, do.json,
dm-kit/CLAUDE.md; bridge.py, bridge_routes.py, fight.js, fight-table.js). Two builds may run at once on different other
parts of the bridge and the fights (bridge_*.py, fight-*.js; split 12-23, #128). PC steps need Foundry open and no player in the game. Dustin places every build; one
he did not place goes at the END. Each brief (`project-files/briefs/`) says what its build shares.

**Done and live:** #2, #24, #25, #27, #28, #30, #31-#38, #41, #42, #49-#57 (#54 sandbox only), #75, #76, #77,
#80 (PASSED 12-04), #81 (PASSED 12-05, [[weapon-ranges-build]]), #83, #87, #89.

**Still to build, in order (check the issue first; places are Dustin's word, ET):**
9. (done: weapon ranges #81, tutorial #101 both builds, spend reminders #99 B1 PASSED 12-06.) NEXT is 9b. Four things he placed "right after #80" on 12-04, in the order his words came (the threads' reading, told to
him):
- 9t. DONE: Tutorial adventure #101, B1 (7317558) and B2 (58beb85) PASSED 12-05; old journal binned 12-06, rechecked 12-19 ([[tutorial-adventure-design]]).
- 9a. DONE: Spend reminders #99 Build 1 PASSED 12-06 (8baaf36, 23cae12; [[spend-reminders-design]]); #103 found in its PC step, not queued; its Build 2 goes after Psychology #91.
- 9b. DONE: XP by the book #97 PASSED 12-06 (60cd7b2 to a9ecfe3; [[xp-by-the-book-build]]). NEXT is 9c.
- 9c. Practice players #100 Build 1: PC step PASSED 12-11 (pass 8, 3f389b2; its one FAIL was a DM fight stall the
  night found, see [[practice-player-build]]); PC freed for #103 at 09:55Z; his own button night still owed; then **9c-fix: the held-hit fix #103** (Dustin 12-08 4:26 AM, decision card,
  "Next build": as soon as practice players Build 1 passes, AHEAD of their Build 2; one build,
  briefs/held-hit-and-fortune-card.md, [[held-hit-fix-design]]; DONE: PASSED 12-11, main 1b74e88 + e39c388 +
  f2a8b5b); then **9c-fix2: practice night slips #105** (Dustin 12-11 3:49 AM, "recc": right after
  #103, AHEAD of practice players Build 2; one build, briefs/practice-night-slips.md, shares the guide, fight.js,
  panel.js and the practice files; [[practice-slips-design]]; DONE: PASSED 12-12, main 0a99773 to 49824df,
  [[practice-slips-build]]); NEXT: then **9c-fix3: token stacking #106** (Dustin 12-11
  4:10 AM, "ok": right after #103 and #105, AHEAD of practice players Build 2; one build, briefs/token-stacking.md,
  shares scene-maker.js, placement.js, sandbox.js, combat.js, watch.py, the guide and the practice files;
  [[token-stacking-design]]; DONE: PASSED 12-13, main 68d05d7 to fd55e86, [[token-stacking-build]]); then practice players Build 2 (DONE: PASSED 12-13, main 97a9d56 to dcac1e7,
  [[spotlight-build]]); NEXT on the PC: #82 B1, then #85 B1 (swarm order); practice players
  Builds 3 and 4 after; Build 4 (tutorial playthrough) needs the tutorial's Build 1 ([[practice-player-design]]).
10. Fallen to Chaos #82 (two builds; [[fallen-pc-design]]): Build 1 DONE, PASSED 12-13 (main e27f334 to a606a2a,
    [[fallen-chaos-build]]); Build 2 (the hook) DONE, PASSED 12-17 (main 5d3eb50); #82 closed; PC free from ~09:55Z 12-17
    (the combat move limit #115 thread told: its PC test is next, then the health report fix).
11. Engaged status #85 (two builds; [[engaged-status-design]]): Build 1 DONE, PASSED 12-14 (main 292b595 to
    fcd471a, [[engaged-status-build]]); PC free from 01:00Z 12-14; Build 2 DONE, PASSED 12-18 ET (main 71c5db3 + b657bd7); #85 closed; PC free
    from ~03:00Z 12-19 (the practice players Build 3 thread told: its PC test is next).
12. Advantage tokens #86 ([[advantage-tokens-design]]): DONE, PASSED 12-14 (main fa4171c to 98e4aa0,
    [[advantage-tokens-build]]); PC free from 01:25Z 12-14. NEXT on the PC: #88 B1.
13. Routine blows #88 (two builds; briefs/blows-by-code.md): Build 1 DONE, PASSED 12-13 ET (main ba3b2d5 to
    5ed24f7, [[blows-build]]); both switches on `code`; PC free from 02:40Z 12-14. NEXT on the PC: #90 B1.
    Build 2 not started.
14. Automation items ([[automation-items-design]]): tests by code #90 B1 DONE, PASSED 12-14 (main 08d4ae5 to
    051a411, [[tests-by-code-build]]); Psychology #91 DONE, PASSED 12-14 (main 309a0dd to 7c935c2,
    [[psychology-build]]); spend reminders #99 B2 DONE, PASSED 12-14 (main a1830ec to 838a1d8,
    [[spend-reminders-b2-build]]); PC free from 07:30Z 12-14. Guide room #108 B1 DONE, PASSED 12-14 (main b3b673a + 959b0b6,
    [[guide-room-build]]); PC free from 09:20Z 12-14. #108 B2 DONE, PASSED 12-15 (main 09aa405 to 4265d3d; Dustin "Pass it, file the
    slips"); PC free from 07:30Z 12-15. Rules button #109 DONE, PASSED 12-15 (main 550a5d1 to 452c765,
    [[rules-button-build]]); PC free from 18:00Z 12-15. Magic #93 B1 DONE, PASSED 12-15 (main e0e3c17 to bc7b829, [[magic-build]]); PC free
    from about 20:30Z 12-15. NEXT on the PC: blows #88 B2. Was: **guide room #108 B1** (Dustin
    12-14 2:36 AM ET "recc": right after #99 B2, AHEAD of magic #93; runs alone on the guide; then its B2;
    briefs/guide-room.md, [[guide-room-design]]), then **rules question button #109** (Dustin 12-14 2:41 AM ET,
    decision card "After guide room, before magic"; one build, briefs/rules-button.md, shares panel.js and
    bridge.py, not the guide; [[rules-button-design]]), then magic #93 B1. In this order:
    tests by code #90 B1, Psychology #91, spend
    reminders #99 B2, guide room #108 B1 then B2, rules button #109, magic #93 B1, magic #93 B2 (a player's caster, placed 12-04: right after B1), Corruption
    #92 (needs #82 B1), disease and healing #94 B1 then B2, tests by code #90 B2, shopping #95.
15. Rolled character for recurring NPCs #96: DONE, PASSED 12-16 (main 0342f40 to b9c62ba; [[npc-quirks-build]]);
    #96 closed; PC free from 06:25Z 12-16 (the #110 thread has a 2-minute recheck owed once Dustin's Gamemaster
    window is in). The card route `rolled:` (rolled.py) is on main for #98. NEXT (Dustin 12-16 "go on the next
    builds"): nemesis #98, then loot #102, then mounts #111.
16. Nemesis traits #98: Build 1 DONE, PASSED 12-16 (main 51750e8 to 631e719; [[nemesis-traits-build]]); PC free
    from 07:40Z 12-16. Build 2 (Fortune by line) DONE, PASSED 12-16 (main 10474a6 + f8df89f); #98 closed; PC free
    from 08:35Z 12-16 (the MAGI #112 thread told: its PC test is next). NEXT build: loot #102.
17. Looted gear condition #102 (12-04 11:07 PM, "recc": at the end): one build; briefs/loot-condition.md; shares
    dm-helper.js and the guide ([[loot-condition-design]]). DONE, PASSED 12-16 (run 4 at 8e21be8; main 408ecb9 to
    8e21be8; [[loot-condition-build]]); #102 closed; PC free from ~18:55Z 12-16. NEXT build: mounts #111 B1.
18. (moved: #103 was here at the END until Dustin placed it 12-08; it is now 9c-fix above.)
19. Local AI DM #104 (Dustin 12-10 "recc"; briefs/local-ai-dm.md, [[local-dm-offload-design]]): **Build 1 (memory
    test + model trial) touches no shared file and runs as soon as the PC is free**, once he has answered the
    candidates card and run the memory test; Builds 2 to 5 at the END, in order (library, rolls/nudges/watches,
    notes + handover note, remaining helpers); Build 6 is gated and needs its own design round first.

20. Mounts and skycraft #111 (Dustin 12-15 9:11 PM ET, "recc": three builds at the END, in order; brief
    briefs/mounts.md, [[mounts-design]]): B1 owning a mount (shares stack.js, placement.js, scene-maker.js, food.js,
    shop.js, panel.js, dm-helper.js, the guide); B2 mounted fights + NPC riders (combat.js, fight.js, engaged.js,
    advantage.js, psych.js, tests.js, the #110 guard); B3 skycraft (lights.js, ranges, shop.js). B1 DONE, PASSED
    12-17 (run 3 at b7b0ba9; main c5e53b0 to b7b0ba9; also touched mount.js, mount-engine.js, do.js, hands-engine.js,
    sandbox.js, pages.py, do_lines.py; [[mounts-build]]); PC free from ~09:05Z 12-17. B2 DONE, PASSED 12-19 (run 10 at 1be8b65, sandbox check
    203/203 at 47b02a8; main 585503f to 47b02a8; [[mounts-b2-build]]); PC free from ~05:40Z 12-19. B3 (skycraft) DONE, PASSED 12-19 (run 3 at
    d838c39; main 1d1b22c, 96027ce, d838c39; [[mounts-b3-build]]); #111 CLOSED; PC free from ~20:15Z 12-19, world
    cards B1 thread told.

**Designed or owed, NOT queued (Dustin places them):** carts, wagons, coaches and boats as driven vehicles (later
idea from #111's design, 12-15; EiS Companion has the sheets and rules); #40 three things to watch at the next sandbox night; #43
his look at 25 "not sure" music tracks; #45 branching timeline (brief ready); #59 his look at the effects; #79
future fight test; #84 walk-in still playing in the Gamemaster window (needs-triage); a real fight still owed for
the fight desk (#33) and the hidden-window fix (#52); #107 (wound spend left roll penalties on; Dustin picked it 12-19 "3"): DONE, PASSED 12-19 (main 06f91d9 +
a1c76c8, test d20bb84); #107 closed; PC free from ~19:30Z 12-19, guide cleanup #27 thread told ([[spend-reminders-b2-build]]);
#110 (Dustin 12-15 "file the slips"): built, PASSED 12-15, closed 12-16 ([[rule-zero-slips-build]]); its leftovers from night 2354 are item 31 (c) ([[rule-zero-check-gaps-build]]);
#118 (Dustin 12-19 "Fill those", filed, not placed): skycraft PC test findings: a Dwarfs vehicle shot at counts Tiny (-30), `> Attack:` bows rolled on WS, no Steam Gun on the gyrocopter sheet ([[mounts-b3-build]]).
#133 (Dustin 12-23 "file as issue"; started 12-25 on "Swarm it"): turn sheets say "Engaged with: nobody" after melee blows: DONE, PASSED 12-25, main 05308be8, his card "Yes, in its turn"; both PC runs 19/19, without and with his Gamemaster window; #133 CLOSED; PC back to river boats #131 B3 from ~23:25Z 12-25 ([[turn-sheet-engaged-build]]).
#134 (found by #133; started 12-25 on Dustin's "work on something"): a token boxed in by painted furniture: DONE, PASSED 12-25 ET at b11e5f4c, main 27d1ad4b to 9adc48dc, his card "Yes, in its turn"; #134 CLOSED; PC free from ~01:00Z 12-26, the MAGI vote #113 thread told: its practice night ([[boxed-in-build]]).
#135 (a press lost while a Gamemaster window loads; started 12-26 on Dustin's "swarm"): DONE, PASSED 12-26, main 1e947a5c + test fix c11f885f, his card "Yes, in its turn"; #135 CLOSED; PC free from ~05:40Z 12-26, #137's thread told, then review item 23, then the campaign rehearsal ([[table-window-build]]).
#137 (the table told when the DM stops; review item 12, started 12-26 on Dustin's "sawrm it"): DONE, PASSED 12-26 (PC run 2 at 889dd84; main d57c150 + 889dd84; his card "Yes, in its turn"); #137 CLOSED; PC free from ~05:45Z 12-26, the review thread's item 23 told, then the campaign rehearsal ([[dm-stopped-build]]).
Campaign rehearsal (review item 13, started 12-26 on Dustin's "sawrm it"): a test, no game file; scripts on main f3635a1; PC run on his card, after sailing's map half, the MAGI practice night and #135 ([[campaign-rehearsal-build]]).
#138 (the MAGI practice night's slips; started 12-26 on Dustin's "get to work swarm it"): PC step PASSED 12-26 (main 7cc49a7 + test fix 2a96ab2; his card "Yes, now, before the practice fight"); #138 open until a practice night shows the stand-ins' hands (death-fate, asked of the practice fight night); PC free from ~23:30Z 12-26: river boats' 5 minutes of pictures, then the rehearsal fixes #139-#143, then the practice fight night ([[die-another-day-build]]).

**Finished issues CLOSED 12-15 (Dustin "close the finished builds"):** 32 built-and-passed issues closed as
completed, no comment: #2, #20, #22, #24, #25, #27, #28, #30, #31, #37, #38 (music B2 was built in the four small
fixes 11-27), #50, #53-#56, #75-#77, #81, #83, #86, #87, #89, #91, #97, #99, #101, #103, #105, #106, #108. Threads
should close a spec when its last build passes (Claude's practice, not his rule). Left open: maps #3/#60 and their tickets, owed checks (#40, #43, #59,
#79), partly built specs (#82, #85, #88, #90, #100, #104), unbuilt ones. Of the early specs only #45 is unbuilt.
Branches with real unmerged work: magic #93 B1 (4yp37w), nemesis #98 (27ndmg), rolled NPC #96 (fqixtu), healing
#94 B1 stub (c4nsmu). **NEW ORDER, Dustin 12-15 4:15 AM ET (card "Yes, all three in order", don't re-ask):** after rules button #109:
magic #93 B1 (finish), then blows #88 B2 (sheet-rolled attack kept), then Rule Zero slips #110 (short design, then a
small fix). Offered next if room: Corruption #92 or shopping #95. Corruption #92 DONE, PASSED 12-15 (main 8d2436b + test fix
772d447; [[corruption-build]]); #92 closed; PC free from ~21:40Z 12-15 for shopping #95. Shopping #95 DONE, PASSED 12-15 (main 1a02029 to d33b017,
brief 2ac60da; [[shopping-build]]); #95 closed; PC free from ~22:00Z 12-15 for tests by code #90 B2 (its thread told). Tests by code #90 B2 DONE, PASSED 12-15 (run 4 at
80c81fe; main a138592 to 80c81fe; [[tests-by-code-b2-build]]); #90 closed; PC free from ~22:15Z 12-15. Held for now (my picks, he agreed on the card):
magic B2 (no PC caster), #94, #45, #96, #98. Blows #88 B2 DONE, PASSED 12-15 (main ec5fd8e, brief 46ae81b; [[blows-build]]); #88 closed; PC free from ~20:05Z 12-15 for #110. #110 is owned by its own design
thread "Design a fix for the DM's Rule Zero slips": DONE, PC step PASSED 12-15 (main 9ce3af4 to bfa4794, on
Dustin's "Yes, run them now" 19:16 UTC; [[rule-zero-slips-build]]); PC free from ~21:00Z 12-15 for Corruption #92.
Disease and healing #94 B1 DONE, PASSED 12-15 ET (main 17f3e74 to d599bb7; [[disease-healing-build]]); its B2 DONE, PASSED 12-15 ET (main c10d03f to
1e6b7c1); PC free from 02:55Z 12-16; its poison piece DONE, PASSED 12-16 (main 7c12d8a to a9acbf1); #94 closed; PC free from 04:40Z 12-16.
#110 stays open for brief check 7: one practice night, which needs Dustin's Gamemaster window (tonight).

Related: [[sandbox-design]], [[pc-step]]
21. MAGI names #112 (Dustin 12-16 1:05 AM ET, "recc": the NEXT FREE build slot; brief magi-names.md READY, [[magi-design]]): Build 1 = Check Malus MAGI row + mind names on rows, usage report names, CONTEXT.md glossary; shares only check_malus.py, so it can be coded beside #98 and PC-tested in its turn. B1 DONE, PASSED 12-16 (main 8de5062 + test a05d9c3; [[magi-build]]); PC free from ~08:55Z 12-16; Build 2 (item 31 (f); the bridge writes panel\logs\magi.json for the "MAGI system" board artifact) DONE, PASSED 12-23 first run (main 28ff36fa, tested at 54dc2add; his card "Yes, in its turn"); #112 CLOSED; PC free from ~19:38Z 12-23, fight desk #130 thread told, then branching timeline #45.
22. World cards and scene summaries #114 (Dustin 12-17 3:27 AM ET, "recc" to all 15: at the END, after mounts #111 B3;
    brief briefs/world-cards.md READY, [[world-cards-design]]): B1 world cards to the DM + scene summaries + the
    scribe's head (notes.py, refresh.py, scribe.py, bridge.py, the guide); B2 players' "What we know" journal, the log's
    Places/rulings onto cards, NPC "How they talk", the Tone line (bridge.py, panel.js, npc_cards.py, campaign-log.md);
    B3 matching by meaning (fastembed install on the PC; bridge.py). In that order; B2 and B3 need B1.
    B1 DONE, PASSED 12-19 (run 2 evening + run 4 quiz 10/10 at a8ff345; main 07c52c7 to a8ff345, brief 12907be;
    [[world-cards-build]]); #114 open for B2, B3 (not started). PC free from ~20:30Z 12-19: guide room B4 thread told
    (it tells practice players Build 4 after its ~20-min step).
    B2 DONE, PASSED 12-20 first run (main 83890ed + 4d359e4, tested at 7025b2a; 37 PASS 0 FAIL; his card "Yes, in its
    turn"; [[world-cards-b2-build]]); #114 open for B3 (matching by meaning, not started). PC free from ~02:40Z 12-20.
    B3 DONE, PASSED 12-20 first run (main 8c7cffa to 69d490b, brief 56899d1; 15/20, threshold 0.56; his card "Yes,
    run it now"); #114 CLOSED. PC free from ~04:30Z 12-20, #123 Surprise fix thread told ([[world-cards-b3-build]]).
23. Combat move limit #115 (Dustin 12-17 3:37 AM ET asked for it; 4:26 AM ET card "Yes, test it now"; brief
    briefs/combat-move-limit.md, [[combat-move-limit]]): one build. DONE, PASSED 12-17 (run 2 at 45f32c3; main
    7bf06c2 to 71197d1); #115 closed; PC free from ~13:50Z 12-17. Its PC step also fixed a Stunned NPC's move (it
    was cut twice, npc.js actorFacts).
24. Practice players #100 Build 3 (practice scenes, taste cards, tick box; item 9c's next build, started by auto-chain
    12-17): DONE, PASSED 12-18 ET (PC pass 3 at c34e8db; main e38a039 to c34e8db; his card "Yes, in its turn";
    [[practice-scenes-build]]); #100 open for Build 4 (tutorial playthrough, not started; its blocker #101 is done);
    PC free from ~03:55Z 12-19.
25. Practice players #100 Build 4 (tutorial playthrough; coordinator started it 12-19 on "work on some stuff"):
    on main at 532e4f2; PC test RUN 12-19 ~20:40-21:25Z: all but 3 checks passed, the 3 a test misread (CRLF), fixed
    on main a17b6c7 + 4bf41e0; DONE, PASSED (his card "Pass it" 12-20 00:24Z); #100 CLOSED. PC free from ~21:25Z 12-19,
    the #79 group fight test thread told ([[practice-tutorial-build]]).
26. Future fight test #79 (a TEST, no game file; Dustin picked it 12-19, thread "Run the group fight test"): scripts on
    main at 4ef014e, brief briefs/fight-rules-test.md; his card "Yes, in its turn" (12-19 18:05Z). RAN 12-19, three PC
    runs (last at c2c113a); test-table-rules 37/37, engaged 103/104. Fix issues filed, NOT placed: #119 misfires, #120
    scatter, #121 Blast/Incendiary, #122 two-weapon, #123 Surprise slips in fight.js (small), #124 guide on a Surprised
    PC's Turn, #125 Engaged P2 ([[future-fight-rules-test]]). PC free from ~22:10Z 12-19, MAGI names thread told.
27. Guide room #108 Build 3, the brief's "Next to move" list (Dustin 12-19 2:03 AM ET "clean up the guide"; the brief
    puts such a build "at the front" of the queue): DONE, PASSED 12-19 (main 85ae649, test fix a0ee0b7); PC free from
    ~19:00Z 12-19, #116 thread told ([[guide-room-b3-build]]).
29. Tightened-English rewrite of the DM guide (Dustin 12-19 1:56 PM ET "Recc" x7; brief guide-tightening.md): coded
    now on its own branch, merged and PC-tested AFTER #116, mounts B3 and world cards B1 land ([[guide-tightening-design]]).
    First pass on branch claude/project-thread-vzx3zx (6b2c385a): only 2%; PARKED (Dustin's card 19:44Z "Move more to
    look-ups"). In its place guide room #108 Build 4 (second move list; Dustin's card "Right after world cards"): DONE,
    PASSED 12-19 (main 6c7eb1bf, brief decf6fb6; guide 119,510, cap 128,000; [[guide-room-b4-build]]); PC free from
    ~20:50Z 12-19, #25 tutorial playthrough thread told.
30. Spotlight reminder sooner (Dustin 12-19 "as suggested", via the coordinator; brief spotlight-sooner.md): 45 then
    30 min (was 90/45). On his card "Yes, in its turn" (12-20 00:24Z): on main 1f9308b, test fix 9f0947f. PC step two
    passes ~00:27-00:50Z: the reminder at 46 min PASSED both; pass 2's one FAIL = the judge on the DM's "do you aim
    scenes?" wording (not this build's code). DONE, PASSED (his card "Pass it" 12-20 02:15Z). The DM's "do you aim
    scenes?" wording slip is kept, NOT queued, NOT filed. PC free from ~00:50Z 12-20, world cards B2 thread told
    ([[spotlight-sooner-build]]).
31. Dustin 12-20 ~02:33Z "1 2": world cards #114 B3 started, then #123 Surprise fix. 02:45Z "start 119 122 124 125": threads started; PC order B3, #123, #119, #122, #124, #125; #125 waits for a slot under the cap of 5 (coordinator must message it when one frees). #120, #121 still unplaced. 12-20 05:17Z Dustin "add everything" (to my list): QUEUE ORDER after the fight fixes, my order, cap 5 running: (a) #120+#121 one thread, (b) skycraft slips #118, (c) #110 practice-check gaps, (d) file + fix the DM wording slips ("Nothing in my notes" with world cards B3; spotlight-rotation hint), (e) magic #93 B2, (f) MAGI #112 B2, (g) MAGI vote #113 DONE, PASSED 12-25 (main 624c097 to e8e98dc; his cards "Sonnet in the seat, votes only" and "Pass it, I'll watch a vote myself"; sandbox on, campaign OFF until his word; #113 CLOSED; its stand-in fix #136 closed, night slips #138 filed, NOT placed; PC free from ~03:25Z 12-26, sailing's map half told; [[magi-vote-build]]), (h) branching timeline #45 (both builds DONE, PASSED 12-23 first run, 34/34 at eae83f72; main bece692; his card "Yes, in its turn" 19:32Z; #45 CLOSED; PC free from ~20:10Z 12-23, Rule Zero check #127 push 2's thread told; [[branching-timeline-build]]), (i) driven vehicles #131 (brief driven-vehicles.md, three builds in order: B1 land DONE, PASSED 12-24 on run 6 at 1099371c, main d333667e to 1099371c, his card "Yes, in its turn"; PC free from ~05:25Z 12-24, sailing #132 thread told; B2 fights and crashes DONE, PASSED 12-25 at 38560bd5, main 1077588b to 38560bd5, his "Yes to all" 17:41Z, Sandbox check 216 green 12-26 00:41Z; PC free from ~20:20Z 12-25, MAGI vote #113 thread told ([[vehicles-b2-build]]); B3 river boats DONE, PASSED 12-25 at bc35767, main 33cbad8 to bc35767, his card "Yes, in its turn"; #131 CLOSED 12-26; PC free from ~00:40Z 12-26, B2's thread told: its Sandbox check, then #134 on his yes, then the MAGI practice night ([[vehicles-b3-build]]); [[vehicles-b1-build]], [[vehicles-design]]), then at the very END sailing #132 (Dustin 12-23 "a whole other build"; brief sailing.md; Dustin 12-23 "Start the ship build": B1 small boats and B2 big ships DONE, PASSED 12-24, main 3cea954e to 698a3652 + fight fix 1ed3ca15, his card "Yes, in their turn"; its map half DONE, PASSED 12-26, main ea2d2906 to a31f32e1, his card "Yes, in its turn", #132 CLOSED, PC free from ~04:30Z 12-26, the off-C: thread told, then #135; PC free from ~06:40Z 12-24, the carts' pictures thread told; [[sailing-build]]), (j) local AI DM #104 B1-6 STAYS on hold until he has a new hard drive (his words 12-23, [[local-ai-dm-build]]). World cards #114 closed.
    #119 misfires DONE, PASSED 12-20 (main 83f9d81 + bd8f9db; his card "Yes, run it now"); #119 CLOSED; PC free from
    ~05:30Z 12-20, #122 thread told ([[misfire-build]]).
    #124 Surprise guide DONE, PASSED 12-20 (main 3aa2848 to d1e9d4c; PC step 4 passes ~05:45-06:40Z; his card "Pass
    it" 06:22Z); #124 CLOSED. PC was handed to #125 at ~05:55Z ([[surprise-guide-build]]).
    #122 two-weapon DONE, PASSED 12-20 first run (main 6db9221 + ef659dd; his "yes" 05:16Z); #122 CLOSED; PC free from
    ~05:40Z 12-20, #124 thread told ([[two-weapon-build]]).
    #125 Engaged P2 DONE, PASSED 12-20 (main 1819a81; his card "Yes, in its turn"; test-engaged 104/104, table rules
    37/37); #125 CLOSED. PC free from ~06:05Z 12-20, (a) #120+#121 thread told ([[engaged-p2-fix-build]]).
    (a) #120 scatter + #121 Blast DONE, PASSED 12-20 (main 20bde80 + test fix 74c2d36; his card "Yes, run it now"
    06:22Z; part t 37/37, m 63/63, table rules 37/37); #120 CLOSED. "Only Ablaze, by the book" fix DONE,
    PASSED 12-23 first run (main c646cbe; parts tmdr 116/116, table rules 37/37); #121 CLOSED; PC free from ~05:55Z
    12-23, (c) #110 check gaps thread told ([[scatter-blast-build]]).
    (b) #118 skycraft slips DONE, PASSED 12-23 (main 87b69c9, 66c4241, 55395b3; his card "Yes, run it now"); #118 CLOSED;
    PC free from ~05:40Z 12-23, (a)'s #121 Incendiary thread told ([[skycraft-slips-build]]). #129 (a melee hit on a
    vehicle; Dustin 12-23 08:42Z "fix it next") DONE, PASSED 12-23 (run 3 at cb6e41f2, 77/77; main 4e2a00c5 to cb6e41f2; his
    card "Yes, in its turn"); #129 CLOSED; PC free from ~10:52Z 12-23 but for the Rule Zero trial ([[vehicle-blow-build]]).
    Driven vehicles #131 has what it needed first.
    (c) #110 check gaps DONE, PASSED 12-23 first run (main acd4dff; his card "Yes, in its turn"); PC free from ~05:55Z
    12-23, (d) #126 thread told. Its bare-hands piece DONE, PASSED 12-23 first run (main 3c729b2, taken between (e)'s
    runs); PC back to (e) from ~06:35Z ([[rule-zero-check-gaps-build]]).
    (d) DM wording slips #126 DONE, PASSED 12-23 (run 2 at 287c478; main 8480068 + 287c478; his card "Yes, in its
    turn"); #126 CLOSED; PC free from ~06:05Z 12-23, (e) magic 2a thread told ([[wording-slips-build]]).
    (e) magic #93 B2 step 2a (a player's spells) DONE, PASSED 12-23 (run 3 at 4d5d077, 54/54; main 58188e2 to 9b181cb;
    his "yes" 12-20 08:03Z); PC free from ~07:50Z 12-23, (e2)'s thread told ([[magic-pc-casting-build]]). Step 2b
    (prayers, Sin, dispelling) DONE, PASSED 12-23 (run 2 at 2f9d7bd1, 150/150; his card "Yes, in its turn" 08:42Z);
    #93 CLOSED; PC free from ~10:00Z 12-23, #129 vehicle fix thread told ([[magic-praying-build]]).
    (e2) split bridge.py and fight.js by job #128 (Dustin 12-23 "work on 1, 2, 6, 8"; brief split-bridge-and-fight.md):
    DONE, PASSED 12-23 first run (main 79f96af8 to 247b30f3; his card "Yes, in its turn" 08:42Z); #128 CLOSED; PC free
    from ~09:40Z 12-23: the review thread's 5-minute backup step, then magic 2b (his card 08:42Z), then (e3)'s trial;
    all three told. #130 (the fight desk started at 39K, limit 30K) DONE, PASSED 12-23 (run 2 at 82f5ce54, starts
    24.1K to 26.2K; main 0a6c02f4 + 82f5ce54; his card "Yes, in its turn" 19:32Z); #130 CLOSED; PC free from ~20:10Z
    12-23, branching timeline #45 thread told ([[fight-desk-start-build]]).
    (e3) Rule Zero check on the DM's words #127 (brief rule-zero-check.md): his card 12-23 08:42Z "Trial next, the rest
    after the split". Push 1 + the trial DONE 12-23 (main 0ead909). Push 2 (the bridge) DONE, PASSED 12-23 first run (main 0d3a7ad; his card
    "Yes, in its turn" 19:34Z); practice night and wrong-cut fix PASSED 12-25 (main 80c6800), both switches on `cut`; #127
    CLOSED; PC free from ~05:35Z 12-25 ([[rule-zero-check-build]]).
28. 12-18 practice slips #116 (Dustin 12-19 "1"; brief practice-slips-dec18.md): one build. DONE, PASSED 12-19 (pass 2
    at 5a3b2ac; main 503a001, a7cdeac, 5a3b2ac); #116 closed; PC free from ~19:25Z 12-19, mounts B3 (skycraft) thread
    told ([[practice-slips-dec18]]).
32. Airship journeys #148 (Dustin 12-27 8:34 PM ET, "recc" to all 14: two builds at the END, in order; brief
    briefs/airship-journeys.md READY, [[airship-journeys-design]]): B1 journeys (wind, fins or steam, coal by weight and
    height, gales, Criticals by part; new air.js + air-engine.js; shares dm-helper.js, sky.js, tests.js, the guide parts);
    B2 air fights (fight-vehicle.js, fight-blast.js, round-end.js, do.js, vehicle-wreck.js). NOT started. Needs first: the
    airship deck plan from the thread "Build driven vehicles Build 3 (river boats)" on main; until then stay out of
    ship-token.js, vehicle.js, boat.js, mount.js, scene-maker.js, map-catalogue.json.
