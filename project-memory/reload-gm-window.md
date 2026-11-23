---
name: reload-gm-window
description: A PC step reloads Dustin's Gamemaster window itself (reload-gm.mjs + malus-narrator/reload.js) instead of asking him for F5; built 2026-11-23, PC step owed
metadata:
  type: project
  modified: 2026-11-23T06:10:28.112Z
---

**Dustin, 2026-11-23 (project chat):** "can claude press f5 itself", then "yes" to the coordinator's offer of a small
change so a test reloads his Gamemaster window without screen control (he declined screen control before; never
raise it). Thread "Let tests reload the Gamemaster window". Brief `project-files/briefs/reload-gm-window.md`.

**How it works:** `node dm-kit/build-test/reload-gm/reload-gm.mjs` (from the clone's top folder; allow-listed by
`node dm-kit/build-test/*`) drives the hidden Claude login over its debug port and sends the reload on the narrator
module's socket. `malus-narrator/reload.js` (every client, imported first by narrator.js) acts only on a message to
its own user, from a GM, in a GM window, with no player logged in (checked when asked and again before reloading).
It shows a notice for 5 s with **Not now** (stops it; the command ends FAIL), then `location.reload()`. The command
waits up to 2 min for an answer from a new page, then 15 s more. A window that can't answer (module from before
this build) gets Foundry's own `game.socket.emit("reload")`, only with no player on. `--if-stale` reloads only when
the window loaded before the newest change in the module folder; `--check` reports only. Exit 0 back / current /
no Gamemaster window; 1 refused, Not now, not back. The bridge is NOT involved (bridge.py was held by the usage
builds; no bridge restart needed).

**Still true after it:** the window's sound waits for one click there after any reload (browser rule); a check that
needs its sound still asks Dustin for that click. The hidden Claude login is reloaded by each PC test itself.

**Status:** BUILT 2026-11-23 in the cloud; PC step owed after the fight desk (#33) and session opening (#27) PC
steps: `node dm-kit/build-test/reload-gm/test-reload.mjs` (five checks, logs "Dustin (Player)" in headless for the
refusal checks). Owed from Dustin once, at the PC: press Not now on one run. The PC step should record here whether
Foundry's socket gives the sender's id (the test prints it).

Related: [[pc-step]], [[foundry-claude-gm-login]], [[tube-window]], [[build-queue]]
