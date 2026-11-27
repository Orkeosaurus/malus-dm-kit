---
name: scribe-lock-fix
description: Scribe notes pass held the feed lock during the local-model call (player lines waited); PASSED and LIVE 2026-11-27 at dbf2974
metadata:
  type: project
  modified: 2026-11-27T04:10:07.735Z
---

Thread "Stop player lines waiting on the note-taker" (Opus, 2026-11-27), bug found by the Haiku rolls B2
thread on the PC 11-26 (a /say waited 10 s): `Scribe.note_pass` held `Scribe.lock` for the whole model call
(180 s, tried twice) and `bridge.feed()` -> `Scribe.append` waits on that lock.

Fix 0ca53a9 (branch claude/project-thread-4rhdtd, NOT yet on main as of 2026-11-27 04:10 UTC): chunk read
under the lock, model asked unlocked, notes and pointer written under the lock again; `pass_lock` keeps one
pass at a time; `forget` bumps `gen[mode]` so a pass that outlived a sandbox reset is dropped. Tests
`test_scribe.Unlocked` (3). Cloud checks: 873 panel tests OK, 848 node tests OK.

Queue: pushes to main and runs its PC step after Handouts Build 3's PC step (that thread was asked to
message this one). After this PC step, message the Haiku rolls B2 follow-up thread
(cmsg_01KARzM13gEMfH6PzGapfBBV4vrvVK9UnSmih3PDUxitmT): it is next in the queue. PC check: sync, deploy -Check, panel unit tests on the PC, bridge restart.

Related: [[local-model-design]], [[build-queue]], [[pc-step]]

**PASSED on the PC 2026-11-27 05:33 UTC at dbf2974:** sync green, deploy clean, 938 unit tests OK (Unlocked 3/3), bridge restarted
(restart-bridge.mjs), Check Malus unchanged, scribe ready. Side find, not fixed: the panel unit-test run writes test
lines into the live dm-kit/panel/logs/bridge.log (some test does not swap the log path).

**Log leak fix (Dustin 11-27 "do the fix"):** 8d168a1 on the branch: `bridge.live_logdir(__name__)`: logs\ only
when run as `python bridge.py`, a temp folder when imported (tests). test_log_isolation.py. Waits for the PC
after the Haiku rolls B2 follow-up (asked it to message this thread). PC check: sync, deploy -Check, panel tests,
then confirm logs\bridge.log got no test lines during the run, bridge restart, Check Malus.
