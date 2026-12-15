---
name: reload-gm-window
description: A PC step reloads Dustin's Gamemaster window itself (reload-gm.mjs + malus-narrator/reload.js) instead of asking him for F5; PASSED on the PC 2026-11-23 at ee3fefa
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

**Status:** PASSED on the PC 2026-11-23 at ee3fefa: `node dm-kit/build-test/reload-gm/test-reload.mjs`, all five
checks, exit 0, no approval prompt (sync green, deploy clean). First run used Foundry's own reload (window had the old
module), then the module's own message; each reload about 35 s. Foundry's socket DOES give the sender's id (the window
checks it). Not now tried once with Dustin 2026-11-24 (11 PM his time): not pressed in time ("idk" if he saw the
notice), window reloaded normally. Left optional, don't push him on it; cloud tests cover it. If he says a reload
surprised him, a longer or louder notice is the follow-up. The hidden Claude login can be down even with Foundry up
(game-on prints unknown): `node dm-kit/panel/claude-login.mjs` starts it (asks approval once).

**Logs out on reload, seen twice (11-27, 12-15 #109 PC step):** `--if-stale` reloaded his window, it came back on
the join page, the command FAILed after 120 s, and only Dustin logging in by hand at the PC brought it back (we
never use his password). Cause not looked into. **Dustin 12-15 (from work): "You know you can log into the Gm account yourself."** So
a PC test does NOT wait for his window: the hidden "Claude" GM login (blank password) stands in as the table GM (code
falls back to the active GM when no other GM is on). Never use his own GM login or password.

Related: [[pc-step]], [[foundry-claude-gm-login]], [[tube-window]], [[build-queue]]
