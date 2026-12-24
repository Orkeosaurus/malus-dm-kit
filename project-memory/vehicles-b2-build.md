---
name: vehicles-b2-build
description: #131 Build 2 (vehicle fights, rams, runaways, crashes): coded on its branch, PC step waits for his card
metadata:
  type: project
---

Thread "Build driven vehicles Build 2", on Dustin's "Swarm it at 6" (12-24 05:31Z). **CODED, PUSHED, NOT on main, NOT tested in
Foundry** (branch `claude/project-thread-tz0t1s`, f6d333a, main f2ea8ef merged in). The PC step waits for (1) his yes on the card
posted 12-24 ~06:50Z and (2) the "Build driven vehicles Build 1" thread's look at the cart pictures to be over. Merge the newest
main first: that thread still changes vehicle.js.

**Checked in the cloud:** 2,522 node tests, 2,103 Python tests, code checker clean, both reviews settled, the PC test rehearsed 63/63.

**Where:** `vehicle-wreck-engine.js` (pure rules), `vehicle-wreck.js` (the map), `fight-vehicle.js`, guide part `wrecks.md`, DM lines
`> Do: in hand <vehicle>` and `> Do: crash <vehicle>`. All readings and the PC step's list: the brief
`project-files/briefs/driven-vehicles.md`, "Build 2 as built".

**PC step:** deploy, reload every GM window, restart the bridge (`do_lines.py`, `pages.py` changed), then
`node dm-kit/build-test/vehicles/test-wrecks.mjs` (`--only 3,8`, `--keep`, `--cleanup`) and the older tests the brief names. Watch first:
Ablaze on a vehicle's sheet, an NPC bow's `called shot at the wheels` (step 7), a player's own window driving at someone.

**Rehearsing a PC test in the cloud works, reuse it for Build 3:** `/mnt/project-files/vehicles-rehearsal/` holds a stand-in (module
hooks, a small world, two player windows) that runs the real test script against the real vehicle code in 11 seconds. Copy it to
`/tmp/rehearse/`, then `bash run.sh`. It found three slips in the test before the PC did (a vehicle's face, size and rotation set
apart; a rider left aboard; two strikes in one tick). It proves the script and the rules, never Foundry itself.

**A new line in the sandbox's test-card.json** needs a practice scenario or a reason in `dm-kit/practice/not-practiced.json`, or two
suites fail.

Related: [[vehicles-b1-build]], [[vehicles-design]], [[token-update-traps]], [[sailing-build]], [[build-queue]]
