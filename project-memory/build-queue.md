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

**Waiting on the PC, in this order (each PC test on his card or his yes):**
1. (Campaign rehearsal slips #145 to #147: DONE, PASSED 12-30, closed; [[campaign-rehearsal-build]].)
2. (Practice fight night, review item 14: PLAYED 12-29; its issues #169 to #173 are below, not placed; [[practice-fight-night-build]].)
3. Memory test over 100 sessions (map #3, #17): the test kit is on main, not yet run; the fix is coded on its branch, not on main; after 1 and 2 ([[memory-test-design]]).
4. Encumbrance NaN fix (Dustin 12-27 "fix that"): ready on its branch, a 10-minute PC step after the practice fights ([[encumbrance-nan-fix]]).
5. Background sounds: the WFRP4e Sounds pack goes onto the PC when power is back ([[background-sounds-design]]).
6. Ship pictures and a deck map for every ship (river boats thread `cmsg_01KARzM13gEMfH6PzGapfBBVVw89ninY2HvNJHsw2WiNYX`, his "Yes, save the ship pictures and move them to B"): on branch claude/project-thread-8stt0v, about 40 minutes, no Gamemaster window needed; after the #149 sign-in fix and the small fixes, right before the airship builds' B1 and B2, which wait for its deck plan (coordinator's placing 12-29, [[ship-pictures]]).

**Still to build:**
- Airship journeys #148 (Dustin 12-27 8:34 PM ET, "recc" to all 14: two builds at the END, in order; brief briefs/airship-journeys.md READY, [[airship-journeys-design]]): B1 journeys (wind, fins or steam, coal by weight and height, gales, Criticals by part; new air.js + air-engine.js; shares dm-helper.js, sky.js, tests.js, the guide parts), started in the cloud 12-27; B2 air fights (fight-vehicle.js, fight-blast.js, round-end.js, do.js, vehicle-wreck.js). Needs first: the airship deck plan from the thread "Build driven vehicles Build 3 (river boats)" on main; until then stay out of ship-token.js, vehicle.js, boat.js, mount.js, scene-maker.js, map-catalogue.json.
- Background sounds #174 (Dustin 12-30 "recc" to the last seven of eight; brief briefs/background-sounds.md READY, [[background-sounds-design]]): three builds. B1 (nature and weather beds, door sounds, the DM's sound lines; new beds.js + beds-engine.js; shares soundscape.js, do.js, scene-maker.js, one guide line) is being coded 12-30 in thread `cmsg_01KARzM13gEMfH6PzGapfBBVDB1Yov7cBgdDfX9pade6KC` on branch claude/project-thread-vz6yuz; its PC test goes at the END of the PC line, on his yes, with the pack's install (item 5 above). B2 (fight sounds from the pack; effects.js, effects-data.js) and B3 (spot sounds; scene-maker.js, lights.js) follow, each at the END ([[background-sounds-build]]).
- The outage list's items 2 to 12, as he picks them ([[outage-work-plan]]).
- One window as a player #168 (Dustin 12-29 10:36 PM ET "recc" to all eight: one build at the END; brief briefs/one-window-player.md READY, [[one-window-player-design]]): its first PC step is a probe (does Foundry Tube play from the hidden window; if not, stop and ask him). Shares panel.js, combat.js, bridge.py, bridge_routes.py, the guide (one line changed).
- Local AI DM #104 (Dustin 12-10 "recc"; briefs/local-ai-dm.md, [[local-dm-offload-design]]): ALL ON HOLD since 12-23 ("until i get a hard drive"). When it comes back: Build 1 (memory test + model trial) touches no shared file and runs as soon as the PC is free; Builds 2 to 5 at the END, in order (library, rolls/nudges/watches, notes + handover note, remaining helpers); Build 6 is gated and needs its own design round first ([[local-ai-dm-build]]).

**Parked:** tightened English rewrite of the guide #117 (first pass only 2%; his card 12-19 "Move more to look-ups"; branch claude/project-thread-vzx3zx, [[guide-tightening-design]]). The DM's clerk #58 (his card 12-30 "Set aside, count again in the campaign": look-ups are 0.2% of the DM's usage; recount after the first few campaign nights, within 30 days of them; [[dm-clerk-build]]).

**Owed or filed, NOT placed (Dustin places them):**
- #149 Malus did not open at its first real sign-in (needs-triage; on the outage list as item 6).
- #84 a walk-in still playing in the Gamemaster window (needs-triage; `tokenMid` is on the outage list's item 4).
- #169 to #173, the practice fight night's faults of 12-29 (a late Fortune reroll, a sheet attack at no target, an undone wound's infection test, the DM's notes told to the table, five small ones; [[practice-fight-night-build]]).
- #175 the live Rule Zero check cuts the DM's answer when it retells what a PC did in an old session (needs-triage; found by the memory test 12-30, [[memory-test-build]]).
- #138: the night of 12-29 showed the stand-ins' hands working; Die Another Day itself did not come up. Its own thread closes it or not.
- His own looks: #40 three things at the next sandbox night; #43 the 25 "not sure" music tracks; #59 the fight effects; a real fight for the fight desk #33 and the hidden-window fix #52; a look at a sandbox night for most builds since 12-04 (each build file says what).
- The DM's "do you aim scenes?" wording slip: kept, NOT queued, NOT filed.
- Ideas and maps: maps #3 and #60 with tickets #10, #14, #15, #16, #18 (the four memory tickets set aside 12-26).

Related: [[sandbox-design]], [[pc-step]], [[build-queue-history]]
