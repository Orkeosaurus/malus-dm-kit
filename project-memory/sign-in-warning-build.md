---
name: sign-in-warning-build
description: Review 1-2 findings 1 and 12 (sign-in warning, turn waits, failed Do lines, flaky tests): state, traps
metadata:
  type: project
---

Thread "Warn before Claude's sign-in ends" (`cmsg_01KARzM13gEMfH6PzGapfBBV39Up99CpsuMXgcXG54qw6f`), Dustin 1-2 3:27 AM ET "swarm it". Brief: repo `project-files/briefs/sign-in-warning.md` (its PC step, steps 1 to 6).

**State 1-2:** CLOUD-DONE on branch `claude/project-thread-q93jv5` (b3c0b81), NOT on main. Cloud checks: panel 2,805 tests OK, node 3,948 pass, lint clean. PowerShell, the VBS and anything in Foundry unproved. PC test owed: about 30 minutes (a guess), silent, sandbox only, one DM turn, no world change. His yes asked as a TYPED sentence, because the test also moves the old `.bak` copies to `J:\Malus Backups\old-bak-copies` (a lasting change; moved, never deleted).

**What it does:**
- Sign-in: Check Malus's Claude row warns from 10 days before the end (`claude_warn_days` in check-config.json; reads `claude auth status --json`, `loginExpiresAt`). The sync job looks once a day (`dm-kit/panel/sign_in_look.py`, record `logs\sign-in-look.json`) and opens a warning page once a day when no game is on. Signing in (`claude auth login`) is Dustin's own step; the one-year key (`claude setup-token`) was left out on purpose (the review leaves it open).
- Each DM turn is timed from the player's line to the first word shown: `logs\waits.jsonl`, shown in the usage report. The report lists failed Do lines by kind.
- Top failed kind fixed: a walk reported "walked (finished by a plain move)" was read as failed (26 of 72 in his do.log). Next: a PC named without its bracket, e.g. "(Tutorial)", now found (placement.js).
- Local model: `"on_hold": true` in local-config.json while #104 waits; Check Malus shows an info row.
- `sign-in-start.vbs` passes `--check`: Check Malus runs at sign-in and opens its page only on a red row.
- Flaky tests: test_meaning_bridge (reproduced, fixed), test_do_lines and test_opening #224 (fixed by cause, not reproduced). Close #224 only after three clean runs on the PC.

**Traps:**
- Do NOT set local-config `enabled: false`: the table hand's stand-in scribe notes need `enabled` true. Use `on_hold`.
- A sign-in that ends soon must NOT turn the sync status yellow (the PC step needs "Status green"): only signed-out is yellow; the warning rides in the message and the `signIn` field.
- PC test scripts: `dm-kit/build-test/sign-in-warning/test-sign-in-warning.mjs`, `dm-kit/build-test/old-baks/move-baks.mjs` (dry run by default, `--move` moves).
- PC logs staged for reading (do.log, usage.jsonl) never go into the repo.
- fight.js BUILD was changed; the fourth night's fixes also change it, so a merge meets there.

Related: [[project-review-jan02]], [[build-queue]], [[pc-session-approval]]
