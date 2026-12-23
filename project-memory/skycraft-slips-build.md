---
name: skycraft-slips-build
description: #118 skycraft slips fix (vehicle Size, NPC ranged skill, Steam Gun): where it lives, book sources, PC step
---

Thread "Fix the three skycraft slips" (2026-12-20, ran on Opus 5.5, not Fable; queue item 31 (b), Dustin's "add
everything" 05:17Z). Issue #118. Findings came from mounts B3's PC test ([[mounts-b3-build]]).

**Status: CODED 12-20** on branch `claude/project-thread-dit4zc` (56f227a, rebased on main 8c7eac4), NOT on main.
Merge + PC step after (a) #120/#121 lands, with Dustin's yes. Expect easy conflicts with (a) in fight.js (BUILD line)
and test-fight-rules.mjs (give / part t). Cloud checks at push: node 2,016/2,016, Python 1,803 OK, lint clean.
PC step: restart the bridge (pages.py has a new part), deploy (scene-maker.js), reload GM windows, then
`node dm-kit/build-test/mounts/test-skycraft.mjs`, `node dm-kit/build-test/fight-rules/test-fight-rules.mjs --only g`,
then the regression runs whose shooters now get a Ranged skill: test-fight-rules (all parts), test-table-rules.mjs,
engaged/test-engaged.mjs, effects/test-effects.mjs, sandbox test-check.mjs.

**What it does (book calls, no card needed):**
- Shot at a vehicle: fight.js `vehicleOdds` takes back the system's Tiny (-30; 10.1.2 gives every vehicle Tiny) and
  puts the book Size: Core p. 162 Size by length + Dwarfs book lengths (Gyrocopter 5 yd = Enormous +40; Gyrobomber 8,
  balloon 15, airships, Dwarf boats = Monstrous +60); any other vehicle Large +20 (EiS Companion "most vehicles are
  Large targets"; EiR p. 41 Sky Wolf Enormous). Names read one at a time, the sheet's first (sky.js `vehicleNames`).
- Ranged Weapon Groups, Core p. 297: an NPC's `> Attack:` with a ranged WEAPON it has no Ranged (Spec) for is refused
  (says what it can attack with). Crossbow/Throwing with no skill on BS; Blackpowder/Explosives by Ranged
  (Engineering) (`rangedOdds`, every window, only when the system set it up on a characteristic). Core bestiary
  creatures shoot by the Ranged trait (a trait): untouched. PCs are not refused (system's own roll).
- Steam Gun: sky.js `arm` (Scene Maker cast) and `paid` add the Dwarfs items pack's Steam Gun to a Gyrocopter, a
  Clattergun to a Gyrobomber, when the sheet has no weapon. Bombs: none (book gives no count).
- Guide part `guide/mounts/vehicle-shots.md` (skycraft event; words steam gun, clattergun, aerial bomb).

**Owed / to read in the PC step:** test-skycraft step 10 prints the system's own code around `setupWeapon` + "vehicle"
(whose skill fires a vehicle sheet's gun); the guide assumes the firer's own Ranged (Engineering). Whether 10.1.2
keeps the size in `options.sizeModifier` or only the card line (both handled). Follow-up idea, not filed: an NPC
crew firing the craft's gun by an `> Attack:` line (now DM Helper `roll` + `> Damage:`).
