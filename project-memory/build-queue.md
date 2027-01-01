---
name: build-queue
description: The build queue's rules, what waits on the PC, what is still to build and what is not placed (open items only; cut 2026-12-28, finished builds are in build-queue-history.md)
metadata:
  type: project
---

Keep this file to OPEN items. When a build passes, move its line to [[build-queue-history]] (one line) and put the detail in its build file.

**Rules (Dustin's, don't re-ask):**
- AUTO-CHAIN (12-08 1:28 AM ET, "start some builds automatically... keep it moving"): when a build PASSES, the coordinator starts the next queued build at once; only real questions and approvals wait for him.
- Dustin places every build; one he did not place goes at the END.
- 5 builds running at a time (12-15, kept 12-19); coded in the cloud on their own branches; his yes before each PC test; PC tests and merges to main one at a time, in queue order.
- One build at a time on the shared files (panel.js, combat.js, scene-maker.js, dm-helper.js, do.json, dm-kit/CLAUDE.md; bridge.py, bridge_routes.py, fight.js, fight-table.js). Two builds may run at once on different other parts of the bridge and the fights (bridge_*.py, fight-*.js; split 12-23, #128). Each brief (`project-files/briefs/`) says what its build shares.
- PC steps need Foundry open and no player in the game. A thread that frees the PC tells the next thread in line.
- Threads close a spec issue when its last build passes (Claude's practice, not his rule).

**The PC is out until about 12-30 (power).** Cloud-only work meanwhile: [[outage-work-plan]]. Builds that touch game files stay on their branches until a PC test can follow.

**THE PC LINE (coordinator's order, 12-30 2:02 AM ET; it replaces "at the END" and any other place named further down).** One at a time;
each test on his card or his yes; whoever is off the PC messages the NEXT thread here and takes its own line out. Paused while Dustin
plays a game on the PC; it resumes only on his word.
(Not paused: Dustin 12-30 11:45 PM ET, "done playing"; the Areas B1 thread was told.)
(Spell effects #180 PASSED and left the PC 12-30 about 10:40 PM ET; it told the Areas B1 thread. On main: effects.js, effects-data.js, spell-looks.js, which #178 B3 and #174 B2 change next.)
4. Airship fights B2, branch 6gauve: `cmsg_01KARzM13gEMfH6PzGapfBBV44CFqAw9ZpnAcsJYFkA3ZH` ([[airship-journeys-build]]); told the PC is free 12-30 4:50 AM ET, when B1 passed
(Line 5, one window as a player #168, PASSED and left the PC 12-31 about 2:25 AM ET; it told line 15 the PC is free. On main: table.js, panel.js, combat.js, practice.js, pick.js, soundscape.js, the bridge. "Background sounds" is ON again. Every PC test needs Foundry OPEN at the login page with nobody logged in: his Gamemaster window is Foundry itself and its server, never ask him to close it.)
(Line 7, the practice night's fight slips, PASSED and left the PC 12-30 7:58 AM ET; it told the Areas B1 thread the PC is free. All it merged is on main: a branch that touches fight-*.js, panel.js, sick*.js or the bridge meets it there.)
(Line 8, the packed bags, PASSED and left the PC 12-30 8:04 AM ET; it told the Areas B1 thread the PC is free.)
9. Small fixes, branch y6b8rt: `cmsg_01KARzM13gEMfH6PzGapfBBV2nchKcFGb69U8PwxieMJRQ` ([[small-fixes-outage-build]])
10. Bridge and records bug fixes, branch 4udw59: `cmsg_01KARzM13gEMfH6PzGapfBBVEevLsNgwTQjHeSPM6xwjNi` ([[bug-hunt-bridge-records]])
(Line 11, the fight and vehicle bug fixes #150-#152, #161-#163, PASSED and left the PC 12-30 9:25 AM ET; it told the Areas B1 thread the PC is free. All six are on main: a branch that touches gate.py, do_lines.py, awards.py, vehicle-own.js, tests.js, tests-engine.js, panel.js or ship-engine.js meets them there.)
12. Rules audit slips #153 to #159, branch cfm96h: `cmsg_01KARzM13gEMfH6PzGapfBBVBq7Hq3xzLGqQSSPyT4nBeM` ([[rules-slips-build]])
(Line 13, the second practice night, PLAYED and left the PC 12-30 9:48 PM ET; it told the Areas B1 thread the PC is free. What broke is filed, #194 to #204.)
(Line 14, Background sounds B1 with the WFRP4e Sounds pack, PASSED and left the PC 12-30 about 11:05 AM ET; it told the Areas B1 thread the PC is free. All of it is on main; the world setting "Background sounds" is ON: a silent PC test turns it off with `test-beds.mjs --switch off` and back on after.)
(Line 15, the language in the bubbles #185 with the calendar fix #205 and the look at #186, PASSED and left the PC 12-31 2:41 AM ET; it told line 19 the PC is free. On main: bubbles.js, timeline.json. "Background sounds" is OFF: the last test of the night switches it back on.)
(Line 22, summoning spells #176, PASSED and left the PC 12-31 about 5:10 AM ET. **THE PC IS FREE**: no line had a yes then (12, 20, 21 wait for his cards, 16 and 18 for his word on their downloads). Whichever yes comes first takes the PC and says so here; line 20 goes first if two are in. On main: fight-*.js, group-turn.js, summon*.js, magic*.js, do.js, do_lines.py, pages.py, hands*.js, hand.js, npc.js, move-limit*.js, mount*.js, psych*.js, combat.js, scene-maker.js: 12, 20 and 21 merge main in again before their test. Both sound switches are still OFF: the last test of the night runs `test-beds.mjs --switch on` AND `test-fight-sounds.mjs --switch on`.)

**Still to build:**
- Airship journeys #148 (Dustin 12-27 8:34 PM ET, "recc" to all 14: two builds at the END, in order; brief briefs/airship-journeys.md READY, [[airship-journeys-design]]): B1 journeys (wind, fins or steam, coal by weight and height, gales, Criticals by part; new air.js + air-engine.js; shares dm-helper.js, sky.js, tests.js, the guide parts), started in the cloud 12-27; B2 air fights (fight-vehicle.js, fight-blast.js, round-end.js, do.js, vehicle-wreck.js). Needs first: the airship deck plan from the thread "Build driven vehicles Build 3 (river boats)" on main; until then stay out of ship-token.js, vehicle.js, boat.js, mount.js, scene-maker.js, map-catalogue.json.
- Background sounds #174 (Dustin 12-30 "recc" to the last seven of eight; brief briefs/background-sounds.md READY, [[background-sounds-design]]): three builds. B1 LIVE, PASSED 12-30 (thread `cmsg_01KARzM13gEMfH6PzGapfBBVDB1Yov7cBgdDfX9pade6KC`). B2 (fight sounds from the pack; effects.js, effects-data.js) and B3 (spot sounds; scene-maker.js, lights.js) follow, each at the END ([[background-sounds-build]]).
- The outage list's items 2 to 12, as he picks them ([[outage-work-plan]]).
- What the second practice night broke, #194 to #204 (Dustin 12-30 10:01 PM ET, card "All of it, at the end of the queue"; one or two builds, his yes before each PC test; [[practice-fight-night-build]]): at the END. NOT STARTED, no brief yet: each issue holds what was seen, the code's reason and what is wanted. The fights (#194 to #200, most of #203) share hands.js, fight-*.js, combat.js, blast-engine.js, blows-engine.js, two-weapon-engine.js with #178 B2, #179 and cfm96h, so they start once those are on main; #198 first reads the world's Oops! table on the PC; #200 has one question for him (what becomes of a second attack rolled from the sheet). The DM's words and the practice night (#201, #202, #204; bridge_reader.py, working_notes.py, practice.py) share nothing with them and can start any time.
- **The 12-30 ideas, eight builds at the END, in this order** (Dustin 1-1 3:35 AM ET, "recc" to all 14 questions; [[ideas-design]]; briefs READY in briefs/, issues `ready-for-agent`; his yes before each PC test; each merges main in before its test, since lines 12, 20 and 21 touch tests.js, sick.js, rule_zero.py, scene-maker.js):
  1. Holy days #191 (holy-days.md; world*.js, timeline.json): no shared file, can start at once.
  2. Drunk mode #182 (drunk-mode.md; shared: dm-helper.js, do.json, the guide; also do.js, tests.js, effects.js).
  3. Ruins that show their age #190 (places-that-age.md Build 1; shared: scene-maker.js; also scene-maker-dungeon.js).
  4. Battlefields that remember #189 (the same brief, Build 2; shared: scene-maker.js): only when 3 has PASSED.
  5. Slow mail #183 (slow-mail.md; shared: dm-helper.js, do.json, panel.js, the guide): after 2.
  6. Scars that show #181 (scars-that-show.md; no shared file; sick.js, fallen.js, sandbox.js).
  7. Corruption whispers #187 (corruption-whispers.md; shared: bridge.py at most; corruption.js, whispers.js, rule_zero.py).
  8. Bad maps #188 (bad-maps.md; shared: scene-maker.js; travel*.js, handouts.js): after 4; starts with a trial on one map, its switch stays OFF until he has looked.
  By their files 1, 2, 3, 6 and 7 can be coded in the cloud side by side; the PC tests keep the order.
- Local AI DM #104 (Dustin 12-10 "recc"; briefs/local-ai-dm.md, [[local-dm-offload-design]]): ALL ON HOLD since 12-23 ("until i get a hard drive"). When it comes back: Build 1 (memory test + model trial) touches no shared file and runs as soon as the PC is free; Builds 2 to 5 at the END, in order (library, rolls/nudges/watches, notes + handover note, remaining helpers); Build 6 is gated and needs its own design round first ([[local-ai-dm-build]]).

**Parked:** tightened English rewrite of the guide #117 (first pass only 2%; his card 12-19 "Move more to look-ups"; branch claude/project-thread-vzx3zx, [[guide-tightening-design]]). The DM's clerk #58 (his card 12-30 "Set aside, count again in the campaign": look-ups are 0.2% of the DM's usage; recount after the first few campaign nights, within 30 days of them; [[dm-clerk-build]]).

**Owed or filed, NOT placed (Dustin places them):**
- #149 Malus did not open at its first real sign-in (needs-triage; on the outage list as item 6).
- #84 a walk-in still playing in the Gamemaster window (needs-triage; `tokenMid` is on the outage list's item 4).
- #169 to #173, the practice fight night's faults of 12-29 (a late Fortune reroll, a sheet attack at no target, an undone wound's infection test, the DM's notes told to the table, five small ones; [[practice-fight-night-build]]).
- #175 the live Rule Zero check cuts the DM's answer when it retells what a PC did in an old session (needs-triage; found by the memory test 12-30, [[memory-test-build]]).
- #177 old facts: 1 to 3 small details the record does not carry still slip into 20 of the DM's answers (needs-triage; the memory fix is LIVE and DONE, his card 12-30 "Done, keep #177 for later"; ways on are in the issue; [[memory-test-build]]).
- His own looks: #40 three things at the next sandbox night; #43 the 25 "not sure" music tracks; #59 the fight effects; a real fight for the fight desk #33 and the hidden-window fix #52; a look at a sandbox night for most builds since 12-04 (each build file says what).
- The DM's "do you aim scenes?" wording slip: kept, NOT queued, NOT filed.
- Ideas and maps: map #60; tickets #10, #14, #15, #16, #18 (the four memory tickets set aside 12-26; their map #3 closed 12-30).

Related: [[sandbox-design]], [[pc-step]], [[build-queue-history]]
