---
name: adventure-loader-build
description: Adventure loader Build 1 (#55), thread "Build the adventure loader": the tools half written and tested in the cloud 2026-11-23; the stat block trial waits for the PC; then the Night of Blood load
metadata:
  type: project
  modified: 2026-11-23T10:29:42.710Z
---

Thread "Build the adventure loader" (Opus), on Dustin's "do it" 2026-11-23 09:42 UTC. Design and the
thirteen decisions: [[adventure-loader-design]]; facts: [[adventure-loader-facts]]; queue: [[build-queue]].

**Done (cloud, 2026-11-23): Build 1's tools half, no shared file touched.** `tools/adventure/` (find.py,
lint, match, build-change, report, trial plan and verdict), `dm-kit/build-test/adventure-loader/`
(trial.mjs index|files|check, prepare-maps.mjs), the load steps `docs/agents/load-adventure.md`, the pack
format `dm-kit/adventures/README.md`, the Adventures words in CONTEXT.md. 10 Python and 73 node tests.
No pack is loaded; nothing the DM reads changed.

**Next, in order:**
1. The stat block trial in a PC step, once the coordinator says the PC is free (it was busy with fight
   effects, then #27, GM self-reload, #51). Commands: load-adventure.md, "The stat block trial". Until
   `tools/adventure/methods.json` has a passed `"trial"`, build-change.mjs refuses. If the trial fails,
   report to the coordinator before Night of Blood (the coordinator's condition).
2. Stage back trial-report.json, methods-suggested.json, compendium-index.json; adopt the methods; commit.
3. Load Night of Blood (a load thread, the steps in load-adventure.md), its PC step.
4. The table half (bridge.py, dm-helper.js `adventure`, dm-kit/CLAUDE.md "Running a loaded adventure")
   waits its turn: next after the builds now on the PC (shared-file rule).

**Choices made in the build (not Dustin's; change only with reason):**
- The compendium index is split: `compendium-index.json` (names, types, pack ids, yes/no flags) is
  committed; `compendium-details.json` (the bestiaries' numbers and items) stays on the PC, is staged
  for a load, gitignored and refused by check-commit.sh. Both must come from the same index run.
- The trial is one PC pass: `index` also probes where World CLI's answers hold the numbers, so the
  files it writes need no second cloud round. Talents run last in each file (a hang stops the run).
- prepare-maps.mjs refuses when `dm-kit/books/<source file>` on the PC has another hash than the pack's.
- Not yet done by the map preparer: setting doors and lights "as the book has them" (brief section 3);
  the scene notes carry them in words for now.
