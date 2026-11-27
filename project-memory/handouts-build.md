---
name: handouts-build
description: Handouts (papers) Build 1 (#28): built and PASSED on the PC 2026-11-26 at 92000ba; what it holds and what is left
metadata:
  type: project
---

Thread "Build handouts" (Opus, 2026-11-26) built Build 1 of [[handouts-design]] (brief project-files/briefs/handouts.md,
section "Build 1: choices made in the build" at its end).

- PASSED: on main, PC step passed every check at 92000ba (clone at merge 91519ad), 2026-11-26; check 9 (a real DM
  turn) passed earlier at 25e90ba. Live.
- PC test: `node dm-kit/build-test/handouts/test-handouts.mjs [--no-dm-turn]` (no players in the game); it reloads an
  old hidden Claude login itself. Check 8 runs tools/book-handouts.mjs, which rewrites dm-kit/handouts/book-handouts.json
  on the PC (fills name/where; the sync job commits it, as in fe65e67): by design.
- Left over: sandbox journals from four test runs wait for the sandbox clean-up; the hidden Claude login does not
  reload by itself after a module push (the test does it).
- Pieces: dm-kit/panel/handouts.py (lines, papers.json, status), bridge.py (_take_handouts in _take_whispers,
  POST /handout-line), malus-narrator/handouts.js + papers-view.js, tools/book-handouts.mjs, book-handouts.json
  (16 pictures: EiS 12, Middenheim 4).
- Build 2 (thread "Build handouts Build 2", 2026-11-26): BUILT on branch claude/project-thread-2xc57x (5a49d68),
  NOT on main yet; it waits for the PC queue (do-lines B2, NPC movement, DM in chat B2, then it), rebases after DM in
  chat B2, pushes, then its PC step: `node dm-kit/build-test/handouts/test-reading.mjs` (checks 10-16, needs Sable's
  login too). After it, tell the Haiku rolls B2 thread the PC is free. What it is: brief's "Build 2: choices made".
- Build 3 not started.
