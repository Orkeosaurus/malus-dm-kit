---
name: mounts-b3-build
description: Mounts #111 Build 3 (skycraft): PASSED 12-19, where it lives, the calls made, what the PC runs taught
---

Thread "Build mounts Build 3 (skycraft)" (2026-12-19, ran on Opus 5.5, not Fable; started by auto-chain). Brief
`project-files/briefs/mounts.md` ("Skycraft (Build 3)"); B1 [[mounts-build]], B2 [[mounts-b2-build]], answers
[[mounts-design]], facts [[mounts-facts]].

**Status: LIVE, PASSED 2026-12-19** on Dustin's card "Yes, in its turn" (18:05Z). PC run 3 at d838c39:
test-skycraft.mjs 45 PASS 0 FAIL, sandbox check 203/203, campaign PCs unchanged. Main 1d1b22c (build), 96027ce (run 1
fixes), d838c39 (run 2 fixes), brief 9f0b485. #111 CLOSED (all three builds live). PC free from ~20:15Z 12-19, world
cards B1 thread told. Backups malus-20261219-192755 (run 1), -194421 (run 2), -194833 (repair), -195554 (run 3).
PC step: restart the bridge, `node dm-kit/build-test/mounts/test-skycraft.mjs`, then `node dm-kit/build-test/sandbox/test-check.mjs`.

**Where it lives:** malus-narrator `sky-engine.js` (pure) and `sky.js` (kit from mount.js `initSky`); seams: mount.js
(panel buttons Board/Get off/Take off/Land/Height/Burst, Fly up/Land for a flying mount), fight.js `flightOdds`,
placement.js + stack.js (air and ground share squares), npc.js + npc-rules.js (`, N yards up`, `land`, `no test`),
scene-maker.js `cast ... crew`, shop.js + upkeep.js (a Dwarf's pay card; Pay makes the craft). Guide part
`guide/mounts/skycraft.md`. Flags: craft TOKEN `world.malusSky` {pilot, coal, lent}; bought ACTOR `world.malusSky`
{owner, made}; person TOKEN `world.malusAboard` {craft, dx, dy}. Owed test askers `sky_takeoff`, `sky_land`, `sky_burst`.
sky.js lines go in the table window's test log too ("sky told ...", "sky steam gun ...").

**Calls made (told to Dustin):** the Dwarfs book's Crew column is operators needed, so only a gyrocopter has a seat
limit (its pilot); first aboard with Sail takes the controls; people aboard are carried by whoever moves the craft;
nobody aboard moves or gets on/off while it is up; a GM window's tool never flies a PC-piloted craft; a PC at the
controls of a craft their player does not own (the DM's cast) is LENT Owner while at the controls, given back on
letting go; a failed take-off/landing moves nothing (DM rules it, "no test" Move words); coal 8 h (4 h once the steam
gun fires twice), War Balloon a week, airships none, on the game clock in sky.js; burst only gyrocopters; air vs
ground never Engaged; repair is guide-only.

**What the PC runs taught (apply to other builds):**
- NEVER write ownership INHERIT (-1) on an unlinked token's actor: Foundry's getUserLevel loops token <-> actor
  (RangeError). Write the explicit level (the default's) instead.
- A test `--cleanup` with `since: 0` and `?? 0 >= since` binned every sandbox actor (25, put back from bin flags).
  Filter on a real flag value, never a `?? 0` default.
- A fight turn (an NPC's `> Attack:`) can take the digest before a test reads it: read the table's test log too.
- Dwarfs pack vehicle sheets read vehicleType "water" and carry boat crew roles/tests, NO Steam Gun item; no NPC
  sheet in the packs is named "Dwarf" (Queen Thurma is a Dwarf by species).
- Seen, not fixed (told to Dustin): a shot at a Dwarfs vehicle counts it a Tiny target (-30); `> Attack:` bow shots
  rolled on Weapon Skill; a dragged copy can land at a fractional x (1494.78).
