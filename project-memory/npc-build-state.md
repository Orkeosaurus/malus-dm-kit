---
name: npc-build-state
description: Build state of #24 NPC state and movement Build 1 (thread "Build NPC state and movement") - PASSED its PC step at d7d5cf2 on 2026-11-27 and live on main; test scene binned on his OK; thread closed
metadata:
  type: project
---

Dustin 2026-11-26 "work on 2 and 24"; this thread built #24 Build 1 (Opus). Design: [[npc-state-movement-design]].

**PASSED and LIVE:** all on main; PC test run 4 at d7d5cf2 passed every check (2026-11-27, about midnight PC time).
Runs 1-3 fixed: walks polled until finished, leftover zz tokens cleared on setup, the watch test switch
(`world.dmHelperWatchTest`) for the Claude login's plant, a flee cut at its Run passes.

**Left:** the test scene "zz Movement test" is kept; `node dm-kit/build-test/npc-movement/test-movement.mjs --cleanup`
bins it. Dustin said "ok" 2026-11-26 7:12 PM ET; BINNED 2026-11-27 00:21 UTC ("(bin) zz Movement test", backup malus-20261127-002103); thread closed on his word. Open note (not blocking): the bridge's Move line on the Gamemaster window answered
"moved 60.3 yards" (move() stopped, finished by a plain move, long way round by the yard door): look in Build 2.
Not in Build 1: a flyer's/Ethereal route (fly sets only the pace). Build 2 not started.

**Dustin 2026-11-26:** "Allow that command for good": node dm-kit/panel/claude-login.mjs is on the PC allow-list. See [[pc-step]], [[foundry-claude-gm-login]].
