---
name: drunk-mode-build
description: Drunk mode #182: state of the build, its PC test, how drinking by code works
metadata:
  type: project
---
Thread "Build drunk mode", `cmsg_01KARzM13gEMfH6PzGapfBBVB3zDhA5f1WG34xK2oi3awJ`. Ran on Opus 5.6, not Fable.

**STATE 1-1: CLOUD-DONE on branch claude/project-thread-d7bscr, NOT on main.** Reviewed twice, cloud checks green, no clash with main (7dab1d9). Its PC test (about 25 minutes, a guess; no DM turn; nobody needed at the PC) has Dustin's YES (card, 1-1 4:37 AM ET, "Yes, at its turn in the line"; don't re-ask) and waits for its turn: after holy days (#191). Steps: repo `project-files/briefs/handoff-drunk-mode.md`.

**What it does:** the DM writes `> Do: drink <PC>, ale` on the player's word (also `strong`, `weak`, a difficulty, or `sober` to take it all back). Code gives the Consume Alcohol Test, puts the system's own effects on the sheet, and runs Stinking Drunk (the player's die), sobering up and the hangover by `pass`. On that player's own screen the map sways and spoken lines read slurred; the DM gets them as typed. One switch per player.

**Ours, not the book's:** weak = Average (+20), strong = Difficult (-10); the book gives no number.

**Good to know:**
- A `pass` is never stopped by a drinking Test (food and sickness do stop it): each Test lands by its own hour, however late it is rolled.
- The system takes a Condition off by lowering its number first and deleting it at 0: a guard on deleting alone comes too late.
- The chat log is drawn before a module's "ready" code: buttons on old cards need drawing once at the start, or they are dead after an F5.
- For slow mail (#183): `dm-helper.js` changed at `pass`, `dueParts` and the loader lines; `do.json` was not touched.

Related: [[ideas-design]], [[build-queue]], [[holy-days-build]]
