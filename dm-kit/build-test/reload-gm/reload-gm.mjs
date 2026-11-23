// Reload Dustin's Gamemaster window from a PC step, so a test never has to ask him for F5 (Dustin, 2026-11-23:
// "can claude press f5 itself", then "yes"). Brief: project-files/briefs/reload-gm-window.md.
// Run from the clone's top folder:
//   node dm-kit/build-test/reload-gm/reload-gm.mjs               reload it, then wait until it is back (up to 2 minutes)
//   node dm-kit/build-test/reload-gm/reload-gm.mjs --if-stale    only when it runs files older than the narrator module's
//   node dm-kit/build-test/reload-gm/reload-gm.mjs --check       say which files it runs; reload nothing
//   add --why "<words>"   the end of the window's notice ("Claude will reload this window in 5 seconds, <words>.")
// Needs Foundry up with the Malus world and the hidden Claude login (Start Malus starts both). It refuses while a
// player is logged in. The window shows a notice with "Not now" for 5 seconds first; Not now stops it (exit 1).
// After any reload, sound in that window waits for one click or key press there. Changes nothing in the world.
// Prints PASS / FAIL / INFO lines; exit 0 when the window is back (or nothing needed reloading), else 1.
import { main } from "./reload-lib.mjs";

process.exit(await main(process.argv.slice(2)));
