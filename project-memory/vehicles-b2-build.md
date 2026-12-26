---
name: vehicles-b2-build
description: #131 Build 2 (vehicle fights, rams, runaways, crashes): LIVE, PASSED 12-25, nothing owed
metadata:
  type: project
---

Thread "Build driven vehicles Build 2", on Dustin's "Swarm it at 6" (12-24 05:31Z); his yes to the PC test: "Yes to all" (12-25
17:41Z). **LIVE, PASSED 12-25** (main 1077588b to 38560bd5; game code last changed at 9f3d0166). At 38560bd5: test-wrecks 66/0 (all 14
steps), test-vehicles 94/0. Earlier the same day, before the last fix: mounted fights 43/0, skycraft 77/0, fight rules 172/0, table
rules 38/0. PC free from ~20:20Z 12-25. #131 stays OPEN for Build 3 (river boats).

**With his Gamemaster window as the table** (it came in 6:14 PM ET): test-wrecks 66/0 and the Sandbox check 216 of 216 green, 12-25 7:48 PM
ET at d93eb7fb (river boats on it too); test-vehicles 95/0 at 6:25 PM. Nothing is owed. A reload of his window logs him out: only
`reload-gm.mjs --check`. When his window loads in the middle of a test, that test fails for half a minute; run it again.

**What the PC found, a real fault:** a runaway bolted again a moment after its driver had it in hand, and nobody aboard had a Get off
button ([[token-update-traps]], a Condition coming off). Fixed at 9f3d0166. The other failures were the test's own: its wording for shots, a
second Drive Test for an untrained coachman, someone still aboard, three items taken by their order.

**Where:** `vehicle-wreck-engine.js` (pure rules), `vehicle-wreck.js` (the map), `fight-vehicle.js`, guide part `wrecks.md`, DM lines
`> Do: in hand <vehicle>` and `> Do: crash <vehicle>`. All readings: the brief `project-files/briefs/driven-vehicles.md`, "Build 2 as built".
Test: `node dm-kit/build-test/vehicles/test-wrecks.mjs` (~8 min; `--only 3,8`, `--keep`, `--cleanup`).

**Rehearsing a PC test in the cloud works, reuse it for Build 3:** `/mnt/project-files/vehicles-rehearsal/` holds a stand-in (module
hooks, a small world, two player windows) that runs the real test script against the real vehicle code in 11 seconds. Copy it to
`/tmp/rehearse/`, then `bash run.sh`. It found three slips before the PC did. It proves the script and the rules, never Foundry itself:
where the PC disagrees, first make the stand-in do what Foundry did, then fix.

**A new line in the sandbox's test-card.json** needs a practice scenario or a reason in `dm-kit/practice/not-practiced.json`, or two
suites fail.

Related: [[vehicles-b1-build]], [[vehicles-b3-build]], [[vehicles-design]], [[token-update-traps]], [[sailing-build]], [[build-queue]]
