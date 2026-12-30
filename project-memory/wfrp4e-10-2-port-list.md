---
name: wfrp4e-10-2-port-list
description: What a move from WFRP4e 10.1.2 to 10.2.1 would need (read 12-28); read before the system update build
metadata:
  type: project
---

Thread "List what WFRP4e 10.2.1 would need" (Fable 5.2, 2026-12-28, outage item 12). **The hold on 10.1.2 STAYS; no code
changed.** The list is the repo's `project-files/briefs/wfrp4e-10-2-port-list.md` (main); the hold brief points to it.
Made by reading the system's public code side by side (tags 10.1.2, 10.2.0, 10.2.1 of `moo-man/WFRP4e-FoundryVTT`;
Warhammer Library 3.5.1 to 3.5.3). Nothing ran in Foundry.

**Result:** of 31 module files that name 10.1.2 (18 on 12-22): 3 must change, 2 small, 26 none. Nine more that name no
version need a touch. The hold brief's `grep "10.1.2"` misses the two worst breaks.

**Must change:**
- 10.2 rebuilt traits: `system.rollable` gives way to `system.test.self` and `system.attack` (type, damage.value); getter
  `system.isAttack`. The migration sets `rollable.damage` false on world sheets, so `fight-table.js` `isAttack`,
  `fight-attack.js` 292, `effects.js` 813, `tips-engine.js` 93 (and eight PC tests) stop seeing a creature's attack. One
  helper: `item.system.isAttack ?? item.system.rollable?.damage`. Unlinked tokens and premium compendia are NOT migrated
  (the system translates them at load), so the world holds three shapes: never read the raw field.
- `tools/adventure/build-change.mjs` writes a book's Weapon/Bite number to `specification.value`; 10.2 reads
  `attack.damage.value`.
- 10.2.1's own fault: `actor.applyDamage` on a VEHICLE at 0 Wounds throws (`system.computeCriticalAt` is only on people
  and creatures; still on its main branch 12-27). Patch: give the vehicle model one.
- Version checks: `check-config.json` `system_pin`, two probes, the World CLI trial.

**Small:** crit modifier now also in `result.tables.critical.modifier`; `magic.js` 149 overcast Lore; `magic-pc.js`
`redraw` (10.2.1 fixes what it works around); `ranged-skill.js` header and mock; trait names with a number in `npc.js`,
`mount-fight.js`, `psych.js`; `grudges.js` (a click on a trapping's picture now posts it to chat).

**Unchanged in 10.2.1** (so no work): opposed tests, the weapon dialog, misfires, scatter, cast/channel/prayer tests,
round end, diseases, vehicle and mount data, Status, range bands, config. NaN Encumbrance is NOT fixed there.

**Moves with it:** Warhammer Library 3.5.2 (required; take 3.5.2, not 3.5.3); wfrp4e-core 8.0.2 is out (PC has 8.0.1,
code not public). First GM load runs a one-time migration of every sheet and item: world backup first, ONE GM window,
note token sizes before (the system writes sizes back on every sheet update).

**Other faults seen in 10.2.1:** a mounted trait attack loses the mount's Strength; a trait attack ignores its skill.

A later release is likely before the hold lifts (a month of unreleased work on main, 12-27): the list's last section
has the commands to compare again in minutes. Branch builds not yet on main were not read.

Could not open the two GitHub release pages (fetch limit); read the commit list and code instead.

Related: [[foundry-14371-update]], [[project-review-dec22]], [[outage-work-plan]], [[token-update-traps]]
