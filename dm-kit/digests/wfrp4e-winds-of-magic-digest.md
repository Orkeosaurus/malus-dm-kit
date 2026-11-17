# Winds of Magic (4e): DM digest

Source: the Foundry module **wfrp4e-wom** (enabled in Malus 2026-11-15). Full text, searchable:
`books/foundry_wfrp4e-wom.txt` (grep it, then read around the hit). In Foundry: journal folder
"Winds of Magic" (GM-only), compendia "Items/Actors/Tables (Winds of Magic)".

Why it matters here: **Lambert** is a student learning magic with no magic talents yet, and
unlicensed magic is a burning matter (campaign-arc.md). This book is the rulebook for his path,
for the Colleges, and for the people who hunt rogue casters. Lambert's magic stays his player's
call: offer, never decide.

## 1. Optional rules: which are switched on
**Status in Malus (Dustin, 2026-11-15): all three are ON**, and the WoM Minor/Major Miscast tables are
the default miscast tables:
- `useWoMOvercast` - WoM Overcasting table (below) instead of Core.
- `useWoMChannelling` - WoM Channelling (below) instead of Core.
- `useWoMInfluences` - Malignant Influences rule.
These rules **supersede Core** for all casters. The rest of the book
(careers, spells, familiars, potions, saturation) can be used either way.

## 2. Revised spellcasting (what changes from Core)
- **Casting:** Language (Magick) test; SL >= CN casts. Doubles on a success = **Critical
  Casting**: roll Minor Miscast (unless Instinctive Diction) and pick one: *Critical Cast*
  (damaging spell also inflicts a Critical Wound), *Total Power* (add the roll's tens digit to SL
  for Overcasting), or *Unstoppable Force* (can't be dispelled). Doubles on a fail = Fumble,
  Minor Miscast.
- **Grimoire:** cast a spell of your own Lore from a book, both hands free, **CN doubled**.
  Rituals from a grimoire: CN x4.
- **Magic missiles:** reverse the casting roll for hit location; Damage = spell + WPB.
- **Touch spells in combat:** after casting, Opposed Melee (Brawling) vs Melee/Dodge.
- **Ingredients:** cost CN in shillings, bought per spell; consumed; downgrade Major->Minor
  miscast or Minor->nothing.
- One instance of a spell at a time per caster. Spell bonuses/penalties don't stack (best and
  worst apply). Line of sight needed. Voice inhibited = one step harder.
- **Advantage** counts on Casting, not Channelling. +1 Advantage casting on a target already
  hit by a spell of the same Lore this round.
- **Channelling (WoM):** pick a Wind, Extended Channelling test; each SL reduces the CN of a
  spell of that Wind (min 0). Then cast at reduced CN; leftover power lost; failed cast =
  power lost + Minor Miscast. Channelled power can't Overcast. Critical Channelling (doubles on a
  success): +WPB SL, but Minor Miscast unless Aethyric Attunement. Fumble = Minor Miscast.
  **Interrupted** (damaged, Surprised): Hard (-20) Cool or lose the pool + Minor Miscast. You may
  spend an Action at the start of your turn to vent safely.
- **Malignant Influences:** near a Corrupting Influence, any failed Cast/Channel = Minor Miscast,
  and anything that would be Minor becomes **Major**. Dark Lore users are exempt for their own
  casting.
- **Warpstone:** doubles SL on Casting/Channelling but is a Malignant Influence. ~20 CN per gram.
- **Armour:** -1 SL to Casting/Channelling per AP on your most armoured location. Metal wizards
  ignore metal; Beasts wizards ignore leather.
- **Dispelling:** opposed Language (Magick) vs the caster, one dispel per round, targets you or
  a point within WP yards. Lasting spells: Extended Language (Magick) to the CN as an Action;
  +1 SL on your own spells.
- **Lores:** Elves may learn WPB Arcane Lores (after 20 Channelling advances and 8 spells in the
  previous one). Anyone may add one Dark Lore.
- **Overcasting (WoM table):** spare SL buys one step from each column at most once:

| SL | +Targets | +Damage | Range | AoE | Duration |
|---|---|---|---|---|---|
| 1 | +1 | +1 | x2 | listed | listed |
| 2 | +1 | +2 | x2 | listed | x2 |
| 3 | +1 | +3 | x2 | x2 | x2 |
| 5 | +2 | +4 | x3 | x2 | x2 |
| 8 | +2 | +5 | x3 | x2 | x3 |
| 13 | +2 | +6 | x3 | x2 | x3 |
| 21 | +3 | +7 | x4 | x3 | x3 |

  "You" spells only target the caster; Touch range and Instant duration can't be extended.
