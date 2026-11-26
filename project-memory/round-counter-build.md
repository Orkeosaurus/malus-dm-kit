---
name: round-counter-build
description: Round counter outside a fight, #75 Build 2 (thread "Build the fight round end", 2026-11-26): what it is, its commit, its PC step state
metadata:
  type: project
  modified: 2026-11-26T23:59:00.000Z
---

Spec #75, brief `project-files/briefs/round-end.md` ("Build 2"), decided in #66. Pushed to main **f5134b6**
(2026-11-26 ~22:00 UTC). **NOT PROVED: its PC step is owed**, queued after Handouts and DM in chat. Main holds it
untested; the sync makes it live when no player is in. When its PC step ends, message the Token art Build 2
thread (cmsg_01KARzM13gEMfH6PzGapfBBV5DNdLK352KfTqk1eXetFtw) that the PC is free: it goes next (coordinator, 11-26). Also tell Do-lines Build 2
(cmsg_01KARzM13gEMfH6PzGapfBBVKzZVZTN5uYaTSrUhNEey76): it holds its push (bridge.py, dm-kit/CLAUDE.md, watch.js...) until this passes. And NPC movement #24
(cmsg_01KARzM13gEMfH6PzGapfBBVRs2mHfMyQq5Bhj7zt8jo6Y) holds its push until told the PC step is over.
PC step 1 (22:24 UTC 11-26, at a652f14): Foundry's _onCreate threw for an encounter made started, a PC on twice, a
Bleeding clot; fixes 7718048. PC step 2 (22:41 UTC, at e1e2b26): 50 PASS / 7 FAIL; warhammer-lib's own updateCombat
hook takes {round: 1, turn: 0} with no direction as a fight starting and threw on an empty encounter; the DM moved 3
rounds on a PC at 2 Wounds with no warning; the rest the test's own. Fixes PUSHED **1be2d06** (main and branch):
made with turn 0, moved by round alone; the opened line names each ticking PC with Wounds and asks for the warning;
dm-kit/CLAUDE.md's rule broadened. PC step 3 owed AFTER Do-lines B2 (on the PC from ~22:50 UTC) messages it is off.
When step 3 ends, tell Do-lines B2, NPC movement #24 and DM in chat B2
(cmsg_01KARzM13gEMfH6PzGapfBBV9gfjGoaj24SM9DLJ3Easac).

**What it is:** `rounds-engine.js` (pure) + `rounds.js` (Foundry), loaded by round-end.js's init. A counter is an
encounter flagged `flags["malus-narrator"].counter = {by: "code"|"dm", why, at}`, created unstarted with turn 0, then moved by its round alone with
turnEvents off (no combatStart lists, no _onCreate throw). It runs in Foundry's active GM window (the hidden login). It opens when something ticks (Bleeding,
Poisoned, Ablaze, Stunned, Broken, Blinded, Deafened, a real Fear) on a token of the players' scene that goes on it (an
NPC, or a PC in the game) and no fight runs there; it opens at the fight's round when a fight ends with something
ticking (Blinded/Deafened keep their parity count). A code counter closes once nothing on it ticks; the DM's stays.
Rounds move only by `> Do: round next [N]` (max 10): every turn stepped, then waits for Build 1's pass (Hook
"malusRoundEnd"); stops at a fall or a PC test left open. The Do answer comes at once; facts ride /round-end.
`> Do: round start <why> | add <token> | end`. `> Combat: start` takes the counter's encounter (flag off, round kept).
`isFight(c)` (started and not the counter) is now every "is a fight on?" check in the module. DM Helper `pass` is
refused while anything ticks on the players' map, fights too; with nothing ticking it closes an idle counter.

**PC step hooks:** `MalusRounds.hold` (opens nothing by itself; the fight harnesses' setupFight and
test-round-end.mjs set it and let it go), `.lines`, `.log`, `.moving`, `.strip()`; `combat.js` exports `combatLine`.
PC step script: `dm-kit/build-test/round-end/test-counter.mjs` (checks 1-8, `--no-dm` skips the DM turn); run
reload-gm.mjs --if-stale and restart the bridge first. Check 2 records how far a round moves Foundry's clock.

Related: [[round-end-build]], [[round-end-design]], [[build-queue]]
