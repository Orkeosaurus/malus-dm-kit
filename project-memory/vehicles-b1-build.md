---
name: vehicles-b1-build
description: #131 Build 1 (carts, wagons, coaches): LIVE, PASSED 12-24; where the code is, what it settled, what is left
metadata:
  type: project
---

Thread "Build driven vehicles Build 1", on Dustin's "Start the ship build" (12-23 19:34Z). **LIVE, PASSED 12-24 on the sixth PC
run** (main d333667e to 1099371c; his card "Yes, in its turn" 03:19Z). At 1099371c: test-vehicles 94/0, skycraft 77/0, sandbox
check 208 green. Before the last fix (vehicle.js only): mounts 67/0 and stacking 56/0 at 98c8586a, table rules 37/0 at d333667e.
#131 stays OPEN for Builds 2 (fights and crashes) and 3 (river boats), not started. PC free from ~05:25Z 12-24.

**Where:** malus-narrator `aboard.js` + `aboard-engine.js` (who is aboard anything, moved out of sky.js), `vehicle-drive.js`
(pure rules), `vehicle.js` (the map), `vehicle-own.js` (own, load, buy, mend), `vehicle-road.js` (journeys). Guide part
`guide/vehicles/driving.md`. PC test `dm-kit/build-test/vehicles/test-vehicles.mjs` (~5 min; `--pictures`, `--cleanup`).

**LEFT: the pictures.** Every vehicle wears the one cart picture (`PICTURES` in vehicle-drive.js). `test-vehicles.mjs --pictures`
fetches 87 free Forgotten Adventures files (1.7 MB). Dustin said yes on the card, but the session on the PC runs it only on his
own typed words in the thread: asked 12-24. Then fill `PICTURES`. In the free set: carts 2x3, wagons 3x6 (one 2x5), loads,
cloth covers 2x3, cages, wheels; NO coach. For Build 3: rowboats, sailboats, oars, one raft; no barge, ferry or ship.

**Settled in the code (the brief, "Build 1 as built"):** a Run in harness is twice the Walk whatever Stride a horse has; everyone
aboard is 6 Enc; a shop's vehicle goes by its whole name ("toy cart" is none); who carries a litter on the road is named by the
DM after the players said so, never picked by code; `unhitch` works on a player's animal, `hitch` does not; several horses on
one card are an animal each ("... 2"); a PC's horse in the DM's cart is led again when that cart is gone; nobody aboard, in
harness or at the handles ever steps aside for a taken square.

**For Builds 2 and 3:** the sailing code calls `MalusBoat.hit`, `MalusBoat.critical`, `MalusBoat.leave` and `MalusAboard.driverOf`;
`cast` finds no Sea of Claws boat until `wfrp4e-soc.actors` is in BESTIARIES (scene-maker.js).

What the six PC runs taught about Foundry and WFRP4e: [[token-update-traps]].

Related: [[vehicles-design]], [[vehicles-facts]], [[sailing-build]], [[build-queue]]
