---
name: dm-stopped-build
description: "#137, the table told when the DM stops, and the Claude plan's use: LIVE, how to test, traps"
metadata:
  type: project
---

Thread "Warn the table when the DM fails", review item 12 ([[project-review-dec22]]), started 12-26 on Dustin's "sawrm it".
**LIVE, PASSED 12-26 on the second PC run (main d57c150, fix 889dd84; his card "Yes, in its turn"); #137 CLOSED.** Built on
Opus (not Fable; told to him). Brief `project-files/briefs/dm-stopped.md` has every decision.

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
"New session" ends the DM's process well before it replaces `self.state` (slow on Windows, instant in the cloud's tests): what
ran then sees `turn_outcome == "dropped"`, not a new state. A test that calls `new_session` moves `SANDBOX_DIR` first, or it
files the real handover note away.

**Seen on the PC, not this build's:** the panel suite had 2 errors in `test_vote_bridge` (a damaged usage.jsonl line: `log_line` in
`usage.py` had no lock). The MAGI vote thread wrote the lock and a test (7ba6ba4 on claude/project-thread-vt5xi6), which it
pushes to main itself; the panel suite on the PC is owed once more after that, by the next build's PC step.

**Rehearsal in the cloud** (real bridge, real Claude Code, stand-in server and Foundry page):
`/mnt/project-files/dm-stopped-rehearsal/README.md`. Good for any later bridge work.

Not built, could follow: a warning in the middle of play before the limit is reached.

Related: [[build-queue]], [[table-window-build]], [[pc-step]]
