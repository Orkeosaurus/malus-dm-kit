---
name: vehicles-b3-build
description: "#131 Build 3 (river boats): coded on its branch, PC test waits for Dustin's card and its turn"
metadata:
  type: project
---

Thread "Build driven vehicles Build 3 (river boats)", on Dustin's "Swarm it" (12-25 18:23Z). **CODED and PUSHED 12-25, NOT on
main, NOT tested in Foundry** (branch `claude/project-thread-8stt0v`, main 2779e6a merged in). Built on Opus 5.6. The PC test
waits for his yes on the card and for its turn: after the MAGI vote and the turn sheet fix #133 (Build 2 passed 12-25). Merge the newest
main first; a push of game files to main goes live by itself, so not before that.

**Checked in the cloud:** 2,571 node tests; panel suite 2,083 with one timing slip under load (a different test each time, each
passes alone); PC test rehearsed 86/86; two reviews settled.

**Where:** `boat-engine.js` (pure rules and lines), `boat.js` (map, buttons), `boat-wreck.js` (hits, holes, fire, sinking, water),
`boat-river.js` (journeys). All readings, the review outcome and the PC step's list: `project-files/briefs/driven-vehicles.md`,
"Build 3 as built".

**PC step:** deploy, reload every GM window, restart the bridge (`pages.py`), then
`node dm-kit/build-test/vehicles/test-boats.mjs` (`--only 3,8`, `--look`, `--keep`, `--cleanup`) and the older tests the brief names.
**Look first:** which way the Sea of Claws boat pictures point (code assumes bow up; `--look` takes screenshots), the barge map's
water marks, a Critical's item on a boat's sheet, the system's dialogs on a new vehicle.

**Rehearsal kit** `/mnt/project-files/vehicles-rehearsal/` now does boats too: copy to `/tmp/rehearse/`, `bash run.sh test-boats` or
`bash run.sh test-wrecks` (about 10 seconds each).

**Rule Zero in it:** nobody goes down unwarned (a count stops one short, each player is told to jump); a PC rows, steers or helps
pull a boat off only by their own button.

**Not in it:** boats on a sea battle map (#132's map half), cargo trade, upgrades, mounted weapons. Forgotten Adventures boat art
would need his typed yes; the boats wear the Sea of Claws pictures.

Related: [[vehicles-design]], [[vehicles-facts]], [[vehicles-b2-build]], [[sailing-build]], [[token-update-traps]], [[build-queue]]
