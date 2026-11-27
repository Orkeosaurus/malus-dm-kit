# Orc camp for the sandbox: PC step

Thread "Add an orc encampment test map" (2026-11-26). Dustin: "try an orc encampment"; then "you know i have
tribes and tribulations right" (its stat blocks are used).

## What it is
A seventh fixed sandbox map, "The Tusk Camp" (start.json key `camp`): the Scene Maker's `make {kind: "camp",
by: "orc", land: "forest"}`, an orc warband's camp of hide huts round a fighting pit with a lit fire, the boss's
hut, three goblin hovels, a track in from the south and out north. Its people are cast hidden when it is made,
from Tribes & Tribulations (`wfrp4e-tribes.actors`, unchanged): three Orcs round the fire, a Black Orc in front
of the boss's hut, two Forest Goblins on watch at the track. Tribes adds to the Core profiles, it does not
replace them (its "How to use Templates" page: the basic creatures follow the Core Bestiary; templates build
bigger ones). Reset and the Scene Maker's rebuild put the camp and its people back as they started.

## What changed
- `dm-kit/sandbox/start/start.json`: the `camp` map with its `cast` list.
- `dm-kit/foundry/sandbox.js`: a made map may carry `cast` (build casts it); new action `add {key}` makes one
  fixed map a built sandbox lacks, with its people, reset start, rebuild start and the test card redrawn,
  and touches nothing else (refused while a player is logged in).
- `dm-kit/sandbox/tests.md`, `test-card.json` (line `orc-camp`), `SANDBOX.md`; `test-sandbox.mjs` expects 7 maps.
- Tests: `tools/test/sandbox-camp.test.mjs` (the camp made and its people placed in node);
  `dm-kit/build-test/sandbox/test-camp.mjs` (the PC test).

## Status
PASSED on the PC 2026-11-27 (main 2553fd0, which contains a46b747): every check in test-camp.mjs passed.

## PC step (docs/agents/pc-step.md steps 1-3, then)
1. `node dm-kit/build-test/sandbox/test-camp.mjs` (adds the camp, then checks it: fixed map in folder Sandbox,
   reset and rebuild starts, 4 orcs and 2 goblins hidden from wfrp4e-tribes, Scene Maker check clean, an orc
   walks to the track, a rebuild puts it back, active scene unchanged). Run again with `check` to re-check only.
2. `node tools/world-change.mjs picture The Tusk Camp` (a sandbox scene: the picture may go to Dustin).
Report each line's result to the thread.
