---
name: npc-build-2-state
description: Build state of #24 NPC state and movement Build 2 (routines, hirelings who follow, people who left) - built and reviewed 2026-11-27, on branch claude/project-thread-586kqj, waiting for the PC slot
metadata:
  type: project
  modified: 2026-11-27T08:53:42.949Z
---

Thread "NPC state and movement Build 2" (coordinator started it 2026-11-27 on Dustin's "work on the open ones").
Brief: project-files/briefs/npc-state-movement.md "Build 2", with a "Choices made in the build (Build 2)" section.
Design: [[npc-state-movement-design]]; Build 1: [[npc-build-state]].

**State 2026-11-27 ~09:00 UTC:** three commits on branch `claude/project-thread-586kqj` (rebased on main d30aac4),
NOT on main yet: the coordinator holds the PC one build at a time (Effects Build 2 first, then this one) and said
"keep your work on the branch until I say go". On go: `git pull --rebase origin main`, rerun the cloud checks,
`git push origin HEAD:main`, then the PC step at once: deploy, reload-gm.mjs, `test-movement.mjs` then
`dm-kit/build-test/npc-movement/test-routines.mjs` (needs the "zz Movement test" scene that test-movement opens).

**What it adds:** routines.js (follow, beat, timed step "at 23:00 to <place>[, then <doing>]", stop; a fight stops
them; failed walks retried 15 s later, beat/timed given up after 3), hireling follows its employer (computed,
`stay` flag), people who left (`dmHelperPeople`, status "Away", cast "Last known:", `people {op: list|forget|clear}`),
roster age "Set 2 days ago.", quiet `> Move:` answers, walk notes in /health `npcWalks` for Build 1's
"moved 60.3 yards" note (likely the hub's 64 px wall shift, which token placement Build 2 fixes).

**Found and fixed:** Build 1's roster post never reached the bridge (playersScene called with no args);
`playersSceneNow()` fixes it; bridge GET /roster peeks at it.
Code review (9 findings) all fixed, incl. Foundry's nested flag merge (writeState sends "-=" keys).
