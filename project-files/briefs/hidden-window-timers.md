# Brief: the Gamemaster window keeps time when it is minimized or covered

Status: PASSED on the PC 2026-11-24 at c60af6a, first run: `test-hidden.mjs` every check, exit 0, no approval prompt
(sync green, deploy clean; reload-gm reloaded the stale Gamemaster window in 34 s). Hidden 332 s, then over 3 minutes
its health reports came at most 20 s apart, its clock's jobs were 0 ms late while a plain page timer there was held
back 59 s, and it answered a test ready check in 0.8 s, still hidden. Owed: at the next real night or sandbox fight,
the DM's `> Combat:` and `> Attack:` lines come within a couple of seconds with the Foundry app covered.
Design review: on Fable (2026-11-24): "the design is sound; build it". Its points are in the decisions and checks below
(minimized rather than covered, a "not proven" exit of its own, the window's mode from the Claude login, `reportedBy`
checked, 8 s for the ready check, waiting counted from the first hidden sighting). Its idea of sending a timeout's due
time to the worker was dropped at the code review: two jobs with one delay could swap places; the worker gets the
delay, and only the first jobs after a load wait the few milliseconds the worker takes to start.
Thread: "Keep Foundry working when its window is covered" (cloud, Opus). Issue #52.
Asked: the coordinator put the fix for #52 first in the build queue (ahead of #57, #56, #54) and Dustin said "ok"
(2026-11-24, 06:01 UTC). He plays from the "Dustin (Player)" browser login with the Foundry app (the Gamemaster
window) behind it, so the table has to work while that window is covered.

## Goal

Every timer the narrator module runs keeps time in a window that is minimized, covered or behind another window, and
silent. The DM's lines (`> Combat:`, `> Attack:`), the voice, the panel's poll (the ready check, the session opening),
the score's fades and the health report run within a second or two of when they should, as they do in a window in
front. Nothing changes at the table except that.

## Facts

- **What happens.** Chrome, and the Foundry app with it (Electron is Chrome), holds back a page's timers once it has
  been hidden for 5 minutes, has played no sound for 30 seconds and has made 5 or more timer calls in a row (every
  `setInterval` after its fifth run, every `await sleep()` loop): they fire about once a minute, all on the same
  second. A window that is only partly covered, or plays sound, is not held back that hard.
