---
name: npc-build-state
description: Build state of #24 NPC state and movement Build 1 (thread "Build NPC state and movement", 2026-11-26) - whole build done in the cloud, on branch claude/project-thread-sn7jx2, PC step owed
metadata:
  type: project
  modified: 2026-11-26T22:26:02.890Z
---

Dustin 2026-11-26 "work on 2 and 24"; this thread builds #24 Build 1 (Opus). Design: [[npc-state-movement-design]].

**On main already (not live: narrator.js does not import npc.js on main):** 09cd997, 8b1a142, 4d8a086 (npc.js,
npc-rules.js, `> NPC:`/`> Move:` lines, bridge POST /roster + doSeq, turn sheets cut by private.js, token-owned
watches), probe fixes and facts (c6a1c18, brief "What the probe found on the PC").

**Built 2026-11-26, on the thread branch, NOT pushed yet (it goes live when pushed):** the walk (planMove, afterMove,
putAway, bringBack, freshScene, free-attack record), Scene Maker move/cast/where wiring, the narrator import, the DM
guide's NPC sections, the sandbox test card, fight desk section names, bridge waits 10 s more per Move line, code
review fixes (98a7d71). Choices: brief section "Choices made in the build". Cloud checks pass (778 node, 768 panel).

**Next:** push all (held commits included) when a PC slot is free (asked the DM-in-chat thread), then the PC step:
`node dm-kit/build-test/npc-movement/test-movement.mjs` (after deploy and reload-gm). Then mark
npc-state-movement-design live, mirror memory, report, and ask Dustin before resolving the thread.
Not in Build 1: a flyer's/Ethereal route (fly sets only the pace).

**Dustin 2026-11-26:** "Allow that command for good": node dm-kit/panel/claude-login.mjs is on the PC allow-list. See [[pc-step]], [[foundry-claude-gm-login]].
