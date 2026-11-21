---
name: repo-sync-stuck-checks
description: 36 Git Bash processes of tools/check-commit.sh found stuck on the PC 2026-11-20; the fix (no pipes, 2-minute limit, stuckChecks in status.json) and its PC test
metadata:
  type: project
  modified: 2026-11-20T15:16:38.550Z
---

Found 2026-11-20 by the region travel Build 2 PC step: 36 Git Bash processes running
`tools/check-commit.sh` (the repo's safety check, run by the pre-commit hook and by the sync job's
`--range` check of incoming commits), the oldest from 22:31 ET on 2026-11-19. Cause NOT proven: the
lock in sync-to-repo.ps1 means no sync run was hung holding them (region travel got Status green),
so they look like leftovers, not live runs. Suspect: the old script read git through process
substitution (pipes); Git Bash's runtime has had pipe hangs with git.exe (MSYS2 runtime in Git for
Windows 2.49; README says the PC has Git 2.55).

Fix, thread "Stop the repo sync's stuck processes" (commit 78facf0 on branch claude/project-thread-qdur6n,
pushed to main only right before its PC step, so other threads' PC steps are not affected first):
- check-commit.sh: git output to temp files, no `<(...)`, no `$(git ...)`, no pipes; runs itself under
  `/usr/bin/timeout` (CHECK_COMMIT_SECONDS, default 120), exit 124 = gave up, nothing let through.
- sync-to-repo.ps1: exit 124 is yellow and retried; other failures named; status.json `stuckChecks`
  = Git Bash processes of check-commit.sh over 10 min old (logged, never ended by the job).
- PC test: `node dm-kit/build-test/sync-checks/stuck.mjs` (look, read only), `--test` (old vs new
  check in a throwaway clone in %TEMP%, plus the time limit), `--end` (ends the stuck ones; ONLY on
  Dustin's yes; he chose "End them" on the card 2026-11-21 02:02 UTC, so the PC step ends them after the look).
- PC order agreed 2026-11-20: region travel, Gemma temp-folder PC step, fresh conversations, then this one;
  when this one is done, message thread "Build the DM in normal chat" (its Build 3 is next, then Haiku #34; coordinator 2026-11-21).

Gemma's 1 GB _MEI temp copies on C: are a separate fix (974cbb2, thread "Get Gemma loading reliably
during games"); see [[local-model-design]]. Related: [[github-repo]], [[pc-step]]
