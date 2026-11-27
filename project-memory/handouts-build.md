---
name: handouts-build
description: Handouts (papers) #28: B1 PASSED 92000ba, B2 PASSED c1ac18a, B3 built 11-27 on a branch, PC step owed; what each holds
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
- Build 2 (thread "Build handouts Build 2"): PASSED and LIVE 2026-11-27 at c1ac18a (test-reading.mjs, every check;
  four PC runs). Fixes found by the PC step: resolve() in handouts.js gives a first name, so a PC's actor comes from
  its `actor` (party.js resolve's pc); the test re-reads MalusPapers after reloading the hidden login and takes its
  test-read-* entries out of the sandbox papers.json. Known: the sync job can commit the sandbox papers.json mid-test
  (it holds test entries until the next sync commits the deletion); harmless. What it is: brief's "Build 2: choices made".
- Build 3 (thread "Build handouts Build 3", 2026-11-27): BUILT on branch claude/project-thread-aolip7 (b1bbaca, review
  fixes 3199013, brief 349339b), NOT on main; pushed to main only at its PC turn (queue: after the adventure loader DM
  half, which messages this thread; after it, message the "Stop player lines waiting on the note-taker" thread
  cmsg_01KARzM13gEMfH6PzGapfBBV9raUJL8TRMkf5LusYdMX51). PC test: node dm-kit/build-test/handouts/test-looks.mjs
  (checks 17-20, both player logins). What it is: brief's "Build 3: choices made in the build" (fonts Pinyon Script +
  Caveat Brush OFL in malus-narrator/fonts/, pins shown past notesDisplayToggle by the module, map pieces under
  worlds/<world>/handouts/maps/, POST /handout-read, POST /handout-voice).