- **Seen on the PC** (issue #52 and its comment): `> Combat: start` lines ran 50 to 60 s late, both on the same second
  of the minute (#33's PC step); one whole session opening was missed (no card, no theme, no clip) and the 20 s health
  report came more than 52 s apart (#27's PC steps), with the Foundry app minimized, silent and its sound locked.
- **Seen in a cloud browser (2026-11-24, this thread).** Chromium with the same rule, a page hidden behind a second
  tab: its own `setInterval(..., 1000)` ran 49 s and then 60 s apart; a dedicated worker's `setInterval(..., 1000)`
  in the same page posted its ticks every 1.0 s for the whole 150 s, and a `fetch` started by each tick in the page
  finished every 1.0 s. A worker's timers are not held back, and a message from it wakes the page at once.
- **What runs on timers in the table's window:** `narrator.js` (the voice, every 1 s), `panel.js` (`/state` every
  1.5 s, which feeds `ready.js` and `opening.js`; the OOC pump every 2 s), `combat.js` and `fight.js` (the DM's lines
  every 2 s; the fight engine's own waits and sleeps), `score.js` (fades every 80 ms, its check every 2 s),
  `health.js` (20 s), `soundscape.js`, `lights.js`, `upkeep.js`, `looks.js`, `people.js`, `rules.js`, `whispers.js`,
  `handouts.js`, `watch.js`, `log.js`, `space.js`, `tube-window.js`, `hand.js` (its waits; its chores already come by
  a long poll), and smaller ones: 27 files in all.
- Socket messages, `fetch` answers and Foundry's hooks are never held back. The hidden Claude login is headless Edge,
  which is never hidden.

## Decisions (technical readings by the build, not Dustin's: nothing here changes how the table plays)

1. **Fix it in the module, not in how Foundry starts.** No Chrome switches on the Foundry app: Dustin starts it his own
   way, whether Electron passes them on is not proven, and players' browser windows run the same module.
2. **One clock per window, on a worker.** `malus-narrator/clock.js` starts one dedicated worker
   (`malus-narrator/clock-worker.js`, a file in the module folder, so the page's own address rules allow it) on the
   first timer call, not at import. It exports `setTimeout`, `setInterval`, `clearTimeout` and `clearInterval` with
   the browser's own signatures (extra arguments included). The worker keeps the times; on each fire it posts the
   job's id and the page runs the job.
3. **Every file takes those names from the clock.** Each module file that uses a timer adds one line,
   `import { setTimeout, ... } from "./clock.js";`, naming what it uses, and its calls stay as they are. One rule for
   every file, so a new file can't miss it; a cloud test checks every file (decision 8).
4. **The page's own timers where no worker runs.** In Node (the cloud tests) and when the worker can't start or fails
   to load (an error event), the same names are the page's own timers, looked up at each call (so tests that swap
   `globalThis.setInterval` still work). Jobs already set when a worker fails move to the page's timers. The handle
   the clock returns is its own object (with `unref()`, for Node habits), never a number a page timer could also use.
5. **Behaves as the page's timers do.** A job that throws is reported as an uncaught error (`reportError`), and the
   jobs after it still run. A repeating job whose fires stacked up behind a busy page (a scene loading for seconds)
   runs once, not in a burst: a fire less than half its period after its last run is skipped (on the worker only; the
   page's own timers never stack). Jobs set with one delay run first in, first out, as the page's do.
6. **`reload.js` keeps the page's own timers.** It is the window's way back from a broken push, imported first, and
   must not depend on another file; its single 5 s timer is set from a socket message, so it is never held to once a
   minute. The test names it as the one exception.
7. **The window says how its clock is doing.** The health report (`health.js`, every 20 s) gains `clock`: which clock
   runs (`worker`, or `timers` with the reason), the window's visibility and for how long it has been hidden, the
   worst lateness of the clock's jobs over the last 3 minutes, and the same for one plain page timer that ticks every
   second beside them (how hard the browser is holding the window back). The report also goes out at once when the
   window is minimized or brought back. The PC test reads it; Check Malus does not use it yet (a yellow light for
   `timers`, or for a late clock in a hidden window, is a later step if the table ever needs it).
8. **Checks in the cloud.** `tools/test/clock.test.mjs`: the clock with a fake worker (a timeout fires once with its
   arguments, an interval repeats, clear stops it, stacked fires run once, a throwing job is reported and the next
   runs, a worker that fails to start or to load hands its jobs to the page's timers, the report); and a lint over the
   module folder (every file but `clock.js` and `reload.js` that calls a timer imports those names from `./clock.js`,
   and none calls `globalThis.setTimeout` or `window.setTimeout` and the like). `tools/test/hidden-window.browser.mjs`
   (cloud only, Chromium under Xvfb, not in the suite): the real `clock.js` in a page hidden behind another tab, with
   the browser's hold-back switched on after 5 s, keeps 1 s while a page timer beside it falls to once a minute.
9. **No long poll on `/state`.** The issue suggested one for `combat.js` and `fight.js`; the clock covers every poll,
   wait and sleep in every file, so the bridge is not touched and no bridge restart is needed. `hand.js` keeps its
   long poll.

## Out of scope

The world macros (`foundry-macros/`: DM Tools, YouTube Music, the sandbox setup) and `dm-kit/foundry/` scripts keep
the page's own timers: the DM runs them through Foundry MCP in the hidden Claude login, which is headless and never
hidden. A browser tab that Chrome itself freezes (Energy Saver, Memory Saver): a frozen page runs nothing, worker included.
That happens to tabs in Chrome, never to the Foundry app's window. Foundry's own timers and other modules' (core, Foundry Tube, Sequencer, Dice So Nice). Drawing: a minimized window
draws nothing (no animation frames), which nobody sees; an effect that waits for a frame there still waits (none of
this module's code waits on frames). The sound lock after a reload (only a click in the window lifts it). Making the
window audible to dodge the rule. The players' own browsers beyond this same module. A missed opening (#27) or a fight
test's 70 s wait (#33, a189b8d) are not rewritten here; they become plain re-runs once this passes.

## What it touches

`dm-kit/voice/foundry-module/malus-narrator/`: new `clock.js` and `clock-worker.js`; one import line in each of the 26
other files that use timers (`gm-screen.js` and its kin swap `globalThis.setInterval` for the imported name);
`health.js` adds `clock` to its report. New `tools/test/clock.test.mjs`, `tools/test/hidden-window.browser.mjs` and
`dm-kit/build-test/hidden-window/test-hidden.mjs`. Shares `panel.js`, `combat.js` and `fight.js` with the queued
builds (#57, #56, #54): one import line each, so this goes first and they start from it. No bridge, world, macro or DM
kit instruction change.

## How to check it worked

In the cloud, before the push: the whole node suite (`node --test tools/test/*.test.mjs`, the new clock test in it),
`node --check` on each changed file, and `xvfb-run -a node tools/test/hidden-window.browser.mjs` (about 2.5 minutes).

On the PC (the PC step), with no player in the game, after the sync, the deploy check and
`node dm-kit/build-test/reload-gm/reload-gm.mjs --if-stale`:
`node dm-kit/build-test/hidden-window/test-hidden.mjs` (up to about 12 minutes; run it in the background when the
session's commands are cut at 10). Dustin minimizes the Foundry app before it starts and leaves it minimized for the
whole run, with nothing playing in it; the test says so first and waits. Minimized, not covered: whether the Foundry
app counts a covered window as hidden is not proven. Exit 0 all passed, 1 a FAIL (a fix is owed), 2 not proven (the
window was not hidden long enough or not held back: run it again; no fix is owed).

0. The table's window (Dustin's Gamemaster login, not the Claude login: the report's `reportedBy`) runs this build:
   its health report has `clock` and the clock is `worker`.
1. The window has been hidden for at least 5.5 minutes (the test waits up to 2 minutes for it to go hidden, then up to
   7 minutes from then, and says what it is waiting for).
2. Over 3 minutes hidden, its health reports come at most 25 s apart (it sends one every 20 s; #27's run saw 52 s and
   more).
3. Over the same minutes its clock still ran on its worker and its jobs were at most 3 s late, while its plain page timer was held back by at least
   20 s: the browser was holding the window back and the clock kept time. A page timer that was not held back means
   the run proved nothing (sound playing there, or not hidden long enough): "not proven", exit 2, run it again.
4. A ready check marked "test" (the DM is never told) in the conversation the window's panel follows (the scene that
   Dustin's Gamemaster user views, read through the Claude login): the window tells the bridge who is expected within
   8 s (by its panel's poll), and the test cancels it; the window must still be hidden then. Last, as it may chime. A
   ready check already open is left alone, and a check that can't run (nobody expected) makes the run "not proven".

Then, at the next real night or sandbox fight, the DM's `> Combat:` and `> Attack:` lines come within a couple of
seconds with the Foundry app covered.
