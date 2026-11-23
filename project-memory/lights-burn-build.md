---
name: lights-burn-build
description: Build of "lights that burn down" (#51), started 2026-11-23 on Dustin's "start 51"; where the code lives, the readings told to Dustin, the PC step's two scripts and its state
metadata:
  type: project
  modified: 2026-11-23T06:44:57.410Z
---

Build thread "start 51" (2026-11-23, Opus). Dustin said "start 51" (out of queue order). Design: [[lights-burn-design]].

**State (2026-11-23):** written and code-reviewed (two reviews; six bugs fixed at e09354d), every cloud check green
(387 node, 498 panel, 9 timeline tests), on the thread branch (49919c2, e09354d), NOT on main yet, PC step NOT run. The push waits for the coordinator to say the PC is free,
because a push to main goes live in 15 minutes. Coordinator, 06:44 UTC: PC waitlist after #33's step (till about 07:30 UTC):
#27, the GM self-reload build, the trailer shot checks, #50, then this; rebase onto main when its turn comes.
Backup: pushed to origin claude/project-thread-4m26ze.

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
