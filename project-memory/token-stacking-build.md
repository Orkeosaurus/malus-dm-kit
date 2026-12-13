---
name: token-stacking-build
description: Token stacking #106 as built, PASSED 2026-12-13: files, what was checked, Foundry 14 facts found, what is owed
metadata:
  type: project
---

Thread "Stop tokens stacking on one square" (Fable medium, 2026-12-12 to 12-13). Design: [[token-stacking-design]].
**LIVE, PASSED 2026-12-13 (8:53 PM ET 12-12).** Main: 68d05d7 (build) to fd55e86 (last fix).

**What was built:**
- `dm-kit/foundry/placement.js`: the one rule (`stacked`, `mayShare`, `squaresOf`, `stackPlan`) and engine
  `stacks`, `stepAside`, `unstack`. Exceptions: a gone token, a dead foe's body, rider + mount, people on a vehicle.
- Scene Maker: action `unstack`; `reveal` steps a hidden NPC aside before it shows; a walk cut short ends on the last
  free point of its path or "stays where it is"; `rebuild` looks the map over. sandbox.js: `freeSpot` searches the
  whole map and makes no token on a full one ("LEFT OUT"); the reset looks the hub over.
- Narrator module: new `stack.js` + `stack-engine.js`. Every window refuses a player's drop on a taken square
  ("<name> is standing there."); the table GM's window watches and makes a stacked NPC step aside, tells the digest;
  two PCs are told, never moved; a PC on a hidden NPC gets one quiet digest line. `combat.js` looks at a fight's
  start. `practice.js` refuses a stand-in's move onto a taken square and records `stack` events.
- `practice_checks.py`: check `stack` every night (left standing = break, step aside = note with its route).
- Guide: `cast` puts tokens on a map (not `manage-actors` place); two lines on stacking. Guide 148,610 of 149,000.
- PC test `dm-kit/build-test/token-stacking/test-stacking.mjs` (`--only N,..`, `--cleanup`, `--only 16` = a read of
  Foundry's draw order). `MalusStack` on every window; the watcher keeps a trace the test asks for over the socket.

**Checked on the PC (run 5, fd55e86):** 55 PASS, 0 FAIL, all 15 brief checks; unit tests 1233 OK; picture (run 4)
showed 9 tokens, none sharing; test scene binned. World backups before each run.

**Foundry 14.370 / WFRP4e 10.1.2 facts found (keep):**
- `preMoveToken` fires on the mover's window for move(), arrow keys, a drag and a plain update; `false` refuses.
- A token's `sort` on the document is a RANK Foundry works out itself; a written value stays in `_source.sort` and
  is never drawn by. Draw order is set on each window by a setter on the token picture's `mesh.sort` (rank + kind).
- A window that is not on screen plays no walk: there `td.x`/`td.y` stay where the walk began. Read
  `td._source.x/y` for where a token stands (watch.js already did).
- A rider's mount is on the rider's ACTOR: `system.status.mount {id, mounted, isToken, tokenData: {scene, token}}`,
  no token flag. WFRP4e does not carry the mount's token along when the rider's moves.
- A watcher fire clears every stack on the map, so a test that plants one must stop routines first.
- The sandbox reset takes cast NPC tokens off other sandbox scenes (a test scene flagged `tutorial` loses them).
- World CLI pairing was lost again 12-13; re-paired on Dustin's card tap (34c8a4a1); see [[world-cli-build]].

**Owed:** three practice nights in a row with no "two tokens on one square" break. Not proved by a real mouse
drag (the drag's own call was). Dustin's Gamemaster window was reloaded several times by the PC step.

Related: [[practice-slips-build]], [[build-queue]], [[pc-step]]
