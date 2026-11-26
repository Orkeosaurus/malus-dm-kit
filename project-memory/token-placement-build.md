---
name: token-placement-build
description: Token placement Build 1 (#2), 2026-11-26: what was built, where it lives, the seven-rays-inn wall shift found, what is owed
metadata:
  type: project
---

Thread "Build token placement" (Opus, 2026-11-26, Dustin "work on 2 and 24"). Brief project-files/briefs/token-placement.md.

**Built (cloud, all tests pass; PC step OWED, held until the round-end build's PC step finished):**
- `dm-kit/foundry/placement.js`: pure engine (free points, rooms by flood fill, routes round walls/doors/furniture
  scaled by token size, out of sight, wall snap, findings + fix, place by role/at, stand spots from furniture with
  `spot`). `placement-roles.json` roles. Tests: tools/test/placement.test.mjs, scene-maker-place.test.mjs (mock Foundry).
- Scene Maker: cast {role, at, of, together}; new move {who, to?, role?, way?, open?, key?, shut?, force?, line?, by?}
  (NPCs only; opens doors on the way only with open/key; line: true answers "ok: ..." for #24's npc.js; by rides as
  option malusNpc); spot {name, at} / {op: forget}; check {fix?, all?}; fuller where; dress keeps props off walls and
  tokens, mount: "wall" pieces hang flat; open places the party by the engine.
- Marks: seven-rays-inn marked in map-catalogue.json (drawn from the pack scene start + picture staged from the PC;
  all pen stalls are painted occupied, so horses go to the pen's open ground). make writes rec.marks
  (scene-maker-dungeon.js marksOf); made places from before get ROOMS only (furniture not trusted from a remake);
  build writes room marks. prop-library pieces got walk / mount / spot.
- Sandbox: start.json people/horses/rat/hirelings placed by role/at via SM move force.
- Check Malus: "Map marks" line lists ready maps opened as places with no marks.
- PC test: dm-kit/build-test/token-placement/test-placement.mjs (--cleanup bins zz Placement scenes).

**Found:** seven-rays-inn's pack walls sit 64 px left and 4 px up of its art (drawn for grid 128, scene grid 100).
Catalogue `shift: [64, 4]` moves walls and lights when open copies it; the sandbox hub gets it when rebuilt. Build 2
should check the other EiS pack maps for the same.

**Owed:** PC step; dm-kit/CLAUDE.md guide lines (Using Foundry: cast/move, raw tools last resort, check); Build 2
(other 69 maps marked, check {all} report). Related: [[token-placement-design]], [[sandbox-design]], [[build-queue]]
