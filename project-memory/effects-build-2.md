---
name: effects-build-2
description: Effects Build 2 (#50: spells, prayers, miscasts, Ablaze, named effects) PASSED and LIVE at 812e90f 2026-11-28; each screen plays its own copy of an effect
metadata:
  type: project
  modified: 2026-11-28T04:40:00.000Z
---

**Effects Build 2: PASSED and LIVE at 812e90f (2026-11-28)**, thread "Build effects Build 2" (Dustin: "work on
the open ones", "you might want to consult the winds of magic book", "go"). Brief
`project-files/briefs/effects-you-can-see.md` ("### Build 2" and "### Build 2, after the first PC run").
Thread not closed: ask Dustin first ([[thread-resolve-rule]]).

- Colours from Core pp. 230-232 and Winds of Magic: **Ulgu is GREY**, Hysh white (ColorMatrix filter on a coloured
  circle). Both read right on screen in both PC runs.
- **First PC run (b305267)**: 380 of test-magic's checks passed, six failed, four causes, all fixed at 812e90f:
  1. **Every piece after the first came late on every screen.** Sequencer times a sequence in the window that plays
     it and pushes each piece as it starts; the engine's Gamemaster window is covered at the table and its chained
     timers run about once a minute ([[hidden-window-clock]]). **Fix: the engine sends what plays, where and for
     whom over the module socket; EACH SCREEN PLAYS ITS OWN COPY** (forUsers = that user alone), a window not seen
     plays nothing, a user Sequencer won't let play one gets it the old way. Sequencer's own `play({remote:true})`
     is broken in 4.3.0 (fixed in 4.3.1, not installed). Ablaze flames stay the engine's.
  2. **WFRP4e talents have no specification field**: "Arcane Magic (Fire)" carries it in the name.
  3. **Sequencer shows a GM a faded copy of effects played for others**: hidden when that GM's own switch is off.
  4. **Sequencer keeps kept effects in a journal entry "sequencerDatabase"**, not on the token.
- **Second PC run (812e90f, GM window covered the whole time)**: probe 13 PASS, test-magic 424 PASS, test-effects
  124 PASS, no FAIL. A spell's mark lands about 830 ms after its circle, a blow's impact and blood about 940 ms
  after the swing. `permissions-effect-create` is 0 (every user plays their own copy).
- Known limit: a whispered or blind card's plan reaches every window's socket (only those it is for play it).
- Ablaze is a locked, idempotent sync; a player's own switch restarts the flames. Setting `fightEffects` is named
  "Effects on the map". DM Tools `effect` is also a `> Do:` line.
- Still open under #50: Dustin's own look at a sandbox fight and spell (#59).

Related: [[effects-design]], [[build-queue]], [[pc-step]], [[hidden-window-clock]]
