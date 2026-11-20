---
name: npc-movement-facts
description: Looked up 2026-11-20 for NPC movement: why NPC tokens stood still in the sandbox fight (Foundry v14 cuts a scripted move at the first wall), the v14 movement options, Core p. 165 movement rules and the behaviour traits
metadata:
  type: reference
  modified: 2026-11-20T09:28:57.895Z
---

For [[npc-state-movement-design]]. Verify on the PC before building on it.

**Why NPCs stood still on 2026-11-20** (dm-kit/sandbox/findings/2026-11-20.md #14 to #20): the DM put
"Toll-keeper's cousin 1/2" on the map mid-fight with `manage-actors` (they popped in) and sent them with
`move-token` in a straight line. Both stopped 37% and 36% of the way along that line at x = 6465 px, and every
later `move-token` and `update-document` moved them nowhere ("stored the position 6465, 3247 instead of 5400,
2850", "reading it back shows no change"). Foundry v14 cuts a scripted move at the first wall, so they stood at
that wall for the rest of the fight while the words went on. A move needs a walked route, not a line.

**Foundry v14 movement (API pages on foundryvtt.com/api/v14):**
- Constrain options: `ignoreWalls` (default false), `maxDistance`, `maxCost`, `history`.
- Movement options: `method` (default "api"), `constrainOptions`, `autoRotate`, `showRuler`, `planned`,
  `animate`, `animation.movementSpeed` (grid sizes per second), `animation.duration`.
- Waypoints: `x`, `y` (top-left px), `action`, `checkpoint` (a move can be stopped or paused there).
- A token's movement data: `constrained`, `passed`, `pending`, `finished` (promise, true when it completed),
  `animation.ended`. Hook `moveToken(document, movement, operation, user)`.
- `findMovementPath` options exist; the page says nothing about gridless scenes (ours are gridless), so the
  token placement brief's own route (A* on a coarse grid) stays the plan.

**Core rules (p. 165, Moving During Combat):** a Turn is a Move and an Action. Walk = 2 x M yards, Run = 4 x M.
Charge: not Engaged, the Action must be a melee attack, +1 Advantage when the foe starts at least M yards away
and within Run. Disengage: more Advantage than the foes, or the Action on an Opposed Dodge/Melee. Fleeing: the
foe gets +1 Advantage and a free unopposed attack at +20, then Run directly away. Running (sprint): the Action,
Average Athletics, Run + SL yards more. Engaged ends after a full Round with no attack either way (p. 159).

**Creature traits that say how a creature acts (Core pp. 338-343):** Bestial (shies from fire; flees past half
Wounds unless cornered, guarding young or Territorial, then Frenzy), Territorial (fights to the death for its
ground, will not normally chase those who leave it), Stupid (Easy Intelligence
test each round or it loses Move and Action, unless a non-Stupid ally is near), Skittish (+3 Broken at magic or
a loud noise), Belligerent, Hungry, Frenzy, Hatred, Animosity, Afraid, Stride (Run x 1.5), Swarm (ignores Engaged).
