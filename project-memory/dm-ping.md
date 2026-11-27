---
name: dm-ping
description: DM map ping (Dustin 2026-11-26 "add DM can ping", answered "recc" to 4 questions): a "> Do: ping <thing>[, pull]" line; thread "Let the DM ping the map"
metadata:
  type: project
---

Dustin 2026-11-26 7:13 PM ET: "recc" to all four. DECIDED, don't re-ask:
1. Everyone on that map sees it (Foundry's own ping).
2. Plain ping by default; "pull" also slides everyone's view there, kept for big moments.
3. Targets: a token by name (PC tokens too), a named door or light; no bare coordinates. Never a hidden token.
4. Only when drawing the eye to something new or "there / that one"; at most one ping per reply.

Build: `> Do: ping` form in panel/do_lines.py and malus-narrator/do.js (canvas.ping on the table GM window). Related: [[reply-lines-design]], [[do-lines-build]]

**State 2026-11-27 00:30 UTC:** built and cloud-tested (830 panel, 821 node tests pass) at 88a8d8b on branch
claude/project-thread-4myu3b; NOT on main yet. Waiting for the PC queue (after the fight desk thread; the "Finish the
four small roadmap fixes" thread goes after this one: message it when done). PC step: push to main, sync, deploy,
bridge restart, reload-gm, then `node dm-kit/build-test/ping/test-ping.mjs`. Foundry fact: a ping shows only to users
viewing the same scene and level as the pinging window, so the table GM window must be on the players' map.
