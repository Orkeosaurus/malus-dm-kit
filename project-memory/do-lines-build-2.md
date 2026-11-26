---
name: do-lines-build-2
description: Do lines #56 Build 2 (notes for the records), thread "Build do-lines Build 2", 2026-11-26: built on branch claude/project-thread-nmp51z, not on main yet, PC step owed
metadata:
  type: project
  modified: 2026-11-26T22:03:47.624Z
---

Started 2026-11-26 on Dustin's "work on more" (coordinator picked it). Brief `project-files/briefs/do-lines.md`
sections 9, 10 and "Readings the build chose (Build 2)"; Build 1: [[do-lines-build]].

**State 2026-11-26 ~22:10 UTC:** built and cloud-tested on branch `claude/project-thread-nmp51z` (f784e1a, f4c9877,
8ed9f29, rebased on main f5134b6). NOT pushed to main: waiting for the round end Build 2 PC step ([[round-end-build]])
and a PC turn. Cloud: 790+ panel tests, 760 node tests pass.

What it is: the DM writes `[note <card>]`, `[note log]`, `[note ruling]`, `[card <slug>]`, `[handout <id>]` blocks;
`panel/notes.py` cuts them first (before Do lines; inline in prose too; an unclosed one is cut to the end and not
filed) and files them at once with the real clock and the game date (watch.js now posts `date`). Failures go
through `_do_route` like a failed Do line. `meet` (line or the helper's chore) sets the card's met/token/seen_as.
Summary carries "Noted in play, to file"; refresh.RECORDS (FOLD) and the guide fold them. Switch `"notes"` in
do-config.json. Handout blocks need only a title (handouts Build 1 #28: no "for", handed over by `> Handout for`).
"Players know" stays the DM's Edit.

PC step: `node dm-kit/build-test/do-lines/test-notes.mjs` (checks 1-5, ~9 sandbox turns), after deploy, bridge
restart and F5 (watch.js changed). Then: tell Dustin, ask before resolving ([[thread-resolve-rule]]).

Known gap: do.js cuts meet's card line at 400 chars; a very long token path could lose "(not yet ...)" and then
code sets nothing (the DM still sees the line).
