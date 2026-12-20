---
name: engaged-p2-fix-build
description: Fix #125 (Engaged P2: a hand's status left on): cause, what changed, PASSED 12-20 on the PC, test note
metadata:
  type: project
---

Thread "Fix Engaged status gap P2" (Dustin 12-20 "start 119 122 124 125"). Issue #125, found by the #79 group fight
test ([[future-fight-rules-test]]); Engaged itself: [[engaged-status-build]].

**State: LIVE, PASSED 12-20 (main 1819a81; Dustin's card "Yes, in its turn"); #125 CLOSED.** PC step: sync green,
deploy clean; `test-engaged.mjs` 104/104 (P2 in 7 ms), `test-table-rules.mjs` 37/37; no Gamemaster window was open,
the hidden Claude login was the table GM. Built on Opus 5.5 (a thread cannot switch itself to Fable).

**Cause (found by reading the code, a cloud test reproduced it):** the old `syncSoon` restarted its 250 ms timer at
every ask with no limit, so a stream of updateToken/updateCombat/combatant hooks less than 250 ms apart held the pass
off for as long as it lasted. The old `syncNow` (a ruling's pass) dropped an ask made while it ran. The issue's two
readings (a hung pass; a held-back timer) did not fit: `changing` was empty, and clock.js runs on a worker (#52).
P2 never failed on the PC after the fix, so the exact trigger in the #79 runs stays unproven.

**What changed (engaged.js):** `makePasses()` (timers injected): a pass runs PASS_MS 250 after the last ask but never
more than MOST_MS 1000 after the first; asks during a pass give one more pass after it; `now()` waits for a running
pass and keeps asks; an armed pass overdue by LATE_MS 1000 runs at the next ask. `syncEngaged`: each system call gets
CHANGE_MS 10 s, an actor still under way is skipped. `engagedState()` adds `sched` and `clock`. BUILD
"engaged-status 2026-12-20 #125 (when the pass runs)". If P2 ever fails again, its INFO line says "came late" (look
at `clock.kind`, `sched.armed.inMs`) or "no pass came".

**Test note (PC run 1 FAILed check 0):** `test-engaged.mjs` does NOT reload the hidden Claude login, which kept the
old engaged.js after the sync. After any engaged.js push, run `node dm-kit/panel/claude-login.mjs` (no player in)
before the test; game-on goes unknown, then off ~30 s later.
