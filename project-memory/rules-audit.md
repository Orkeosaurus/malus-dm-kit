---
name: rules-audit
description: Rules audit by the book, 12-28: what was checked, the eight slips filed (#153-#160), what could not be
metadata:
  type: project
---

Outage plan item 2 (thread "Audit the code's rules against the books", 2026-12-28, cloud only, code at 6b75c0c).
Every number and table the rule code uses was read against Dustin's owned books in /mnt/project-files/wfrp-library/text/.
Audit only: nothing fixed, no game file changed. Table rules in dm-kit/table-rules.md were respected (a table rule is not a slip).

**Filed, all `needs-triage`, none placed in the build queue (Dustin has not seen them yet):**
- #153 a fleer hit by the free attack never takes the Challenging Cool Test or Broken (Core p. 165)
- #154 the target of a Blackpowder weapon never takes its Average Cool Test (Core p. 297); the system's "Blackpowder Shock" button wants one sandbox look
- #155 a shot at Point Blank range gets no Melee or Dodge defence (Core p. 160); the players' guide admits it
- #156 fight rolls are not held to -30 / +60 in total (Core p. 162); by hand today, casting and ship guns do cap
- #157 different Conditions' penalties are added (Core p. 167: only the highest); by hand today
- #158 Critical Deflection takes the AP off after the Wounds (Core p. 299): one Wound short
- #159 a Fumble is not read as an Astounding Failure where a book names one (table rule of 11-28): Lingering test, Vehicle Mishap, a draught animal's Run test, a river boat's day; these read SL <= -6 only
- #160 neglected mount rolls Endurance where Up in Arms p. 105 says Toughness; a mount noticing its fallen rider rolls Perception where p. 108 says Initiative (small)

**Checked, no slip:** attacks, defence, damage, criticals, Conditions, psychology, ranges, two weapons, Blast, darkness,
round end; Tests (difficulties, opposed, Size, Fate/Fortune/Resolve/Resilience); money, wages, hirelings, shopping,
haggling, fares, loot, XP, Grudges; food, water, lights, healing, disease, injuries; road travel, Stages, weather,
driven vehicles, mounts; river boats; sea sailing and big ships (Sea of Claws: every table matched); skycraft
(Dwarfs); magic (Winds of Magic casting, channelling, overcasts, dispels, armour penalty; prayers, Sin, Wrath);
corruption, mutation, fallen to Chaos; nemesis Luck.

**Could not be checked:** the Death on the Reik Companion's river vessels table (pp. 32-33 are pictures in the text
copy), so the river boats' Moves and the Patrol Boat's crew of 6 stand unproved. What the WFRP4e system itself
rolls (miscast tables, spell data, critical tables) was not audited: that is the module's own data.

**Notes, not slips:** Enemy in Shadows Companion prints "Difficult (-20) Drive Test"; code uses Hard (-20).
Grapeshot Damage is -2 in Up in Arms p. 124 and -5 in Sea of Claws; code follows Sea of Claws for ship guns.
The table rule cites Core p. 152 for "Criticals & Fumbles"; the text copy has it on p. 153.
