---
name: npc-build-2-state
description: NPC state and movement Build 2 (issue 24) (routines, hirelings who follow, people who left) PASSED on the PC 2026-11-28 at 8d05179 and is LIVE on main; test scene and zz Hand await Dustin's OK for --cleanup
metadata:
  type: project
  modified: 2026-11-28T05:19:54.289Z
---

Thread "NPC state and movement Build 2" (coordinator started it 2026-11-27 on Dustin's "work on the open ones").
Brief: project-files/briefs/npc-state-movement.md "Build 2" (its "Choices made in the build (Build 2)" section has
the PC runs). Design: [[npc-state-movement-design]]; Build 1: [[npc-build-state]].

**Status 2026-11-28 ~05:20 UTC:** PASSED and LIVE. Run 5 at 8d05179: `test-routines.mjs` passed every check (follow,
yard and back in 10.9 s, beat ~24 s apart, pause hold, hireling follows / waits / resumes, fight stops routines,
timed step 2.1 yd with its digest line, Away list and Last known, bridge Move, roster at the bridge);
`test-movement.mjs` full pass at 5ba3452 the same night. Runs 1-4 failed on test measurement and the follow back in.

**What it adds:** routines.js (follow, beat, timed step "at 23:00 to <place>[, then <doing>]", stop; a fight stops
them; failed walks retried 15 s later, or at once for a follow whose target moved on; beat/timed given up after 3),
hireling follows its employer, people who left (`dmHelperPeople`, status "Away", cast "Last known:", `people
{op: list|forget|clear}`), roster age, quiet `> Move:` answers, /health `npcWalks`, `routineWalks`, `routineBusy`,
`code` (stamps: routines.js `BUILD`, health, npc, page). Found and fixed Build 1's roster never reaching the bridge.

**Learned on the PC:** Foundry serves module files with `Cache-Control: no-cache` + ETag (so a reload re-asks; a
kept old copy is unlikely). WFRP4e's "Add Basic Skills?" dialog hangs the hidden login when an npc is created with
no items: make test actors from a Core stat block. reload.js now also fetches the module's files with
cache "reload" before reloading (8d05179; its own reload proved by a follow-up reload-gm run, see brief).

**Dustin 2026-11-28 02:06 his time: "yes"** to binning the test scene "zz Movement test" and actor zz Hand
(`test-routines.mjs --cleanup`, then `test-movement.mjs --cleanup`) and to closing the thread. Cleanup ran 07:06Z: nothing to bin, the scene and zz Hand were
already gone (the sandbox's Old Toll Inn had a new id, vTGb1HtKcXmwzYrU, so another build's sandbox reset between
05:20Z and 07:06Z most likely took them; copies in backup malus-20261128-051510). Thread closed on his word.
A rerun of the PC tests starts with `test-movement.mjs` (it makes the test scene again).
