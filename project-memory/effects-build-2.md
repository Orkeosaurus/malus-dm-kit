---
name: effects-build-2
description: Effects Build 2 (#50: spells, prayers, miscasts, Ablaze, named effects); first PC run at b305267 mostly passed, fixes pushed 812e90f 2026-11-27 (each screen plays its own copy); second PC run owed, main untested
metadata:
  type: project
  modified: 2026-11-27T09:32:31.924Z
---

**Effects Build 2: pushed to main at b305267, then fixed at 812e90f (2026-11-27)**, thread "Build effects Build 2"
(Dustin: "work on the open ones", "you might want to consult the winds of magic book", "go"). **Not yet passed:
main holds 812e90f untested until its second PC run passes.** Brief `project-files/briefs/effects-you-can-see.md`
("### Build 2" and "### Build 2, after the first PC run").

- Colours from Core pp. 230-232 and Winds of Magic: **Ulgu is GREY**, Hysh white (ColorMatrix filter on a coloured
  circle). First PC run: both read right on screen.
- **First PC run (b305267): 380 of test-magic's checks passed; six failed, four causes**, all fixed at 812e90f:
  1. **Every piece after the first came late on every screen.** Sequencer times a sequence in the window that plays
     it and pushes each piece as it starts; the engine's Gamemaster window is covered at the table and its chained
     timers run about once a minute ([[hidden-window-clock]]). **Fix: the engine sends what plays, where and for
     whom over the module socket; EACH SCREEN PLAYS ITS OWN COPY** (forUsers = that user alone), a window not seen
     plays nothing, a user Sequencer won't let play one gets it the old way. Sequencer's own `play({remote:true})`
     is broken in 4.3.0 (fixed in 4.3.1, not installed). Ablaze flames stay the engine's.
  2. **WFRP4e talents have no specification field**: "Arcane Magic (Fire)" carries it in the name.
  3. **Sequencer shows a GM a faded copy of effects played for others**: hidden when that GM's own switch is off.
  4. **Sequencer keeps kept effects in a journal entry "sequencerDatabase"**, not on the token.
- Ablaze is a locked, idempotent sync; a player's own switch restarts the flames. Setting `fightEffects` is named
  "Effects on the map". DM Tools `effect` is also a `> Do:` line.

**SECOND PC STEP (next):** sync, deploy, `reload-gm.mjs --if-stale`; `node dm-kit/build-test/effects/probe.mjs`
(reloads the hidden login itself; checks permissions-effect-create); `test-magic.mjs` (8a-8k, reloads the engine's
window for 8j); `test-effects.mjs` (check 7's pixel counts were the Build 1 failures). Read the circle screenshots.

Related: [[effects-design]], [[build-queue]], [[pc-step]], [[hidden-window-clock]]
