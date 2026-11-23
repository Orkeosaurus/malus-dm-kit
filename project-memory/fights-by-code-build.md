---
name: fights-by-code-build
description: Fights by code (#32) PASSED its PC step 2026-11-23 at ef7981e (after a reopen for a PC's Critical Wound test), live, issue closed; the fixes on the way; how its tests run
metadata:
  type: project
  modified: 2026-11-23T09:50:00.000Z
---

Built 2026-11-21 in thread "start work on all the haiku issues" (the Haiku usage builds thread; order #34, #32, #35, #33). Brief `project-files/briefs/fights-by-code.md`, its "Choices made in the build" written; "What the probe found" is filled in the PC step.

**State:** on main since b5505a1 (2026-11-21); four PC steps 2026-11-23, the fourth PASSED ~03:35 UTC (ef7981e), #32 closed. Fixes on the way: openTable posts table rolls with hideDSN (Dice So Nice never draws in a minimized GM window), afterCrits waits for a crit's own Wounds, putCrit sends a PC's crit test to their player's window (Up in Arms crits open a test dialog). Seen: Blood Rot roll error (#49). LESSON: after a push that changes fight.js, Dustin's Gamemaster window needs F5. Start Malus keeps 10 backups and prunes labelled ones too.

**Findings from #50's first PC step (2026-11-23), fixed at 55db0a8 (guide text and play-fight 5a/5b only), PC step owed (one play-fight run, via the coordinator):** Oops! is only rolled, so the DM plays it (toggle-token-condition, whose "still missing ... after setting it" means it is on: no read, no retry, nothing said at the table); a fleeing last foe: remove, end, ask the PCs (who follows is theirs). Open: a Core Pistol from "> Attack:" threw "reading 'corruption'" in the GM window; stack awaited from the effects thread.

**What it is:** `malus-narrator/fight.js` runs on the table GM (falls back to the Claude login via game.users.activeGM). Every attack is the system's own opposed test, applied once with actor.applyDamage. A guard on `wfrp4e:applyDamage` aborts the card's Apply Damage for results the engine owns. The engine rolls crits and Oops!, moves Advantage, sets Prone and defeated at 0 Wounds, and sends the DM one `[Fight, from the DM Helper...]` line. New DM lines: `> Attack: <NPC> on <token>`, `> Damage: <token>, N`, `> Test for <PC>: Attack on <token>`. A PC's defence is the player's: Defend buttons or the sheet (Rule Zero). World setting `malus-narrator.fightEngine`, default on.

**PC step scripts** (`dm-kit/build-test/fight-engine/`): `probe.mjs` (read only), `test-fight.mjs` (quiet, set dice, checks 2/3/4/6), `play-fight.mjs` (the DM in the loop, check 5, real DM turns). Test channel: `MalusFight.ask(run, args)` over the module socket, GM only.

**Lesson:** in the cloud, run `dm-kit/build-test/failed-tests/test-failed-tests.mjs` only with `--no-turn`. Without it, it starts a real DM turn and spends usage.

Related: [[build-queue]], [[haiku-small-jobs-design]], [[dm-usage-cut-design]], [[npc-state-movement-design]], [[failed-tests-no-prone]]
