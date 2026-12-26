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
- ac0a821 (wording: a ship that lost her oars still sails) is on branch `claude/project-thread-8stt0v`, NOT on main. Held 12-26: nothing
  new onto C: until the live world has moved ([[world-backups]]). Sailing's map half thread asked to take it into its branch
  ([[sailing-build]]); else push it after the move.
- Fault found, filed as #135 (its own thread since 12-26): for 25-30 s while a Gamemaster window loads, no window is the table; a player's press in
  that time is lost though they are told it worked. Not a boats fault (`tableGM`, copied in many files; mount.js `ask`).
- Free Forgotten Adventures boats drawn from above (~90 small pictures, 2 MB): only on his typed "yes", asked 12-25, not answered. The
  fetch is ready: `python -I dm-kit/foundry/fa-fetch-dungeon.py --only "small boats"`; then measure the bow, add to `PICTURES`.
  They land in Foundry's Data, so even on his "yes" only after the live world has moved off C:.

**Where:** `boat-engine.js` (pure rules and lines), `boat.js` (map, buttons), `boat-wreck.js` (hits, holes, fire, sinking, water),
`boat-river.js` (journeys). All readings: `project-files/briefs/driven-vehicles.md`, "Build 3 as built".

**PC taught:** the boats wear Sea of Claws' round side-view badge, never turned (`points: "none"`); its Patrol Boat sheet's traits raise
75/125/390 to the printed 120/80/655, so code leaves those; the DM's boats are unlinked, a player's linked. More: [[token-update-traps]].

**Tests:** `node dm-kit/build-test/vehicles/test-boats.mjs` (`--only 3,8`, `--look`, `--keep`, `--cleanup`; ~7 min). Rehearsal in the cloud:
`/mnt/project-files/vehicles-rehearsal/` to `/tmp/rehearse/`, `bash run.sh test-boats` or `test-wrecks`.

**Rule Zero in it:** nobody goes down unwarned (a count stops one short, each player is told to jump); a PC rows, steers or helps
pull a boat off only by their own button.

**Not in it:** boats on a sea battle map (#132's map half, no longer blocked), cargo trade, upgrades, mounted weapons.

Related: [[vehicles-design]], [[vehicles-facts]], [[vehicles-b2-build]], [[sailing-build]], [[token-update-traps]], [[build-queue]]
