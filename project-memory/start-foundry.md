---
name: start-foundry
description: node tools/start-foundry.mjs starts Foundry (Start Malus -NoCheck) and the hidden Claude GM login with nobody at the PC; allow-listed; relogin PASSED 2026-12-03
metadata:
  type: project
  modified: 2026-12-03T05:16:15.438Z
---

**Dustin, 2026-12-03:** "add the ability to launch and loginto the GM account" (thread "Launch Foundry and log in as
GM"). Reading taken: the passwordless "Claude" Gamemaster (the hidden login), never his own GM user or password.

**How:** `node tools/start-foundry.mjs` from the clone's top folder (6838797). Foundry closed: runs
`dm-kit\panel\start-malus.ps1 -NoCheck` (sync, world backup, bridge, Foundry on Malus), waits up to 5 min for the
world (G: USB disk wakes slowly), then starts `claude-login.mjs`. Foundry up: only brings the Claude login back;
refuses when /api/status `users` > 1 and it did not launch Foundry itself. Never opens Setup. Both children start via
Win32_Process.Create so they outlive the RC session. PASS/FAIL line, exit 0/1. Steps in docs/agents/pc-step.md step 1.

**Allow-listed** on his card pick "Yes, allow it for good" (5b788d8), both shells.

**Tested on the PC 2026-12-03:** already-up PASS; relogin PASS in 19 s (hidden Edge closed, game-on unknown, then off).
Launch from closed NOT yet proved: check it the next time Foundry is closed. The PC's auto mode refused closing the
hidden login's Edge on a card tap or a coordinator relay; it went through only on Dustin's typed words in the thread.

Facts: Foundry /api/status has `users` (count of connected users, the hidden login counts) and `uptime` in ms.

Related: [[foundry-claude-gm-login]], [[pc-step]], [[reload-gm-window]]
