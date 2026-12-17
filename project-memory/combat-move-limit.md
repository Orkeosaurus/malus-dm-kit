---
name: combat-move-limit
description: Combat move limit #115 (a player's PC cannot move past its Run in a fight): Dustin's ask, questions, design, Foundry 14 facts, build state
metadata:
  type: project
---

Thread "Stop PCs moving past their combat move" (Fable, design + build, 2026-12-17). Dustin 12-17 3:37 AM ET: "could
you make it a change so that a player cant move their character when theyve gone as far as they can in combat".
Brief `project-files/briefs/combat-move-limit.md`, spec issue #115.

**Four questions put to him 12-17, each with a recommendation; NOT answered yet (built on the recommended ones):**
1 moves off a PC's turn come out of the same Round's allowance (alt: refuse off-turn moves); 2 Gundrik is held in
Dustin's own Gamemaster window when dragged, other tokens never; 3 a mounted PC is held to the mount's Run; 4 PC test
at the next free slot on his yes (alt: end of queue). When he answers, record it here and don't re-ask.

**Design:** Core p. 165: a Turn's Move is up to Run (4 x M yd); a sprint (the Action, Average Athletics) adds Run + SL.
A player's move of their PC (or the mount it rides) in a fight on a battle map is refused WHOLE with one line to that
player ("That is too far: X has 6 yd of movement left this Round (10 of 16 yd moved)."); code never picks a PC's
square. Limit = `npc-rules.js allowance()` (same as NPCs: Stunned half, Prone crawl, Entangled/Surprised/Unconscious
none). DM line `> Do: yards <PC>, sprint <SL> | +<N> | again`. GM windows never held, but the PC played from one when
dragged. The DM is told nothing.

**State 12-17:** CODED, cloud tests green (1,816 node, 1,494 panel), branch `claude/project-thread-nakcc3`
(7bf06c2 + c91e9f5), NOT on main, PC test waits on his yes. Files: narrator module `move-limit-engine.js`,
`move-limit.js` (`MalusMoveLimit`), `do.js` + `do_lines.py` (form `yards`), `npc.js` pcMoved, `practice.js`; guide row
+ `guide/fights/npc-turns.md` (fight_start parts now 8,093 of 8,192 bytes) + players' guide; PC test
`dm-kit/build-test/move-limit/test-move-limit.mjs`. Bump BUILD in the engine on every change.

**Foundry 14.370 facts (read from the PC's own source, read-only; keep):**
- A started combat records every combatant token's path in `_movementHistory` and clears EVERY fighter's at EVERY turn
  start: `Combat#_clearMovementHistoryOnStartTurn(combatant, context)`, protected, made to be overridden; WFRP4e does
  not. The build narrows it to the fighter whose Turn starts (fights only), so the count is the Round's.
- A Turn starts only on a step FORWARD of the tracker; `combat.update({turn})` to a lower index fires no turn events
  (so a PC test steps with `nextTurn()`).
- `preMoveToken(doc, movement, op)`: initiating window only, `false` cancels the whole move; `movement` has `method`
  (api, config, hud, dragging, keyboard, paste, undo), `passed`/`pending`/`history.recorded` with `distance` and `cost`
  in scene units; the hook's history is from BEFORE the move.
- Foundry's `cost` is no count: 0 in a window that has not drawn the token (`!rendered`), and climb/crawl are priced
  double (`costMultiplier: 2`). The build weighs each leg's distance by its movement action instead.
- An undo is `revertRecordedMovement()`, method "undo"; it rewrites the history.
- WFRP4e 10.1.2's ruler (`TokenRulerWFRP`) colours green to Walk, yellow to Run, red past it, from
  `actor.system.movementDistance`; its ranged "moved" modifier reads `token.movementHistory`.
- Recording uses `game.combat` (the viewed encounter) to find the combatant.
- mounts #111's carry moves tokens in the table GM's window by "api" with `ignoreCost` (that only lifts the max cost).

**Owed / not proved in the cloud:** the PC step (8 checks); whether a player's Ctrl+Z works at all (players' guide says
it does: fix the text if not); a real mouse drag and the ruler's colours (his look at a sandbox night); a mounted PC
(unit tests only, until mounts #111's PC test).

Related: [[token-stacking-build]], [[rule-zero-slips-build]], [[mounts-build]], [[build-queue]], [[pc-step]]
