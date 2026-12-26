---
name: dm-stopped-build
description: "#137, the table told when the DM stops: CODED on its branch, PC test owed; traps"
metadata:
  type: project
---

Thread "Warn the table when the DM fails", review item 12 ([[project-review-dec22]]), started 12-26 on Dustin's "sawrm it".
Built on Opus (not Fable; told to him). Branch `claude/project-thread-o5uke2`, NOT on main. Brief
`project-files/briefs/dm-stopped.md` has every decision. **PC test owed; his card "Yes, in its turn" (12-26 03:33Z, don't re-ask): after the MAGI
practice night and #135, whose thread tells this one when the PC is free; the campaign rehearsal comes after and is told then.** It merges cleanly with #135's branch (checked 12-26).

**What it is:** a DM's turn that fails leaves one "Table help" line in chat (why, when it is back, say your line again) and a
red status line, each window in its own local time. A lasting stop (plan limit, signed out) is told once, again after 10
minutes; a passing one each time a line was lost. Check Malus row "Claude plan": yellow from 80% (`plan_warn_percent`).
**80% is a guess:** `panel\logs\claude-plan.log` gets a line each time a share moves; read it after a few evenings.

**PC test:** `node dm-kit/build-test/dm-stopped/test-dm-stopped.mjs` after the bridge restart, no player in; about 2 minutes, one
real sandbox DM turn and one small Haiku call. The failures come from the bridge's own switch (`POST /dm-stopped`, sandbox
only, memory only), so they cost nothing. It leaves three chat lines in the world.

**What Claude Code 2.1.358 does (seen 12-26):** plan limit and signed out fail at once; overloaded, 5xx and offline only
after 10 tries, about 3 minutes. Every answer carries both windows' share (`rate_limit_event`, `unifiedWindows`).

**Traps for the bridge:** a turn's prompt goes out through `_prompt_to` only (it clears `turn_done` after `turn_proc` is set);
kill the process before the turn ends, never in a thread: a late end used to swallow the next line with nobody told. An
exception in `_reader` ends that thread and the turn then waits 15 minutes: guard what reads Claude Code's own fields.

**Rehearsal in the cloud** (real bridge, real Claude Code, stand-in server and Foundry page):
`/mnt/project-files/dm-stopped-rehearsal/README.md`. Good for any later bridge work.

Not built, could follow: a warning in the middle of play before the limit is reached.

Related: [[build-queue]], [[table-window-build]], [[pc-step]]
