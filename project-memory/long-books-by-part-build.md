---
name: long-books-by-part-build
description: Adventure loader Build 3 (#55, long books by part): PUSHED to main 2026-11-27 at 574dd8c, untested on main; PC step asked of the coordinator; choices made in the build.
metadata:
  type: project
  modified: 2026-11-27T08:28:28.290Z
---

Thread "Build adventure loader Build 3" (Opus), on Dustin's "work on the open ones" (via the coordinator) and his
"go" 2026-11-27 08:11 UTC. Brief section 8; earlier builds: [[adventure-loader-build]]; design: [[adventure-loader-design]].

**PUSHED to main 2026-11-27 at 574dd8c (three commits, code review by two reviewers, fixes in the last).**
Cloud checks green: panel 951, node 934, timeline and loader suites, lint --all (Night of Blood 0 faults, unchanged).
**NOT yet proven on the PC.** PC step: coordinator 11-27 08:28 UTC "you're next after" the Blood Rot fix (#49), and
messages this thread when the PC is free. Its steps: game check off,
sync -Commit -Push, deploy -Check then deploy (dm-helper.js), restart the bridge (adventures.py, check_malus.py),
reload-gm.mjs --if-stale, `python -m unittest test_adventures test_check_malus` in dm-kit/panel, then
`node dm-kit/build-test/adventure-loader/table.mjs night-of-blood` (puts everything back).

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
