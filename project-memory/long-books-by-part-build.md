---
name: long-books-by-part-build
description: Adventure loader Build 3 (#55, long books by part): PASSED and LIVE 2026-11-27 at 574dd8c (table.mjs 28/28); choices made in the build.
metadata:
  type: project
  modified: 2026-11-27T08:28:28.290Z
---

Thread "Build adventure loader Build 3" (Opus), on Dustin's "work on the open ones" (via the coordinator) and his
"go" 2026-11-27 08:11 UTC. Brief section 8; earlier builds: [[adventure-loader-build]]; design: [[adventure-loader-design]].

**PUSHED to main 2026-11-27 at 574dd8c (three commits, code review by two reviewers, fixes in the last).**
Cloud checks green: panel 951, node 934, timeline and loader suites, lint --all (Night of Blood 0 faults, unchanged).
**PC step PASSED 2026-11-27** (tested at 5d85615, holding 574dd8c; started on the coordinator's "PC is free"): sync green,
deploy clean, bridge restarted, 951 panel tests OK (first run: a Windows file-lock error in test_scene_view's
tearDownModule, not this build's, rerun OK), `table.mjs night-of-blood` 28 PASS 0 FAIL, journal and world put back.
Thread closed on Dustin's "yes" 2026-11-27 09:52 UTC.

What it adds: pack.json parts with their own book lines/pages, `loadedAt`/`thread`; `tools/adventure/next-part.mjs`
(printout, `--begin`, `--play`; its printout holds story names: thread only, never to Dustin, memory or commits);
`play` + `playSeen` (the seal keeps the DM's files and says a play file the load edited); `cardInPlay`; `--part n` on
match, build-change (part-NN change files), prepare-maps; DM Helper part clocks; Check Malus "Adventures" line
(yellow "The next part of <title> is not loaded"); guide steps "Loading the next part" in docs/agents/load-adventure.md.

**Choices made in the build (not Dustin's; told him, change only on his word):**
- A part's clocks start the day `adventure part` reaches that part (inDays counted from then), not at the start.
- With more than one part loaded, match, build-change and prepare-maps need `--part n` (a whole-pack run would make
  sheets' items again); a first load that preps two parts runs each once per part.
- A part loaded after the first needs "## What play has changed" (or "None.").
- `adventure list` writes nothing; `status` reads parts from the pack (journal copy if the bridge is down).
