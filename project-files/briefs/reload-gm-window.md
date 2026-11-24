# Brief: a PC test reloads the Gamemaster window itself

Status: PASSED on the PC 2026-11-23 at ee3fefa (test-reload.mjs, every check, exit 0; sync green, deploy clean, no
approval prompt). The first run used Foundry's own reload (the window still had the module from before this build),
then the module's own message; each reload took about 35 s. Foundry's socket gives the sender's id. Dustin's Not now
press was tried once (2026-11-24): not pressed in time, the window reloaded as it should without it. Left optional;
the Not now path is covered by the cloud tests.
Thread: "Let tests reload the Gamemaster window" (cloud build, Opus).
Asked in the project chat, 2026-11-23: Dustin, "can claude press f5 itself". The coordinator offered a small change
so a test could reload his Gamemaster window without screen control; Dustin said "yes".

## Goal

A PC step never has to ask Dustin for F5. One command reloads the Gamemaster window (the Foundry app, logged in as
Gamemaster) so it runs the narrator module files on disk, waits until it is back, and says so. It never reloads a
window while a player is logged in.

## Facts

- A Gamemaster window loaded before a push keeps the old narrator module until it reloads (roll-offers, ready check,
  fresh conversations, token looks: each PC step hit it).
- Foundry's own `game.socket.emit("reload")`, sent from the hidden Claude login, reloads every other window but not
  the sender's. The tube window and in-view PC tests used it and passed (2026-11-20, 2026-11-21). It reloads players'
  windows too, so it is only safe with no player logged in. Auto mode on the PC refused it once as a bare command
  (roll-offers PC step); inside an allow-listed `node dm-kit/build-test/*` script it ran.
- After any reload the Gamemaster window's sound waits for one click or key press there (the browser's rule). Its
  timers are throttled while it is in the background; socket messages are not.

## Decisions

1. **The route is the hidden Claude login, not the bridge.** The command drives that login over its debug port, as
   every PC test does, and sends the reload on the narrator module's socket. `bridge.py` is not touched (another build
   holds it), and no bridge restart is needed.
2. **The window decides, with its own guards** (`malus-narrator/reload.js`, on every client, imported first by
   `narrator.js`). It acts only on a message addressed to its own user, from a GM user (Foundry's socket sender id
   when given, else the message's `from`), only in a GM window, and never while a player login is connected: checked
   when asked and again just before the reload.
3. **Dustin can stop it.** The window shows a notice for 5 seconds first ("Claude will reload this window in 5
   seconds, ...") with a **Not now** button. Not now stops it and the command ends FAIL. One timer, no countdown
   chain, so a window in the background still fires it.
4. **The command proves it came back.** Every page has its own id and load time (by the wall clock, as file times
   are); a ping answers both. The command waits (up to 2 minutes) for an answer from a new page in every window
   (two windows of one Gamemaster login: both), then 15 seconds for the window's panel, watch.js and the Foundry MCP
   to come up. It also says when narrator.js did not load there.
5. **A window that can't answer** (a module from before this build, or the module did not load there) gets Foundry's
   own reload instead, only when no player is logged in (checked right before). This also makes the first run after
   this build need no F5.
6. **Stale or not.** `--if-stale` reloads only when the window loaded before the newest change in the narrator module
   folder (file and folder times; the folder on the PC is the repo's own files). `--check` reports and reloads
   nothing. Both fail when that folder can't be read, rather than pass.
7. Exit 0 when the window is back, already current (`--if-stale`), or no Gamemaster window is open (nothing to do);
   1 on a refusal, Not now, or a window that does not come back.

## Out of scope

Screen control (Dustin declined it before). Reloading players' windows. Unlocking the window's sound after a reload
(only a click there can). Reloading the hidden Claude login (a PC test does that itself with CDP `Page.reload`; the
command says when it runs older files). Changing other builds' PC tests: the PC step runs this command instead.
Changing the allow-list: the command is under `dm-kit/build-test/`, which it already covers.

## Touches

`malus-narrator/reload.js` (new), `malus-narrator/narrator.js` (one import line at the top),
`dm-kit/build-test/reload-gm/reload-gm.mjs` (the command), `reload-lib.mjs` (its working part, importable by a PC
test), `test-reload.mjs` (the PC test), `tools/test/reload.test.mjs` (cloud tests), `docs/agents/pc-step.md` (step 3
and the F5 line in step 4), memory `reload-gm-window.md`.

## How to check it worked

- Cloud: `node --test tools/test/*.test.mjs` (28 in `reload.test.mjs`), `node --check` on each changed script.
- PC step, after the sync and the deploy check, Gamemaster window open, no player in the game:
  `node dm-kit/build-test/reload-gm/test-reload.mjs`. Its checks:
  1. `--if-stale`: the window comes back running the pushed module (the first time by Foundry's own reload, as it
     runs the module from before this build), and then answers the module's own ping. It says whether Foundry's
     socket gives the sender's id.
  2. The plain command: asked over the module's socket, the notice shows, the window reloads and answers from a new page.
  3. `--if-stale` again: no reload, the same page.
  4. `--check`: reports, no reload.
  5. With "Dustin (Player)" logged in from a fresh headless Edge: the command refuses and names the player; a reload
     sent straight to the window is refused by the window itself; the window did not reload; the player is logged
     out again at the end.
- Dustin, once, when he is at the PC: run the command and press Not now. It must end `FAIL ... Not now` and the
  window stays.
