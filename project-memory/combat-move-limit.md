---
name: combat-move-limit
description: Combat move limit #115 (a player's PC cannot move past its Run in a fight), LIVE, PASSED 2026-12-17: design, answers, Foundry 14 facts, what is owed
metadata:
  type: project
---

Thread "Stop PCs moving past their combat move" (Fable, design + build, 2026-12-17). Dustin 12-17 3:37 AM ET: "could
you make it a change so that a player cant move their character when theyve gone as far as they can in combat".
Brief `project-files/briefs/combat-move-limit.md`, issue #115 (closed). **LIVE, PC step PASSED 12-17** (run 2 at
45f32c3, 44 of 44; run 1 at 866f411 had 2 fails). Main 7bf06c2 to 71197d1.

**His answers (12-17 4:26 AM ET, card "Yes, test it now ... with the four recommended answers"; don't re-ask):**
1 moves off a PC's turn come out of the same Round's allowance; 2 Gundrik is held in Dustin's own Gamemaster window
when dragged, other tokens never; 3 a mounted PC is held to the mount's Run; 4 PC test at once.

**What it does:** Core p. 165: a Turn's Move is up to Run (4 x M yd); a sprint (the Action, Average Athletics) adds
Run + SL. A player's move of their PC (or the mount it rides) in a fight on a battle map is refused WHOLE with one line
to that player ("That is too far: X has 6 yd of movement left this Round (10 of 16 yd moved)."); code never picks a
PC's square. Limit = `npc-rules.js allowance()` (Stunned half, Prone crawl, Entangled/Surprised/Unconscious none).
The count runs from the PC's own Turn to its next. DM line `> Do: yards <PC>, sprint <SL> | +<N> | again`. The DM is
told nothing. A player's undo gives yards back only until the tracker steps on. Files: narrator module
`move-limit-engine.js` + `move-limit.js` (`MalusMoveLimit`; bump BUILD on every change), `do.js`, `do_lines.py`,
`npc.js`, `practice.js`; PC test `dm-kit/build-test/move-limit/test-move-limit.mjs`.

**Foundry 14.370 / WFRP4e 10.1.2 facts (keep):**
- A started combat records each combatant token's path (`_movementHistory`) and clears EVERY fighter's at EVERY turn
  start: `Combat#_clearMovementHistoryOnStartTurn(combatant, context)`, protected, meant to be overridden. The build
  narrows it to the fighter whose Turn starts (fights only).
- A Turn starts only on a step FORWARD of the tracker; `combat.update({turn})` to a lower index fires no turn events
  (a PC test steps with `nextTurn()`).
- `preMoveToken(doc, movement, op)`: initiating window only; `false` takes only the movement fields out of the update.
  So a refused pre-move does NOT refuse an undo: its rewritten history still goes through. Refuse an undo in
  `preUpdateToken` (`options.isUndo`). `movement` has `method` (api, config, hud, dragging, keyboard, paste, undo) and
  `passed`/`pending`/`history.recorded` with `distance` and `cost`; the history is from BEFORE the move.
- Foundry's `cost` is no count: 0 in a window that has not drawn the token, double for climb/crawl. Weigh distance.
- A player's `td.revertRecordedMovement()` works in their own window (Ctrl+Z itself not pressed in a test).
- **WFRP4e's Stunned effect halves `system.details.move.value` itself.** `npc.js actorFacts` now reads the Movement
  before that cut; until 12-17 a Stunned NPC got a quarter of its yards in the Scene Maker's limits.
- WFRP4e's ruler colours green to Walk, yellow to Run, red past it; its ranged "moved" modifier reads the history.

**Owed:** a real mouse drag and the ruler's colours (his look at a sandbox night); a mounted PC (unit tests only,
until mounts #111 B2's PC test); the round counter taken over by a fight (unit test only).

Related: [[token-stacking-build]], [[rule-zero-slips-build]], [[mounts-build]], [[build-queue]], [[pc-step]]
