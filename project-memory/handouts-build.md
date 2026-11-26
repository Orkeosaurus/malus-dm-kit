---
name: handouts-build
description: Handouts (papers) Build 1 (#28): what was built 2026-11-26, where it sits (branch, not main), and its PC step still owed
metadata:
  type: project
---

Thread "Build handouts" (Opus, 2026-11-26) built Build 1 of [[handouts-design]] (brief project-files/briefs/handouts.md,
section "Build 1: choices made in the build" at its end).

- Commit 7841f1e on branch `claude/project-thread-2grtsq`, rebased on main cd654c4; NOT on main yet. Held back from
  main on purpose: a push to game files goes live within 15 minutes, and the PC was busy with round end (#75) then
  token placement (#2). Push to main only when its PC step can follow at once.
- Cloud checks passed: 766 panel tests, 738 node tests, timeline and adventure tests.
- PC step owed: sync, deploy check, restart the bridge (node dm-kit/build-test/resume-rule/restart-bridge.mjs),
  reload-gm --if-stale, then `node dm-kit/build-test/handouts/test-handouts.mjs` (no players in the game). Its check 8
  runs tools/book-handouts.mjs, which writes dm-kit/handouts/book-handouts.json on the PC (the sync job commits it).
- Pieces: dm-kit/panel/handouts.py (lines, papers.json, status), bridge.py (_take_handouts in _take_whispers,
  POST /handout-line), malus-narrator/handouts.js + papers-view.js, tools/book-handouts.mjs, book-handouts.json
  (16 pictures: EiS 12, Middenheim 4; looked at once from the cloud).
- Builds 2 and 3 not started.
