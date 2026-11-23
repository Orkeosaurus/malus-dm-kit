---
name: fights-by-code-build
description: Fights by code (#32) PASSED its PC step 2026-11-23 at 4b71092, live on main, issue closed; the three fixes on the way; how its tests run; the turn-order question still open
metadata:
  type: project
  modified: 2026-11-21T05:01:46.797Z
---

Built 2026-11-21 in thread "start work on all the haiku issues" (the Haiku usage builds thread; order #34, #32, #35, #33). Brief `project-files/briefs/fights-by-code.md`, its "Choices made in the build" written; "What the probe found" is filled in the PC step.

**State:** on main: b5505a1 (2026-11-21) and dabd620 (2026-11-23, PC step fixes). First PC step 2026-11-23 02:10 UTC (after the G: drive, Foundry's install, came back): unit tests, each hit once, double damage gone, sheet Dodge once, play-fight (DM in the loop, 1.29 requests a fight turn vs 1.32) all PASSED; failed: probe looked for resolveUnopposed on the message model (it is on game.wfrp4e.opposedHandler), the line gave Wounds before a Critical's own (the crit item's update lands late: afterCrits now waits), check 3 cut the card text before the note. Second PC step 2026-11-23 02:28 UTC: probe and check 3 PASSED; both Criticals hung: rollTable showRoll waits for Dice So Nice in the engine's (GM) window, never drawn when minimized or behind. Fix 4b71092: openTable posts the roll and reads the table with hideDSN (Critical tables, Oops!). Third PC step 2026-11-23 ~03:00 UTC: PASSED, probe, test-fight (2e: "Critical ... (1 Wounds) ... Test Bandit Wounds 12 -> 8") and play-fight (1.17 requests a fight turn vs 1.32). #32 closed with a comment. OPEN (not a failed check): in play-fight the DM gave the Bandit two attacks in a row where Gundrik's turn was due; the third result reached the DM inside the 0-Wounds alert turn; being traced in the bridge log. Start Malus keeps 10 backups and prunes labelled ones too (it removed malus-2026-11-18_232513-before-map-rebuild). LESSON: after a push that changes fight.js, Dustin's Gamemaster window needs F5 (the engine runs there). Brief's "What the probe found" written. Start Malus logs "foundry started" even when the launch fails (small bug, not filed).

**What it is:** `malus-narrator/fight.js` runs on the table GM (falls back to the Claude login via game.users.activeGM). Every attack is the system's own opposed test, applied once with actor.applyDamage. A guard on `wfrp4e:applyDamage` aborts the card's Apply Damage for results the engine owns. The engine rolls crits and Oops!, moves Advantage, sets Prone and defeated at 0 Wounds, and sends the DM one `[Fight, from the DM Helper...]` line. New DM lines: `> Attack: <NPC> on <token>`, `> Damage: <token>, N`, `> Test for <PC>: Attack on <token>`. A PC's defence is the player's: Defend buttons or the sheet (Rule Zero). World setting `malus-narrator.fightEngine`, default on.

**PC step scripts** (`dm-kit/build-test/fight-engine/`): `probe.mjs` (read only), `test-fight.mjs` (quiet, set dice, checks 2/3/4/6), `play-fight.mjs` (the DM in the loop, check 5, real DM turns). Test channel: `MalusFight.ask(run, args)` over the module socket, GM only.

**Lesson:** in the cloud, run `dm-kit/build-test/failed-tests/test-failed-tests.mjs` only with `--no-turn`. Without it, it starts a real DM turn and spends usage.

Related: [[build-queue]], [[haiku-small-jobs-design]], [[dm-usage-cut-design]], [[npc-state-movement-design]], [[failed-tests-no-prone]]
