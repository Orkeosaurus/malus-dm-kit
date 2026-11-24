---
name: hidden-window-clock
description: Issue #52 FIXED 2026-11-24 - the narrator module's timers run on a worker clock (clock.js) so a minimized or covered, silent Gamemaster window keeps time; PC step PASSED at c60af6a; a real-fight check is owed
metadata:
  type: project
  modified: 2026-11-24T06:54:44.370Z
---

Thread "Keep Foundry working when its window is covered" (2026-11-24). Dustin's "ok" put #52 first in the build
queue, ahead of #57, #56, #54. Brief `project-files/briefs/hidden-window-timers.md` (design reviewed on Fable:
"sound; build it"; built on Opus; no Dustin decisions were needed, every decision in it is a technical reading).

**The cause:** Chrome, and the Foundry app (Electron), runs a page's chained timers about once a minute once it has
been hidden 5 minutes and silent for 30 s. Reproduced in cloud Chromium; a dedicated worker's timers are NOT held back,
and its message wakes the page at once.

**The fix:** `malus-narrator/clock.js` + `clock-worker.js`: one worker per window keeps the times. Every module file
imports `setTimeout`/`setInterval`/`clearTimeout`/`clearInterval` from `./clock.js` by those same names (one import
line; call sites unchanged). `reload.js` alone keeps the page's own timers (it must not depend on another file). Node
tests and a failed worker fall back to the page's own timers. A NEW FILE IN THE MODULE THAT USES A TIMER MUST IMPORT
THEM FROM ./clock.js: `tools/test/clock.test.mjs` fails otherwise. `health.js` reports `clock` (kind, visibility,
hidden seconds, clock lateness and a plain page timer's lateness over 3 min) in GET /health.

**PASSED on the PC 2026-11-24 at c60af6a**, first run, no approval prompt: `node dm-kit/build-test/hidden-window/test-hidden.mjs`
(Dustin minimizes the Foundry app; up to 12 min; exit 2 = not proven, rerun). Hidden 332 s; reports at most 20 s
apart; clock jobs 0 ms late while the page's own timer was held back 59 s; test ready check answered in 0.8 s. Cloud:
`xvfb-run -a node tools/test/hidden-window.browser.mjs` (2.5 min, real hidden Chromium page).

**Owed:** at the next real night or sandbox fight, `> Combat:`/`> Attack:` lines arrive within a couple of seconds
with the Foundry app covered. Covered (not minimized) counting as hidden in Electron is unproven. Not done (later if
needed): a Check Malus light for `clock: timers`. World macros keep page timers (they run in the headless Claude login).

Related: [[session-opening-build]], [[fight-desk-build]], [[build-queue]], [[reload-gm-window]], [[pc-step]]
