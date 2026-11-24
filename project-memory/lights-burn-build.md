---
name: lights-burn-build
description: Build of "lights that burn down" (#51), started 2026-11-23 on Dustin's "start 51"; PASSED and live at 6dffe6b (torch 20 yd from the Dwarf Bundle); code, readings, PC scripts
metadata:
  type: project
  modified: 2026-11-23T06:44:57.410Z
---

Build thread "start 51" (2026-11-23, Opus). Dustin said "start 51" (out of queue order). Design: [[lights-burn-design]].

**State: PASSED 2026-11-23 at 6dffe6b** (PC step run 3: 52 PASS, 0 FAIL, saved 17:40 ET; LIVE). Run 1 (a2d6e35):
all but check 9 passed; the book search found the Dwarf Bundle's Torch at 20 yd (Steel and Fire: Lighting; Adventuring
Underground table), which REPLACED decision 2's 15 yd (torch and Light spell now 20; 1 h burn stays a table rule;
Dustin told). Run 2 (c3d9bcf): engine right, 4 FAILs in the test itself, fixed at 6dffe6b. The test now backs the world
up itself, and clears the sandbox digest after its sandbox reset (the reset also puts the sandbox offstage clocks back).
Not tested: the In view block from a player's own screen (needs a player login; try at the table).

**Where it lives:** `lights-engine.js` (pure: burn table, light/out/refill/setMode/setDown/pickUp/settle, the DM's
lines) and `lights.js` (Foundry: state on the actor of a linked token, else on the token; token light; sheet items;
chat line "Lights"; table GM hooks updateWorldTime and createToken), both in the Malus Narrator module, loaded by
narrator.js. Scene Maker `light` hands over to `MalusLights.light`; `rebuild` keeps set-down lights (flag
world.malusLight.down). DM Helper `pass` settles lights BEFORE the clock moves, adds "Lit through this" on 1 h or
more; `status` adds the Lights line; the In view block ends with "- Lights: ...". sandbox.js makeCopy drops the flag.

**PC step:** `node dm-kit/build-test/lights/search-books.mjs` (check 1: Foundry-only modules' text; a book number
replaces a table rule), then `node dm-kit/build-test/lights/test-lights.mjs` (checks 2 to 11; `--cleanup` after a
stopped run). Needs no player, a world backup, Dustin's GM window F5 if open; it resets the sandbox at the end.

**Readings told to Dustin, not asked:** the first fill of a never-lit lantern takes no Lamp Oil (decision 8 wins over
the brief's check 2 wording); an NPC's light posts no players' chat line; a hand on the calendar reaches the digest
through lights.js's own hook, not DM Helper `tick`; low = 15 minutes or a quarter of the full time; a lamp set
down is not on the sheet to fill and light again until picked up; a used candle, torch or flask goes to quantity 0 on the sheet, never deleted.

Related: [[build-queue]], [[dm-doors-lights-tokens]]
