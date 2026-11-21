---
name: repo-sync-stuck-checks
description: Git Bash processes of tools/check-commit.sh left running on the PC (36 on 2026-11-20, 9 more by 11-21); fix bff21ab PASSED 2026-11-21 (no pipes, 2-minute limit, stuckChecks in status.json)
metadata:
  type: project
  modified: 2026-11-21T11:08:46.315Z
---

Found 2026-11-20 by the region travel Build 2 PC step: 36 Git Bash processes running
`tools/check-commit.sh` (the repo's safety check), the oldest from 22:31 ET on 2026-11-19. They
were gone by 2026-11-21 (likely a reboot), but 9 more had piled up since: the PC step's look
(2026-11-21) found 9, every one from the sync's `--range` check of incoming commits, each started
the same second as a sync merge (21:16 ET 11-20 to 05:01 ET 11-21), parent gone, none from the
pre-commit hook. Each of those sync runs still ended green, so the check answered and a forked
bash was left behind. PC: Git 2.55.0.windows.5, MSYS2 runtime 3.6.10. Cause still NOT proven:
the old check did not leak in 28 runs in a throwaway clone, so the time limit is the real guard.

Fix, thread "Stop the repo sync's stuck processes", on main as bff21ab (PR #29 shows merged),
PC step PASSED 2026-11-21 11:06 UTC, all 9 steps:
- check-commit.sh: git output to temp files, no `<(...)`, no `$(git ...)`, no pipes; runs itself
  under `/usr/bin/timeout` (CHECK_COMMIT_SECONDS, default 120), exit 124 = gave up, nothing let through.
- sync-to-repo.ps1: exit 124 is yellow and retried; status.json `stuckChecks` = Git Bash processes
  of check-commit.sh over 10 min old (logged as "Stuck safety checks: N ...", never ended by the job).
- PC test: `node dm-kit/build-test/sync-checks/stuck.mjs` (look), `--test`, `--end` (ends only
  check-commit bash.exe over 10 min old; ONLY on Dustin's yes). The 9 were ended 2026-11-21 on his
  "End them" (card, 02:02 UTC); stuckChecks then 0.
- To check later: any PC step can read stuckChecks in status.json (Check Malus shows status);
  it should stay 0 across sync merges. If it climbs, the forked-bash leak is something else.
- Small leftovers, not fixed: stuck.mjs prints PowerShell CLIXML progress clutter
  (`$ProgressPreference='SilentlyContinue'` would stop it); sync.log's first line has a BOM.

Gemma's 1 GB _MEI temp copies on C: were a separate fix (8a93334, thread "Get Gemma loading
reliably during games"); see [[local-model-design]]. Related: [[github-repo]], [[pc-step]], [[build-queue]]
