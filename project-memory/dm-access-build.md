---
name: dm-access-build
description: Closing the DM's shell (review 1-2 finding 2): cloud-done 1-2, PC test owed; how it works
metadata:
  type: project
---

Thread "Close the DM's shell access" (1-2, on Dustin's "swarm it" for the January 2 review, [[project-review-jan02]]
finding 2; he agreed to close the shell 11-19). Brief: repo `project-files/briefs/dm-access.md`.

**State:** cloud-done 1-2 on branch `claude/project-thread-i2x918` (main merged in at 0784ad5), NOT on main. PC test
owed, on his yes, in its turn in the line. No issue number filed.

**What it is:** `dm-kit/panel/dm_access.py` holds the DM process's lists; `bridge_reader.py` starts it with
`--permission-mode dontAsk` (was `acceptEdits`), `--tools Read,Grep,Glob,Edit,Write,ToolSearch` (no Bash/PowerShell),
the 23 Foundry tools its guide names allowed by full name (none deletes), every other offered MCP tool hidden
(names kept in `panel\logs\dm-offered-tools.json` between starts), Edit allowed only in its records, its code and
guide denied. A build that teaches the DM a new Foundry tool must add it to `FOUNDRY_TOOLS`; a new record place
to `WRITES` (`test_dm_access.py` fails otherwise for a tool the guide names).

**Found:** the 77 shell calls came from the guide itself: its look-ups were written as shell `grep` commands and it
told the DM to run `python voice\voice.py --voices`. Those lines are Grep tool look-ups now. The one ability lost:
listing voices; the DM picks a voice `cast.json` already uses (12). PC step 3 reports the voice list so a list file
can be added.

**Claude Code facts (docs read 1-2):** leaving `ToolSearch` out of `--tools` loads every MCP tool's description
upfront; a deny rule can't be carved by an allow rule; `Edit(/x)` on the command line is from the working folder and
covers Write; a bare name in `--disallowedTools` removes the tool from what the model sees.

**PC test:** `node dm-kit/build-test/dm-access/test-dm-access.mjs --strays` first (lists tools the DM called that
are now refused: decide in the cloud), then the whole script after a bridge restart; the fifth practice night is the
proof in play. `test_opening.Bridge.test_once_a_night_and_across_nights` is flaky on main (state.json.tmp race), not
this build's.

**Waits on Dustin:** his yes to the PC test. Never resolve the thread yourself.
