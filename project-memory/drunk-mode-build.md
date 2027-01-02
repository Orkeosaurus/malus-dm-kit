---
name: drunk-mode-build
description: Drunk mode #182: LIVE, PASSED 1-1; how drinking by code works, what is owed
metadata:
  type: project
---
Thread "Build drunk mode", `cmsg_01KARzM13gEMfH6PzGapfBBVB3zDhA5f1WG34xK2oi3awJ`. Ran on Opus 5.6, not Fable.

**LIVE, PASSED 1-1 about 5:48 AM ET** (on main as 1615f9d; no game file mended after the first deploy, three slips of the test script were; his card "Yes, at its turn in the line"). Test 56 of 56, the sickness test 55 of 55. #182 closed.

**Owed:** his look at a sandbox night (does the slow sway feel right; repo `project-files/playtest/sandbox-night.md`, stop 1).

**SPEECH BUBBLE SLURRED TOO: LIVE, PASSED 1-1 about 8:30 PM ET** (9ece872, first run: 58 of 58, the bubbles' own test 15 of 15; his card "Yes, at the end of the PC line"). `drawnText` in drunk-view.js, asked by bubbles.js. Not seen in Foundry: a slurred line at the bottom of the screen, for a speaker with no token on the map (unit-tested).

**What it does:** the DM writes `> Do: drink <PC>, ale` on the player's word (also `strong`, `weak`, a difficulty, or `sober` to take it all back). Code gives the Consume Alcohol Test, puts the system's own effects on the sheet, and runs Stinking Drunk (the player's die), sobering up and the hangover by `pass`. On that player's own screen the map sways (about 1.3 degrees each way at the worst) and spoken lines read slurred; the DM gets them as typed. One switch per player.

**Ours, not the book's:** weak = Average (+20), strong = Difficult (-10); the book gives no number.

**Good to know:**
- A `pass` is never stopped by a drinking Test (food and sickness do stop it): each Test lands by its own hour, however late it is rolled.
- The system takes a Condition off by lowering its number first and deleting it at 0: a guard on deleting alone comes too late.
- The chat log is drawn before a module's "ready" code: buttons on old cards need drawing once at the start, or they are dead after an F5.
- PC test scripts: after `reloadClaude()` run `await inPage(install)` again (fight-lib.mjs); `actor.effects` is a collection, spread it before `flatMap`; a player window's dry run does not hold `/ooc` lines, the table's window sends them to the DM.

Related: [[ideas-design]], [[build-queue]], [[holy-days-build]]
