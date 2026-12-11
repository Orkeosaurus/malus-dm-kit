---
name: token-stacking-design
description: Design "Stop tokens stacking on one square" (2026-12-11): the routes that stack, the six questions put to Dustin, the draft brief
metadata:
  type: project
---

Thread "Stop tokens stacking on one square" (Fable design, 2026-12-11). Dustin, watching the practice fight on The
High Road: he could not find Gundrik, the hireling Hildric Venbruck's token was drawn on top of him (the practice
test's planted one-square move put Gundrik on Hildric's square; the practice-players thread moves the planted move
to an empty square). He wants it prevented generally: no code stacks two tokens on one square.

**Found in the code (main 0510878):** the placement engine (`dm-kit/foundry/placement.js` free/nearestFree) never
picks a taken square, and Scene Maker cast, move, open, arrivals, follow, routines, the squares pass all use it.
Routes that skip it: (1) a player's own drag and the practice stand-in's move (`practice.js` move, `besideOf`,
`moveBy`): no check; (2) the DM's raw Foundry tools (`manage-actors` place, `move-token`, `update-token`): no check,
and dm-kit/CLAUDE.md still names `manage-actors` place in three lines (fight start, "Using Foundry", hiding);
(3) `sandbox.js` restoreScene and the Scene Maker's rebuild put NPCs back on start squares while PCs keep theirs;
(4) `sandbox.js` freeSpot returns the taken point after 6 full rings; (5) a walk cut short in a fight (scene-maker
`move`, `short > 0`) keeps the cut point when no free square is inside the allowance, and a square can be taken
while a walk plays; (6) `> Combat: start` checks nothing. The follow routine walks only when the follower is more
than 2 yd away, so a hireling never steps aside. Engine counts hidden tokens as taken, gone ones not; dead ones yes.
Foundry v14 `preMoveToken` runs on the mover's own client and can only refuse (return false), not change the end.
Travel and town maps already fan the party in a ring (`travel.js` syncTokens). NOT checked (PC was unreachable):
how WFRP4e 10.1.2 draws a rider and its mount; the PC step reads it.

**Asked 12-11 (round 1, six questions, each with a recommendation):** 1 a player's drop on a taken square is
refused with one line, code never picks a PC's square; 2 an NPC that ends on a taken square by a route outside
the Scene Maker steps to the nearest free square by itself, DM told quietly, a PC never moved; 3 a dead foe's body
does not take its square and is drawn underneath, a PC who is down still takes theirs; 4 a drop onto a hidden
NPC's square is allowed, DM told quietly, the NPC steps aside before it is shown; 5 only rider + mount and people
on a cart/coach/boat token may share, no DM override; 6 one build right after #103 and the practice-night slips
fix, ahead of practice players Build 2. **ANSWERS: "ok" to all six as recommended (Dustin 2026-12-11, 4:10 AM ET).
Don't re-ask.**

**Told, not asked:** code placing an NPC keeps token placement R1-4 (nearest free, said in words); PC tokens always
drawn above NPCs; a look for old stacks when a map opens and when a fight starts (NPCs step aside, two PCs are told,
never moved); Dustin's GM hand is never refused; travel/town maps keep their ring; practice report gets a
"two tokens on one square" check.

Brief: `project-files/briefs/token-stacking.md`, READY TO BUILD (12-11), spec issue #106 (`ready-for-agent`), one
build (Opus), queued in [[build-queue]] as 9c-fix3. Blocked by #103, #105 and #100 Build 1's PC step. Design in
short: one "stacked" rule in placement.js; `preMoveToken` refuses a player's drop on every window; one watcher
(new stack.js) makes a stacked NPC step aside and tells the DM on the digest; a look when a map opens, at a fight
start, after a reset or rebuild; draw order by `sort`; the guide says `cast`, not `manage-actors` place.

Related: [[token-placement-design]], [[square-grid-design]], [[npc-state-movement-design]], [[practice-slips-design]]
