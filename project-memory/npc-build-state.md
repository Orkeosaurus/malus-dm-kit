---
name: npc-build-state
description: Build state of #24 NPC state and movement Build 1 (thread "Build NPC state and movement", 2026-11-26) - cloud parts pushed, walk waits on token placement's PC step, probe facts in the brief
metadata:
  type: project
---

Dustin 2026-11-26 "work on 2 and 24"; this thread builds #24 Build 1 (Opus). Design: [[npc-state-movement-design]].

**Pushed to main (not live: npc.js is not imported in narrator.js yet):** 09cd997, 8b1a142, 4d8a086 (npc.js, npc-rules.js,
do_lines `> NPC:`/`> Move:`, do.js forms, bridge POST /roster + doSeq, fight.js/combat.js wait on MalusNPC.ran, turn
sheets cut by private.js, token-owned watches, malusNpc "dm"). Probe fixes a0ea6f6, facts in the brief c6a1c18
("What the probe found on the PC"). Sandbox test-card lines held on branch claude/project-thread-sn7jx2 until it goes live.

**Probe facts (2026-11-26):** move() walks gridless and returns true/false; walls stop a token by its CENTRE; a plain
update({x,y}) is ALSO cut at walls in v14.370 (so "force" needs move with constrainOptions.ignoreWalls);
animation.movementSpeed = grid sizes/second; malusNpc option reaches updateToken/moveToken hooks.

**Next:** after token placement's PC step PASSES (its ask), add fight limits/pace/then-doing/out to scene-maker.js move
and from/appears to cast, keep tools/test/scene-maker-place.test.mjs passing; import npc.js in narrator.js; DM guide
lines after round end's PC step; PC test script dm-kit/build-test/npc-movement/; review; PC step; ask Dustin before
resolving. PC step order 11-26: round end -> token placement -> DM in chat (this one slots in after token placement).

**Dustin 2026-11-26:** "Allow that command for good": node dm-kit/panel/claude-login.mjs is on the PC allow-list. See [[pc-step]], [[foundry-claude-gm-login]].
