---
name: sandbox-orc-camp
description: The sandbox's seventh fixed map "The Tusk Camp" (orc camp, 2026-11-26): what it holds, the add action, Tribes stat blocks, PC step status
metadata:
  type: project
---

Dustin 2026-11-26: "try an orc encampment" (a second test map so tests aren't always at the inn), then
"you know i have tribes and tribulations right" -> use its stat blocks.

- start.json map key `camp`, "The Tusk Camp": Scene Maker `make {kind: camp, by: orc, land: forest}`; cast hidden
  from `wfrp4e-tribes.actors`: 3 Orc (at "the fighting pit"), 1 Black Orc (at "boss", the spot before the boss's hut),
  2 Forest Goblin (role lookout -> the trampled track, south way in).
- Tribes & Tribulations ADDS to the Core greenskins, it does not replace them: basic Orc/Black Orc/Forest Goblin etc.
  plus templates (Soldier, Elite, Chief, Warlord, Shaman) to build bigger ones ("How to use Templates").
- sandbox.js: a made map may carry `cast`; new action `add {key}` puts one fixed map into a built sandbox.
- Pushed to main a46b747; PC step `node dm-kit/build-test/sandbox/test-camp.mjs` waits at the end of the PC queue
  (after do-lines B2 recheck; when done, message the fight desk fix thread cmsg_01KARzM13gEMfH6PzGapfBBV2SFP8qh9UDifwkwcezBr7o, next in the queue). Handoff: project-files/briefs/handoff-orc-camp.md.

Related: [[sandbox-design]], [[dungeon-maker-design]], [[token-placement-build]]
