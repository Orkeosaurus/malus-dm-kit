---
name: effects-design
description: Design "hits and spells you can see" (thread "Design effects you can see", started 2026-11-23): what is installed, round 1 questions and state; plus the 15 ideas offered 2026-11-21 so they are not proposed twice
metadata:
  type: project
  modified: 2026-11-23T05:56:15.745Z
---

**Ideas offered to Dustin 2026-11-21** (thread then called "Brainstorm new ideas for the AI DM"; all checked against the roadmap, issues and memory; don't offer them again as new):
1 night review (grade the DM's night against its rules, spoiler-free), 2 Rule Zero net (check each reply before it reaches the table), 3 stand-in players for build tests, 4 first words sooner (speak the first beat while the rest is written), 5 hold-to-talk for every player, 6 stop-time clock, 7 hits and spells you can see, 8 the camera follows the story, 9 a new character at the table (by-the-book creation in Foundry), 10 fight tally, 11 lights that burn down, 12 adventure loader, 13 curtain call (reveal behind the screen after an adventure, on his word), 14 night watchman (notice a stopped Foundry/bridge/voice mid-session, save logs, restart what is safe), 15 "what's new" card for players.
**Picked by Dustin 2026-11-23:** 7 (this design), 12 (thread "Design the adventure loader"), 11 (thread "Design lights that burn down"). He asked what 14 is; explained, not picked yet. The rest: not picked, not declined.

**Effects design (idea 7), state 2026-11-23:** round 1 (six questions, each with a recommended answer) ASKED, not answered yet. No brief, no issue, nothing built.

**Facts read from the PC 2026-11-23 (files only, nothing changed):**
- Installed and switched on in Malus: Sequencer 4.3.0 (verified 14), JB2A free `JB2A_DnD5e` 0.9.4, Token Magic FX 0.8.4, Dice So Nice 6.4.5, and **Automated Animations 8.0.6** (`autoanimations`, v14 only, needs sequencer + socketlib). The world's settings hold no Automated Animations entry besides the module switch, so nothing was ever set up in it.
- Automated Animations has WFRP4e support in its code: it plays on `wfrp4e:rollWeaponTest`, `rollTraitTest`, `rollCastTest`, `rollPrayerTest`, `rollTest` (spells, prayers and skills only on a success, setting `castOnlyOnSuccess`), for the user who rolled. It plays at the roll, before the opposed result, and matches by item name (its built-in labels are D&D ones: sword, dagger, bow, crossbow, mace, spear, greataxe, bite, claw, fireball...).
- JB2A free has: melee swings (sword, shortsword, greatsword, dagger, mace, hammer, warhammer, maul, hand axe, great axe, club, great club, spear, halberd, glaive, quarterstaff, rapier, scimitar, falchion, flail, sickle, scythe, shield), ranged (arrow, bolt, bullet, thrown dagger, boulder, bomb, flask, cannon ball), creature (bite, claws, fist, pincer), unarmed strike, impacts, red liquid splash, fire, lightning, healing, smoke, muzzle flash, explosion, spell circles in seven colours (blue, light blue, yellow, pink, red, purple, green), a few D&D spells (fire bolt, magic missile, cure wounds, bless, entangle, fog cloud...). No sounds.
- The fight engine (`malus-narrator/fight.js`, #32) knows per attack: winner, hit location, damage, Wounds lost, Critical, fumble, death. `settle()` is where a result is final; it already calls the hook `malusMeleeResolved`. The engine runs in the table GM's window.

**My recommendation (mine, not Dustin's until he answers):** own code in a new `malus-narrator/effects.js` on Sequencer, picked by WFRP weapon group and name words from a data file; Automated Animations switched off (kept installed); Build 1 fights, Build 2 magic and DM-called effects; no sounds; no effect at a hidden token.

Related: [[fights-by-code-build]], [[module-search-v14]], [[foundry-setup]]
