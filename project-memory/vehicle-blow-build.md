---
name: vehicle-blow-build
description: #129 melee hits on vehicles: PASSED 12-23, book calls, what WFRP4e 10.1.2 does to a vehicle
metadata:
  type: project
---

Thread "Fix melee hits on vehicles" (the #118 thread, renamed), Dustin's "fix it next" 12-23 08:42Z; PC test on his card
"Yes, in its turn" 08:45Z.

**LIVE, PASSED 12-23; #129 CLOSED.** Main 4e2a00c5 (build), 327f3b05 + cb6e41f2 (fixes after PC runs 1 and 2). Run 3 at cb6e41f2:
test-skycraft 77/77 (about 4 minutes). Runs 1 and 2: fight rules 172, magic lines 32, casting 54, psychology 60, sandbox check
202 green and its old red (do-options). PC free from ~10:52Z 12-23.

**Where:** malus-narrator `vehicle-engine.js` (pure), `fight-vehicle.js` (part); guide part `guide/mounts/vehicle-blows.md`,
event `vehicle_blow` (pages.py). Tests `tools/test/vehicle-blow.test.mjs` play whole attacks on a mock system.

**Book calls (told to Dustin 12-23):** Dwarfs craft standing still or struck from aboard = -10 SL, moving = its
pilot's Sail; land vehicle standing still = automatic hit (a failed roll at +0 SL), moving or a called shot = -20; boats =
Sea of Claws' Size table; no Critical Wound and no Prone on any vehicle; larger attacker's Damaging/Impact/multiplier
(Core p. 341) on all but boats; only a Dwarfs craft is "destroyed" at 0 Wounds; nobody is Engaged with a vehicle.
Moving is read from the map for tokens on the tracker, or the DM's `moving` / `standing still`.
**Not covered:** a Dwarfs steam barge or carriage's driver (Drive/Row): the DM runs that Opposed Test. A larger shooter's
extra damage on a vehicle (ranged): none.

**Also fixed on the way:** the Dwarfs pack stores its craft at 0 Wounds: sky.js `whole` fills them for a new sheet (cast, bought)
and for a cast of an older sheet whose tokens are not linked; a linked one stays as play left it. psych.js `sceneFacts` leaves
vehicles out (a cart was given Terror Tests and caused Terror by Size).

**WFRP4e 10.1.2 facts (read on the PC, useful elsewhere):**
- A vehicle has only Toughness: any Dodge or Weapon Skill set-up throws. `modifyAdvantage` on it throws, `setAdvantage` is a no-op.
- `applyDamage` WITH `opposedTest` uses the boats' Size table for every vehicle in melee; without it, plain TB, and
  Qualities only if `weaponProperties` is passed.
- `calculateOpposedDamage` forces the Size difference to 0 when either side is a vehicle; order: SL, scripts, Hullbreaker,
  Damaging, Impact, then the multiplier. `result.breakdown` keeps opposedSL, damaging, impact.
- `opposedHandler` and its `defenderTest` are new objects at each read; `preData.target` 0 counts as empty.
- Whoever rolls the defence is taken for the one hit (damage, Size, hit table), so a pilot's defence is worked out again on the craft.
- Each update of a vehicle logs the system's own `VehicleModel.checkSize` error (reading 'size'); it broke no check.

**Traps for PC tests:** a test that shoots or strikes sets `MalusFight.ask("quiet", true)` from its start, or the sandbox DM
answers and starts a fight of its own; a hit gives the attacker Advantage, so clear it between two compared targets; a cast finds
an older sheet of the same name in "Sandbox cast" before it makes a new one.
