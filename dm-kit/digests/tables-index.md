# Roll tables: when this happens, roll this (GM guide reread, 2026-12-03)
Every roll table in the Malus world that a rule in play calls for, by when it is rolled. Read the
part you need; never the whole file mid-scene. Draw any of them with the DM Helper:
`execute-macro {macroId: "DM Helper", args: {action: "table", name: "<exact name>"}}`, plus
`roll: N` for a die a player rolled, `mod: N` for a modifier the rule adds, `from: "<book>"` when
two tables share a name, `all: true` for a set ("Random Grimoire"). `{find: "<words>"}` lists
tables by name. It changes nothing in Foundry: you tell the result, or keep it secret.
Whose die: a roll about a PC's own luck that the book does not keep secret goes to that player
(`> Roll for <PC>: 1d10, <what>`, then `roll:`). The world's rolls and the GM's secrets are yours.
A table not in this file is for making characters or belongs to one spell or item: `find` it.

## Already rolled by a helper action
- `travel`: "Travel Table"; the Enemy in Shadows "Weather Table - Spring" (and Summer, Autumn,
  Winter); "Positive Encounters", "Coincidental Encounters", "Harmful Encounters".
- `downtime {op: "event"}`: "Events Table".
- `spark`: "You Find Yourself In A Tavern - What Happens Next?"; "I Need A Job! - Who", "- What",
  "- Why"; "Job Generator - Location", "- Objective", "- Personality"; kind `npc`: "Character
  Trait", "Character Motivation", "Character Quirk", "Character Ambition".
- `place` and `hire`: "Hireling Templates", "Physical Quirks", "Work Ethic", "Personality Quirks".
- `quirks` (by code, for an improvised NPC who gets a card; `guide/people/rolled.md`): the four "Character"
  tables, "Physical Quirks", "Personality Quirks", "Beyond the Social Norm", "Eye Colour" and "Hair Colour" by
  species (a Dwarf: the Dwarf book's), "Dooming" (Humans), "Distinguishing Features - Dwarf", "Place of Origin".

## Core Rulebook and the GM Screen booklet
- A new PC, or ties in session zero: "How Do I Know You Again?" (an offer to the players only).
- A PC is Stinking Drunk (Core p. 121): "Stinking Drunk", the player's die.

## Enemy in Shadows
- Travel: a mount pushed past its day fails its Endurance Test: "Riding Mishaps". A driver's
  Drive Test at -6 SL or worse: "Vehicle Mishaps" (`procedures/travel.md`).
- You make a mutant NPC (journal "Creating Mutants": one mutation as a rule, rarely more than
  four): "Expanded Physical Mutations - <Power>" or "Expanded Mental Mutations - <Power>"
  (Khorne, Nurgle, Slaanesh, Tzeentch, Undivided), with "Beast Head - <Power>" (Khorne, Nurgle,
  Slaanesh, Tzeentch, Undivided), "Demonic Mien - <Power>" (Nurgle, Slaanesh, Tzeentch,
  Undivided) and "Fixations" when a result calls for one. Never for a PC: a PC mutates on the
  Core tables, which Foundry rolls (`table-rules.md`).
- Someone sick with the Delirium symptom: "Delirium".
- A hit on a four-legged creature: "Hit Location - Quadruped" (two tables: `from: "Enemy in
  Shadows"` or `from: "Up In Arms"`, the book you are playing from).
- Inside the Enemy in Shadows adventure only: "Optional Encounters (Schaffenfest)",
  "Optional Encounters (Minor Sewer)", "Optional Encounters (Major Sewer)".

## Dwarf book
- Downtime in a Dwarf karak or major Dwarf outpost: "Karak Events" in place of the Events Table.
  Between adventures with a Dwarf in the party, after Events: "Reckoning Table" (up to 2 either
  way if the last adventure turned on grudges; it holds to the end of the next adventure)
  (`procedures/between-adventures.md`).
- A delve (`procedures/delve.md`): each Stage "Underground Tunnel Conditions (Ungdrin Ankor)",
  "Underground Tunnel Conditions (Dwarfen Frontier)" or "Underground Tunnel Conditions (Dread
  Warrens)" by where the party is; 1d10, on 8 or more "Delving Encounters Table".
- A fight or blast underground: "Instability Risk: Average and Large Creatures", "Instability
  Risk: Enormous and Monstrous Creatures", "Instability Risk: Blackpowder Weapons", "Instability
  Risk: Blast Attacks", "Instability Risk: Crewed Weapons", "Instability Risk: Minor Tremor",
  "Instability Risk: Earthquake"; `mod: 10` Weathered, `mod: 20` Flimsy.
- A Dwarf NPC needs a name or a home: "Dwarf Forenames (Male)", "Dwarf Forenames (Female)",
  "Place of Origin", "Distinguishing Features - Dwarf".
