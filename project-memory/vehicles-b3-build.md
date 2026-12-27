---
name: vehicles-b3-build
description: "#131 Build 3 (river boats): LIVE, PASSED 12-25; where the code is, what the PC taught, what is left"
metadata:
  type: project
---

Thread "Build driven vehicles Build 3 (river boats)", on Dustin's "Swarm it" (12-25 18:23Z); his yes to the PC test: card "Yes, in its
turn" (21:34Z). Built on Opus 5.6. **LIVE, PASSED 12-25 on the fourth PC run** (main 33cbad8 to bc35767). At bc35767: test-boats 87/0, its
`--look` 41/0, test-sailing 58/0, test-big-ship 65/0, test-vehicles 95/0 (that one with his Gamemaster window as the table); at a9dbf46
test-wrecks 66/0. Sandbox check with his Gamemaster window in: 216 of 216 (d93eb7fb, 12-26). **#131 CLOSED 12-26.**

**Left:**
- The wording fix ac0a821 went live with sailing's map half 12-26; the lost presses (#135) were fixed in their own thread ([[table-window-build]]).
- **Boats drawn from above LIVE, PASSED 12-26 11:45 PM ET** (his "Yes, download the boat pictures."; main 6fdfbfb: look 29/0, test-boats 87/0,
  test-sea-map 52/0): 87 free Forgotten Adventures pieces in `B:\Malus\FoundryVTT\Data\assets\fa-free\!Core_Settlements\Vehicles\Boats`; the
  Coracle, Row Boat and Fishing Skiff wear one each (`PICTURES`, vehicle-drive.js), bow down the picture (`points: "s"`). Measure more with
  `node dm-kit/build-test/vehicles/pictures.mjs --in Vehicles/Boats --draw <regex>`. A deck's marker keeps the badge. His look is owed.
- Seen in the look test, not mended: a skiff turned by force onto another boat's squares is stepped aside by stack.js to a spot off the
  grid (placement.js `stepAside` takes a long token as a square of its longest side). Play checks the room before a turn.

**Where:** `boat-engine.js` (pure rules and lines), `boat.js` (map, buttons), `boat-wreck.js` (hits, holes, fire, sinking, water),
`boat-river.js` (journeys). All readings: `project-files/briefs/driven-vehicles.md`, "Build 3 as built".

**PC taught:** the boats wear Sea of Claws' round side-view badge, never turned (`points: "none"`); its Patrol Boat sheet's traits raise
75/125/390 to the printed 120/80/655, so code leaves those; the DM's boats are unlinked, a player's linked. More: [[token-update-traps]].

**Tests:** `node dm-kit/build-test/vehicles/test-boats.mjs` (`--only 3,8`, `--look`, `--keep`, `--cleanup`; ~7 min). Rehearsal in the cloud:
`/mnt/project-files/vehicles-rehearsal/` to `/tmp/rehearse/`, `bash run.sh test-boats` or `test-wrecks`.

**Rule Zero in it:** nobody goes down unwarned (a count stops one short, each player is told to jump); a PC rows, steers or helps
pull a boat off only by their own button.

**Not in it:** boats on a sea battle map (#132's map half, no longer blocked), cargo trade, upgrades, mounted weapons.

Related: [[vehicles-design]], [[vehicles-facts]], [[vehicles-b2-build]], [[sailing-build]], [[token-update-traps]], [[build-queue]], [[ship-pictures]]
