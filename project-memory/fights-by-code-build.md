---
name: fights-by-code-build
description: Fights by code (#32) build state - ON MAIN at b5505a1 since 2026-11-21 23:30 UTC, untested until its PC step (Remote Control asked); how its tests run
metadata:
  type: project
  modified: 2026-11-21T05:01:46.797Z
---

Built 2026-11-21 in thread "start work on all the haiku issues" (the Haiku usage builds thread; order #34, #32, #35, #33). Brief `project-files/briefs/fights-by-code.md`, its "Choices made in the build" written; "What the probe found" is filled in the PC step.

**State:** pushed to main 2026-11-21 ~23:30 UTC as b5505a1 (rebased onto 8e27f9c, after #25 Build 3 and the GM screen #41). PC step asked through Remote Control the same minute (PC showed offline): probe, test-fight, play-fight. 2026-11-22 04:40 UTC: steps 1-3 and 374 unit tests passed on the PC; Start Malus ran on Dustin's "start" (backup malus-2026-11-21_233832) but Foundry could not launch: drive G: (Foundry's install) was missing; asked Dustin to plug it in. Start Malus logs "foundry started" even when the launch fails (small bug, not filed yet). Code review done; findings fixed. #32 touches bridge.py only in the SANDBOX_PROMPT constant's last sentence.

**What it is:** `malus-narrator/fight.js` runs on the table GM (falls back to the Claude login via game.users.activeGM). Every attack is the system's own opposed test, applied once with actor.applyDamage. A guard on `wfrp4e:applyDamage` aborts the card's Apply Damage for results the engine owns. The engine rolls crits and Oops!, moves Advantage, sets Prone and defeated at 0 Wounds, and sends the DM one `[Fight, from the DM Helper...]` line. New DM lines: `> Attack: <NPC> on <token>`, `> Damage: <token>, N`, `> Test for <PC>: Attack on <token>`. A PC's defence is the player's: Defend buttons or the sheet (Rule Zero). World setting `malus-narrator.fightEngine`, default on.

**PC step scripts** (`dm-kit/build-test/fight-engine/`): `probe.mjs` (read only), `test-fight.mjs` (quiet, set dice, checks 2/3/4/6), `play-fight.mjs` (the DM in the loop, check 5, real DM turns). Test channel: `MalusFight.ask(run, args)` over the module socket, GM only.

**Lesson:** in the cloud, run `dm-kit/build-test/failed-tests/test-failed-tests.mjs` only with `--no-turn`. Without it, it starts a real DM turn and spends usage.

Related: [[build-queue]], [[haiku-small-jobs-design]], [[dm-usage-cut-design]], [[npc-state-movement-design]], [[failed-tests-no-prone]]
