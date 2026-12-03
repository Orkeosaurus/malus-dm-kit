---
name: square-grid-pc-step
description: "Square grid #83 PC step PASSED 2026-12-03Z: 79 battle maps squared (2 yd a square, undo flag), 23 tokens moved; checks 7-11 all passed at 165dc52; zz Squares test scenes binned"
metadata:
  type: project
---

Square grid build (spec #83, brief project-files/briefs/square-grid.md; Dustin's 2026-11-28 rule: battle maps square,
2 yards a square; travel maps, town maps and the GM screen gridless). PC step over Remote Control, 2026-12-03 04:10-04:33Z.

- **The pass is done in the world** (d03e05c, `--run`): 79 scenes squared, 23 tokens moved to square centres (The Old
  Toll Inn 14, The Tusk Camp 6, zz Travel test inn 3). Each squared scene has `flags.world.squaresBefore`: the Scene
  Maker's `squares` action with `undo` puts grid and tokens back. Do not run the pass again.
- Grid set: type 1, distance 2 yd, colour #000000, alpha 0.2, thickness 1. `core.gridDiagonals` was already 4.
- Left alone on purpose (the pass skips binned, catalogue region/town maps, miles, other-scale scenes like Middenheim
  25 yd and The Golden Trout 1 yd) plus `--skip`:
  `Bogenhafen - Carte / Map;Weissbruck - Map;Expedition Crew;Empire;First Expedition;Second Expedition;Bogenhafen - Schaffenfest (Large);Schaffenfest`.
  The old "GM Screen" scene has been square (alpha 0) since 2026-11-20; "GM Screen (player side)" is gridless.
- Checks 7-11 ALL PASSED at 165dc52 (run 5; runs 3-4 failed only on test faults fixed in the cloud). Check 8's
  "Foundry's measure of the walk" reads null (INFO only).
- `--cleanup` binned "(bin) zz Squares dungeon/probe/ready/room" into Build bin (the PC copy on "ready" taken off).
- World backups: Backups\malus-world-change\malus-20261203-041924 (before --run) ... -043208 (before cleanup).

**Why:** later builds and the DM can rely on battle maps being square; anything off-square is new, not the pass's.
**How to apply:** a new battle map needs the Scene Maker `squares` action (it snaps tokens too). For screenshots of the
hidden login: hold one CDP websocket for `Emulation.setDeviceMetricsOverride` + capture (the override ends with its
session), hide the UI with `body > *:not(#board) {visibility:hidden}`; textures do render there. A sandbox reset removes
test tokens. The narrator module's onUpdateToken (left-reach fact) runs on the hidden login when no GM window is open.
