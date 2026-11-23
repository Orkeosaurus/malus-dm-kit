---
name: effects-design
description: Design "hits and spells you can see" (thread "Design effects you can see", started 2026-11-23): what is installed on the PC, round 1 asked, my recommendation
metadata:
  type: project
  modified: 2026-11-23T05:56:15.745Z
---

**Effects design (idea 7), state 2026-11-23:** round 1 (six questions, each with a recommended answer) ASKED, not answered yet. No brief, no issue, nothing built.

**Facts read from the PC 2026-11-23 (files only, nothing changed):**
- Installed and switched on in Malus: Sequencer 4.3.0 (verified 14), JB2A free `JB2A_DnD5e` 0.9.4, Token Magic FX 0.8.4, Dice So Nice 6.4.5, and **Automated Animations 8.0.6** (`autoanimations`, v14 only, needs sequencer + socketlib). The world's settings hold no Automated Animations entry besides the module switch, so nothing was ever set up in it.
- Automated Animations has WFRP4e support in its code: it plays on `wfrp4e:rollWeaponTest`, `rollTraitTest`, `rollCastTest`, `rollPrayerTest`, `rollTest` (spells, prayers and skills only on a success, setting `castOnlyOnSuccess`), for the user who rolled. It plays at the roll, before the opposed result, and matches by item name (its built-in labels are D&D ones: sword, dagger, bow, crossbow, mace, spear, greataxe, bite, claw, fireball...).
- JB2A free has: melee swings (sword, shortsword, greatsword, dagger, mace, hammer, warhammer, maul, hand axe, great axe, club, great club, spear, halberd, glaive, quarterstaff, rapier, scimitar, falchion, flail, sickle, scythe, shield), ranged (arrow, bolt, bullet, thrown dagger, boulder, bomb, flask, cannon ball), creature (bite, claws, fist, pincer), unarmed strike, impacts, red liquid splash, fire, lightning, healing, smoke, muzzle flash, explosion, spell circles in seven colours (blue, light blue, yellow, pink, red, purple, green), a few D&D spells (fire bolt, magic missile, cure wounds, bless, entangle, fog cloud...). No sounds.
- The fight engine (`malus-narrator/fight.js`, #32) knows per attack: winner, hit location, damage, Wounds lost, Critical, fumble, death. `settle()` is where a result is final; it already calls the hook `malusMeleeResolved`. The engine runs in the table GM's window.

**My recommendation (mine, not Dustin's until he answers):** own code in a new `malus-narrator/effects.js` on Sequencer, picked by WFRP weapon group and name words from a data file; Automated Animations switched off (kept installed); Build 1 fights, Build 2 magic and DM-called effects; no sounds; no effect at a hidden token.

Related: [[ideas-offered-2026-11-21]], [[fights-by-code-build]], [[module-search-v14]], [[foundry-setup]]
