---
name: token-placement-build
description: Token placement Build 1 (#2), 2026-11-26: what was built, where it lives, the seven-rays-inn wall shift found, what is owed
metadata:
  type: project
---

Thread "Build token placement" (Opus, 2026-11-26, Dustin "work on 2 and 24"). Brief project-files/briefs/token-placement.md.

**PASSED and LIVE 2026-11-26 at b3bee11** (four PC steps; guide lines in dm-kit/CLAUDE.md pushed after). What the PC
steps found and fixed: in v14.370 a plain token update({x, y}) is cut at walls like move(), so the Scene Maker puts
tokens with move() + constrainOptions.ignoreWalls (putToken); a spot just outside a wall must start on its own side;
a way in's door: stand on the way in's side; tokens overlap as squares, no overlap allowed; Foundry may return
created tokens in another order (cast pairs by name); the sandbox build deletes every sandbox scene, so the PC test
builds the sandbox first. Test scenes "zz Placement test/dungeon/village" kept on the PC for Dustin's look;
`test-placement.mjs --cleanup` bins them.

**Built:**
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

**Open (not bugs):** a patron may sit at the smith's bench in the smithy while taproom seats are free (Dustin's
call); "a sleeper by a bed" untested (made maps have no beds); sandbox PC copies still use the old start spots and
can overlap a little. **Build 2:** the other ready maps marked (check the EiS pack walls for the same shift),
check {all} report. Related: [[token-placement-design]], [[sandbox-design]], [[build-queue]]
