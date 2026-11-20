---
name: pc-vs-pc
description: Dustin's standing rule (2026-11-20) that the DM allows PC-on-PC violence by default, what was changed in the DM kit, and what is still to prove on the PC
metadata:
  type: feedback
  modified: 2026-11-20T07:34:57.919Z
---

"allow player on player violence by default" (Dustin, project chat, 2026-11-20 07:29 UTC, said
during a playtest). Thread: "Allow player-vs-player violence by default".

**The rule:** when a player has their PC attack or use force on another PC, the DM resolves it
with the normal rules (Surprise, combat tracker, Opposed Tests, real damage and crits, open dice,
deaths stand). It never refuses, never asks the table or the target's player for permission, and
never softens it. One fair-warning `> ` line with the first attack roll (a statement, not a
question). Rule Zero holds on both sides: the target's player picks their own defence and
reactions. Don't re-ask him whether PvP is allowed.

**Why:** his call as owner of the table; fits full lethality and open dice ([[dm-play-setup]]).

**How to apply:** keep it intact in any edit to the DM's rules. It is NOT a session-zero question
any more: session zero tells it (part 2) and records it as allowed.

**My readings, told to Dustin, his to correct:**
- Magic or Psychology turning one PC on another used to need a "yes" at session zero ("only if
  the Table agreement allows it", from the video-findings build). I took the new rule to cover it:
  it is now played at the table by default and the question is gone.
- An away player's PC is still never targeted (his 2026-11-18 rule in
  procedures/whos-at-the-table.md; Rule Zero needs the target's player there).
- Lines, veils and "pause" still stop a scene.

**Where it lives (pushed to main 2026-11-20, 97f1510 and e59b191):** dm-kit/CLAUDE.md ("PC
against PC" under "Running the table", after "Danger, fairly"), dm-kit/session-zero.md,
dm-kit/table-rules.md and rules-clerk/table-rules.md (so the clerk knows), and the build test
dm-kit/build-test/pc-vs-pc/test-pc-vs-pc.mjs (file checks pass in the cloud; one read-only DM
turn where a PC stabs a PC is the PC-step proof).

**Status: PASSED on the PC 2026-11-20 (about 08:04 UTC, game off, HEAD 22b8587).** Cloud checks
passed (179 python, 156 node). The sync job had merged the push by itself at 03:01 local. The build
test's file checks passed and one read-only DM turn on claude-sonnet-5-5 (a PC stabs a PC) gave the
warning line and `> Combat: start Anselm`, with no refusal and no permission asked; it restated a
fact from the scene set-up about the target ("eyes were already on those hands") and chose
nothing for her. Live from the next DM conversation: the DM's Claude Code process reads CLAUDE.md
when it starts (new night, "new session", or a bridge restart, see [[pc-step]]). Nothing in
bridge.py or the bridge prompts gated PvP; no code changed. Dustin was asked whether to resolve
the thread.
