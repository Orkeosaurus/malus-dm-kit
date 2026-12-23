---
name: skycraft-slips-build
description: #118 skycraft slips fix (vehicle Size, NPC ranged skill, Steam Gun): PASSED 12-23, where it lives, what the system does
---

Thread "Fix the three skycraft slips" (2026-12-20 on Opus 5.5, finished 12-23 on Opus 5.6; queue item 31 (b), Dustin's
"add everything" 05:17Z). Findings came from mounts B3's PC test ([[mounts-b3-build]]).

**Status: LIVE, PASSED 2026-12-23** on his "Yes, run it now" (04:39Z). Main 87b69c9 (build), 66c4241 (fix after PC run 1),
55395b3 (review fixes, tested last). #118 CLOSED. PC run 1: skycraft 50/50, but a real fault (below). Run 2 at 66c4241:
fight rules 168/168, skycraft 52/52. Run 3 at 55395b3: fight rules r+g 22/22, effects 124/124. PC free from ~05:40Z,
scatter #121 thread told. Table rules 37/37 and engaged 104/104 were at run 1 only.
PC step: `node dm-kit/build-test/fight-rules/test-fight-rules.mjs --only g` (t8 and r1b too), `node
dm-kit/build-test/mounts/test-skycraft.mjs`.

**What it does (book calls, no card needed):**
- Shot at a vehicle: fight.js `vehicleOdds` takes back the system's Size and puts the book's: Core p. 162 by length +
  Dwarfs book lengths (Gyrocopter Enormous +40; Gyrobomber and bigger Monstrous +60); any other vehicle Large +20 (EiS
  Companion). Names read one at a time, the sheet's first (sky.js `vehicleNames`).
- Core p. 297: an NPC's `> Attack:` with a ranged WEAPON it has no Ranged (Spec) for is refused. Crossbow/Throwing with no
  skill on BS. Ranged (Engineering) shoots Blackpowder and Explosives with their Qualities: `ranged-skill.js` wraps the
  system's `getSkillToUse`. Ranged TRAITS untouched. PCs are not refused (system's own roll).
- Steam Gun: sky.js `arm` (cast) and `paid` add it to a Gyrocopter, a Clattergun to a Gyrobomber, when the sheet has no
  weapon. No bombs (book gives no count). Guide part `guide/mounts/vehicle-shots.md`.

**What the system (WFRP4e 10.1.2) does, read on the PC (apply to other builds):**
- A ranged weapon with no skill is ALREADY rolled on Ballistic Skill; only the card said "Weapon Skill" (slip 2 was a
  wrong label, `rangedLabel` fixes it). My first build added BS on top: never infer a target from the card's label.
- A wrap that data preparation calls goes on at `i18nInit`: `setup` is after every actor is prepared (v14), and weapons
  cache their Qualities then. The system sets its models at `init`.
- Vehicle Size comes from the sheet's Length (<=10 Tiny, 21-35 Average, default 25). `options.sizeModifier` holds the
  system's Size, unset when 0; the +0 SL rule for a hit only Size made reads it.
- A vehicle sheet's weapon is fired by a chosen passenger, on their own skills.
- `getSkillToUse` takes any skill with the group in brackets (Trade (Explosives) for a Bomb).
- Test tokens: move with fight-lib's `place()`; a plain update stops at walls. A second cast of the same name reuses the
  token, skills and all.

**Filed, not placed:** #129, a melee hit on a vehicle fails (code tries to roll its Dodge); older than this build.
Idea, not filed: an NPC crew firing the craft's gun by an `> Attack:` line.