- **Random vortex spells:** AoE appears next to the caster; Average (+20) WP test to aim, it
  moves 2d10 yards; each later round it moves 2d10 in a random direction (tables "Vortex
  Movement Table - Map Based / Abstract"); a 1 ends it.
- New Minor/Major Miscast tables: "Minor/Major Miscast Table (Winds of Magic)". There is also a
  "Grimoire Miscast Table".

## 3. Rituals and Endeavours
- Rituals have CN, Type (which Lores), Learning XP, required Ingredients, Conditions (place,
  saturation), Sacrifices and Consequences if abandoned. Examples in compendium: Create
  Familiar, Create Power Stone, Imbue Staff, Create Construct, Bind Spirit Within Power Stone,
  Carve Ogham Stone, Corrupt Waystone, Cursecraft / Remove Curse, Invocate Daemon, Materialize
  the Living Swamp (Fenbeast), Conjuration of the Incarnate Elemental (Death, Fire, Beasts...).
- Summoned elementals: opposed WP/S to control; live WPB days (doubled in Extreme saturation).
- **Endeavours:** Brew Potion (needs lab unless Concoct talent), Gather Ingredients, Improve
  Familiar (Hard -20 Research), Perform Ritual (between adventures at a Heavy/Extreme site,
  **CN halved**).

## 4. Saturation, leylines and places of power
Saturation levels: **Low** (-1 SL all casting/channelling), Normal, **Heavy** (+1 SL to the
dominant Lore; 1-2 odd effects in weather, plants, animals), **Extreme** (+2 SL dominant, +1
others; 3-4 effects), **Corrupted** (bonus to Chaos/Dark magic, Minor Exposure to Corruption).
Saturation creeps up 1 level a year unless drained by leylines. Dominant Wind follows geography:
Ghyran forests/rivers/farmland; Azyr seas, mountains, towers; Shyish battlefields, graveyards,
bogs, caves; Chamon mountains; Aqshy deserts, forges; Ghur wilds; Ulgu mists; Hysh temples.
Commoners blame the gods and use nicknames ("Raven's Pickings" for a Shyish-heavy spot).
Waystones (thousands across the Empire) channel, refract, dampen (-2 SL, +2 to dispel) or
contain magic; leylines give +1 SL; nexuses +1 to +3; arcane fulcrums +1 to +8; warp rifts and
Storms of Magic are dangerous. Good adventure seed: a broken or corrupted waystone near a village.
Named sites: Forge of Henoth, Uli's Tavern and Debating Arena, Paranoth's Column, the Shadow
Maze, the High Lodge, the Vale of the Necromancer, the Cairnapan Complex.

## 5. The Colleges and the Eight Lores (one journal each)
Each Wind has a journal: Order history, a College Career, a famous NPC (actor in the compendium),
and its full Lore. College Careers (4 levels each, alternatives to the Core Wizard):
| Wind | Order | Career | Famous NPC |
|---|---|---|---|
| Hysh (Light) | Light Order | Hierophant | Ashamira Dib |
| Ulgu (Shadow) | Grey Order | Shadowmancer | Immanuel-Ferrand Holswig-Schliestein |
| Ghur (Beasts) | Amber Order | Shaman | Gregor Martak |
| Ghyran (Life) | Jade Order | Druid | Tochter Grunfeld |
| Shyish (Death) | Amethyst Order | Spiriter | Elspeth von Draken |
| Azyr (Heavens) | Celestial Order | Astromancer | Raphael Julevno |
| Chamon (Metal) | Golden Order | Alchemist | Balthasar Gelt |
| Aqshy (Fire) | Bright Order | Pyromancer | Sergov Pfeiffer |
224 spells in the compendium (all Lores, new Arcane spells like Silence, Disrupt Magic, Decipher
Curse, plus rituals). Search by name with `search-compendium`.

## 6. New careers that fit Lambert's story (non-casting or near-magic)
- **Scryer** (Augury skill, Int): fortune-telling that genuinely works; still looks like
  witchcraft to commoners. Levels include Reader of the Past / Psychometrician.
- **Mundane Alchemist** (Trade (Alchemy), High Alchemy): science that touches Chamon; suspected
  of sorcery, buildings "always explode".
- **Beadle**: college guard and porter (Groundskeeper ... Grey Guardian).
- **Magister Vigilant**: *the hunters of rogue wizards.* Secret, sponsored by each College
  (the Grey College most), dating from the Wizards' War of 1976 IC. Spy, investigator, witch
  hunter and wizard in one; often judge, jury and executioner; colleges keep it quiet. No love
  lost with witch hunters. **A perfect threat or patron for an unlicensed student.**
- New skills: **Augury (Int)**, **Psychometry (Int)**; Trade (Alchemy) and **High Alchemy**.
- Familiar "careers" (Newly Conjured, Wizardling, Spell/Combat Familiar...) let a familiar be
  played as a character.

## 7. Familiars, potions, artefacts
- Familiars (Spell, Combat, Power): made with the Create Familiar ritual; personality tables per
  Wind ("Familiar Personality - Hysh" etc.).
- Potions: brewing rules, spoilage tables (Minor to Extreme), "Brewing Disasters".
- Grimoires: random grimoire tables (Lore, Type, Max CN, Spells), scrolls, power stones, cursed
  items, Mistletaine's Mystical Miscellany (magic item list).

## 8. Law, witch hunters and the Colleges (setting notes for the Hunt track)
- Before Teclis and Magnus, magic was persecuted outright. The Order of the Silver Hammer
  (witch hunters of the Grand Theogonist) peaked under the "Witch Hunter Emperor" (c. 852 IC).
- Today witch hunters tolerate licensed College wizards as useful allies but trust none of them;
  hedge wizards and students outside the Colleges are fair game.
- The Colleges police their own through Magisters Vigilant precisely so witch hunters won't.
- "Tales of Sorcery" journal: history, Tzeentch's crystal shards, "Fuel for the Pyre", Magic
  Today, Paranoth's Wheel.

## 9. Nemeses and ready material
- Egrimm van Horstmann (renegade ex-Patriarch of Light, Tzeentch), the Blue Scribes of Tzeentch
  (P'tarix and Xirat'p, Library Disc), Mona Mimn.
- Adventure seeds: **The Auction** (a magical item sale), **The Apprentice**.
- Creatures: incarnate elementals, magical constructs, Fenbeast, familiars.
