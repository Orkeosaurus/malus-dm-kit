---
name: adventure-loader-build
description: Adventure loader Build 1 (#55), thread "Build the adventure loader": the tools half written and tested in the cloud 2026-11-23; the stat block trial waits for the PC; then the Night of Blood load
metadata:
  type: project
  modified: 2026-11-23T10:29:42.710Z
---

Thread "Build the adventure loader" (Opus), on Dustin's "do it" 2026-11-23 09:42 UTC. Design and the
thirteen decisions: [[adventure-loader-design]]; facts: [[adventure-loader-facts]]; queue: [[build-queue]].

**PUSHED to main 2026-11-23 at a35bd74 + 10aff3f (review fixes): Build 1's tools half, no shared file touched.** `tools/adventure/` (find.py,
lint, match, build-change, report, trial plan and verdict), `dm-kit/build-test/adventure-loader/`
(trial.mjs index|check, prepare-maps.mjs), the cloud trial step `tools/adventure/trial.mjs files`, the load steps `docs/agents/load-adventure.md`, the pack
format `dm-kit/adventures/README.md`, the Adventures words in CONTEXT.md. 12 Python and 80 node tests.
No pack is loaded; nothing the DM reads changed. Untested in Foundry until the trial's PC steps.

**Next, in order:**
1. The stat block trial, once the coordinator says the PC is free (it was busy with fight effects, then
   #27, GM self-reload, #51). Two PC steps with a cloud step between (load-adventure.md, "The stat
   block trial"): PC `trial.mjs index`; cloud stages index, details, probe and writes the trial files
   into world-changes/ (`node tools/adventure/trial.mjs files --probe ... --write`), commits; PC runs
   the four files, `trial.mjs check`, the tidy file. Until `methods.json` has a passed `"trial"`,
   build-change.mjs refuses. If the trial fails, report to the coordinator before Night of Blood.
2. Stage back trial-report.json and methods-suggested.json; adopt the methods; commit.
3. Load Night of Blood (a load thread, the steps in load-adventure.md), its PC step.
4. The table half (bridge.py, dm-helper.js `adventure`, dm-kit/CLAUDE.md "Running a loaded adventure")
   waits its turn: next after the builds now on the PC (shared-file rule).

**Choices made in the build (not Dustin's; change only with reason):**
- The compendium index is split: `compendium-index.json` (names, types, pack ids, yes/no flags) is
  committed; `compendium-details.json` (the bestiaries' numbers and items) stays on the PC, is staged
  for a load, gitignored and refused by check-commit.sh. Both must come from the same index run.
- The trial's files are written in the cloud into world-changes/ (the standard; the review caught a
  first draft that wrote them on the PC). `index` probes where World CLI's answers hold the numbers.
  The made-up block has its own numbers. Talents run last in each file (a hang stops the run). A
  question left open by a hung step is a finding, not a fail (World CLI's own trial found the same).
- prepare-maps.mjs refuses when `dm-kit/books/<source file>` on the PC has another hash than the pack's
  (find.py and it both hash the file's own bytes).
- An unchanged sheet's check uses the book's printed numbers; with no block, only that the sheet is there.
- Not built: setting doors and lights "as the book has them" in prep (brief section 3); the scene notes
  carry them in words and the DM sets them. premium-module.mjs only reminds to refresh the index.
