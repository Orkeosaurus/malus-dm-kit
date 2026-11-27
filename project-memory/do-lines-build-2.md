---
name: do-lines-build-2
description: Do lines #56 Build 2 (notes for the records), thread "Build do-lines Build 2", 2026-11-26: PC step PASSED 2026-11-26 at 409d1a7, LIVE; waiting on Dustin to resolve
metadata:
  type: project
  modified: 2026-11-26T22:03:47.624Z
---

Started 2026-11-26 on Dustin's "work on more" (coordinator picked it). Brief `project-files/briefs/do-lines.md`
sections 9, 10 and "Readings the build chose (Build 2)"; Build 1: [[do-lines-build]].

**PASSED 2026-11-26 ~23:40 UTC at 409d1a7** (3 PC runs: test fixes 4eb97bc; handover now names cards with notes to fold, notes.waiting). Stronger check 4 (Dustin 11-26 "stronger check") BUILT 1dc550c: a herring promise must land in the card's sections; runs alone (--only 4); PC run owed, queued after Haiku rolls B2 (that thread messages back); after it, tell the orc camp thread ("Add an orc encampment test map") it is next.

**Earlier state:** built and cloud-tested on branch `claude/project-thread-nmp51z` (f784e1a, f4c9877,
8ed9f29, rebased on main f5134b6). PUSHED to main 2026-11-26 (06c23c3..0e9992b) after the round end rerun; PC step started then. Cloud: 790+ panel tests, 760 node tests pass.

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
