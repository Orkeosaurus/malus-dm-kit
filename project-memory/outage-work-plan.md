---
name: outage-work-plan
description: Cloud-only work list for the power outage of 12-27 to ~12-30, what Dustin picked, what runs
metadata:
  type: project
---

Dustin 12-27 11:19 PM ET (project chat): "Keep it busy for days". His PC has no power until about 12-30
([[pc-unclean-restarts]]). Thread "Plan cloud work for the power outage" ranked twelve cloud-only items and asked
once, on a card: "Recc: all twelve, as ranked" (recommended) / "Top six only" / "I'll pick by number".
**His answer: NOT YET GIVEN (asked 12-27 11:30 PM ET).** Put it here when it comes; don't ask again.

Already running when asked (started by the coordinator): bug hunt in the newest fight and vehicle code; airship
journeys #148 Build 1 (Build 2 follows by his placing).

**The list, in rank order** (builds that touch game files stay on their own branches until a PC test can follow):
1. Trim the records: MEMORY.md index (24.9 KB, rule 11 KB), build-queue.md (27.7 KB, cut at 20 KB when loaded),
   Roadmap artifact updated, finished issues closed (#78 built 11-27). Review item 9.
2. Rules audit by the book: every number and table the code uses checked against the books, slips filed, nothing fixed.
3. Missing practice scenes: 58 test card lines had none on 12-26 (34 scenarios in `dm-kit/practice/scenarios/`).
4. Small fixes build: CODED 12-28 on branch `claude/project-thread-y6b8rt` (98eb2c1), not on main, PC step owed
   (its merge removes the tracked note files: copy aside first). Quiet-player reminder repeats, Sandbox check
   `do-options`, #84's `tokenMid`, taste notes out of git, players' guide /tastes and /food
   (small-fixes-outage-build.md). Review 18, 26, 28.
5. Game night safety: CODED 12-28 on branch `claude/project-thread-06sh63` (67c8dea), not on main, PC step owed:
   world copy every 30 min while it changes, each copy opened; put-back script; bridge answers only the game's own
   origin (game-night-safety-build.md). Review 22, 24.
6. #149 Malus not opening at sign-in: fix from the issue's three leads.
7. Adventure packs for owned 4e adventures not loaded: If Looks Could Kill, Rough Nights and Hard Days, One Shots of
   the Reikland (only enemy-in-shadows and night-of-blood have packs). Stories kept from Dustin.
8. Second bug hunt: bridge and records code, after the first.
9. One page for his sandbox night: DONE 12-28, on main, `project-files/playtest/sandbox-night.md` (five stops, about
   three hours, stops 1 and 2 first; ends in his calls on ranges #81, fight desk #33, roll desk #54, MAGI vote #113;
   a later build's owed look is added to that page). Review 15.
10. Design: play as a player without two Foundry windows (his 11-20 idea). DONE 12-29: his "recc" to all eight, brief
    `project-files/briefs/one-window-player.md` READY, spec #168, one build at the END (one-window-player-design.md).
11. Design: the DM asks a clerk for rules and lore (#58); its usage count waits for the PC.
12. Port list for WFRP4e 10.2.1: DONE 12-28, on main, `project-files/briefs/wfrp4e-10-2-port-list.md` (31 files name
    10.1.2; 3 must change, plus two breaks in files that name no version); the hold stays (wfrp4e-10-2-port-list.md).

Left out on purpose: local AI (hold), rules index (dropped), tightened English #117 (parked), memory tickets #14, #15,
#16, #18 (set aside 12-26), things only he or the PC can do. Background sounds waits on its eight questions.

**State 12-27 11:35 PM ET:** coordinator asked to start 1, 2, 3 on the recommendation (five running); 4 on wait
for his answer.