- Tied to one thing: "Runic Flaws Table" (a flawed rune's first use), "Rogue Idol Reaction
  Table" (its shaman dies), "Artillery Misfires", "Torpedo Misfires".

## Tribes and Tribulations
- The players set Orcs or Goblins squabbling and the leader fails a Challenging Leadership Test:
  "Orc and Goblin Animosity" (not with clear danger at hand, a Hated or feared character near, or
  a Black Orc leading).
- Every Orc, Goblin or Hobgoblin leader you name and mean to keep as a foe (a tribe's chief,
  warlord or head shaman; not the nameless boss of one fight, never an Ogre or a Troll), when you
  make them and before the party meets them: "Orc and Goblin Nemesis Traits - Cunning", "Orc and
  Goblin Nemesis Traits - Brutality", "Orc and Goblin Nemesis Traits - Ambition", one roll each
  (`all: true` on "Orc and Goblin Nemesis Traits"); a Warlord gets a second roll on each. Always,
  not only when you think of it (Dustin, 2026-12-04). The GM's secret: write them on the leader's
  NPC card under Secrets and play the tribe by them; the party learns them in play, never from a
  roll shown in chat. A leader whose traits the book lists (journal `Orc and Goblin Nemeses`)
  keeps the book's; any other leader a book names gets the traits the book's own words support,
  and a roll on each column it is silent on. He has no Fate points: killed, he stays dead.
- The book's three effects of those traits are yours to keep on the card until code keeps them: a
  Cunning trait gives the leader one asset to use (from the books Dustin owns; a book fight is never
  changed); an important step towards the Ambition gives one level of Luck, never more than his
  Fellowship Bonus (Core p. 140: one Fortune point a session each, a reroll or +1 SL, spent in the
  open), and the Ambition runs as a hidden clock of 3 or 4 steps (`offstage`), a Luck a step; a
  satisfying use of the Brutality trait frees his forces from Animosity for a week (8 days), so
  the Animosity table above is not rolled for them until the date you noted.

## Winds of Magic
- The party finds a scroll: "Scroll - Lore", then "Scroll - Max CN"; you pick a spell of that
  Lore at or under the number.
- A grimoire no book describes: `all: true` on "Random Grimoire" (Type, Lore, Max CN, Spells,
  Characteristic 1, Characteristic 2).
- Augury: "Symbols", and "Symbols (Reversed)" on a failed Test, as many as the Augury table says.
- A Trade (Alchemy) fumble: "Brewing Disasters", `mod:` the degrees of failure (+3 more for High
  Alchemy).
- A Storm of Magic: "Magical Flux" each Round.
- A region is corrupted: "Chaotic Corruption Effects" or "Necromantic Corruption Effects", twice.
- Colour for a wizard: "Arcane Marks of <Wind>", "Familiar Personality - <Wind>" (Aqshy, Azyr,
  Chamon, Ghur, Ghyran, Hysh, Shyish, Ulgu).
- A potion brewed in play is drunk: "Potion Spoilage Effects - <Volatility>" (Minor, Moderate,
  Major, Extreme), in secret; bought or found potions never (`table-rules.md`).
- Tied to one spell, item or creature: "Vortex Movement Table - Map Based" or "Vortex Movement
  Table - Abstract", "Bewilder Actions", "Beast Unbroken Actions", "Crystal Maze", "Sensory
  Loss", "Cursed Knuckleduster Diseases", "Random Caster", "Spell Syphon".

## Sea of Claws (`procedures/sea-voyage.md`)
- Each day at sea: "Sea of Claws Weather - Precipitation", "Sea of Claws Weather - Temperature",
  "Sea of Claws Weather - Visibility", "Sea of Claws Weather - Winds" (`all: true` on "Sea of
  Claws Weather") and "Wind Direction". A Navigation Test off course: "Course Change".
- Every 1d10 days at sea: "Shipboard Events", `mod:` Manann's Mood. Within 2d10 hours of docking:
  "Port Stay Events", `mod: 1` or `-1` by the Mood. A voyage nobody plays out: "Quick Voyage".
- A cargo to buy: "Available Cargo - Spring" (Summer, Autumn, Winter).
- A boat is hit: "Hit Location - Rowing Boat", "Hit Location - Sailing Boat" or "Hit Location -
  Boat with Oars and Sails", then "Critical Hits - Hull", "Critical Hits - Rigging", "Critical
  Hits - Oars", "Critical Hits - Fixtures" or "Critical Hits - Cargo". A fire aboard: "Fire
  Intensity" at each turn's end. A steam engine fails: "Steam Malfunction".
- The Stromfels miracle Manann's Mood Made Meaningless: "Manann's Mood Made Meaningless?".

## Up in Arms
- A structure takes a critical: "Structure Critical Damage". A Salvo weapon misfires: "Salvo
  Misfire".

## Middenheim
- A Middenball match (`procedures/pub-games.md`): "Athletics - Middenball", then "Brutality -
  Middenball" each Team Phase; "Middenball Random Events" at each turn's end.

## For making characters (a player's, at creation; never mid-game)
The Dwarf career tables by hold ("Career - Dwarf (Karak Azul)" and the rest), "Eye Colour -
Dwarf" and "Hair Colour - Dwarf" (two each: Core and Dwarf book), "Place of Origin", the
Middenheim career tables, "Seafarer Career - <species>", "Norse Class and Career Table".

## Never draw these: Foundry rolls them itself
"Hit Location", "Arm Critical Wounds (Up In Arms)", "Body Critical Wounds (Up In Arms)", "Head
Critical Wounds (Up In Arms)", "Leg Critical Wounds (Up In Arms)", "Minor Miscast Table (Winds of
Magic)", "Major Miscast Table (Winds of Magic)", "Grimoire Miscast Table", "Oops! Table", "Wrath of
the Gods Table", "Physical Mutation", "Mental Corruption", "Species", "Dooming", and the Tribes
miscasts "Waaagh! Miscast Table" and "Gut Magic Miscast Table" (the system rolls them on a greenskin
or Ogre miscast).

## In the books, not in Foundry (grep the text file)
- The Status table, "We don't serve your kind" (GM Screen booklet p. 15): `books/wfrp_gmscreen.txt`.
- The Gazetteer of Reikland and the Trade Rumour table (Death on the Reik Companion pp. 75-78):
  `books/WFRP_Death_on_the_Reik_Companion.txt`.
- The Gazetteer of the Duchy of Middenheim: `books/WFRP_Power_Behind_the_Throne_Companion.txt`.
