# Sea of Claws (wfrp4e-soc): DM digest

Premium Foundry module, version 7.2.0, enabled in Malus on 2026-11-19. It is a **sourcebook, not an
adventure**: rules for boats and the sea, the coasts around the Sea of Claws, the Seafarer careers,
the cults of Manann and Stromfels, and a sea bestiary. The full journal and table text is in
`books/foundry_wfrp4e-soc.txt` (about 530k characters, with `######## JOURNAL` and `==== PAGE`
headers, and the tables at the end). Grep it before you rule on anything at sea. **Everything it
put in the world can be seen by players** (Dustin, 2026-11-17).

**The no-improvising rule applies.** Run what the text says. It sends you to the **Death on the
Reik Companion** for the full small-boat and river rules. Dustin owns that text
(`books/WFRP_Death_on_the_Reik_Companion.txt`). He does not own the Death on the Reik adventure,
Marienburg: Sold Down the River, or Lustria, so say plainly when the text points to one of them.

## In Foundry
- **World journals** (folder "Sea of Claws", 16): Sea of Claws (intro, timeline); Brettonia and the
  Wasteland (L'Anguille, the Great Lighthouse, Marienburg, its Cathedral of Manann, the Brotherhood
  of Seamen and Pilots, Baron Henryk's College, **Sea Magics**, Elves and Dark Elves); The Nordland
  Coast (the Imperial Navy and its traditions, Baron Ludolf Köhler, Dietershafen, Neues Emskrank,
  Norden); The Ostland Coast (Salkalten, Schönfeld the wreckers' village); Troll Country (Throgg the
  Troll King, the Sarl, the Altar of the Crimson Harvest); Kraka Ravnsvake (the Norse Dwarfs and
  their navy, Skaldor 'Reaver' Lotharksson); The Skaeling Coast (Norse raiders, the Khornate
  Snaegr, Kirkjugarður Langskipa, Olg Blóðsalt, **Norse Characters**); The Bjornling Coast (Skjold);
  The Seafarer Class; The Cult of Manann; The Cult of Stromfels; Boats and Boatbuilding; Seafaring;
  Sailing Larger Vessels; Extended Voyages; Bestiary.
- **World scenes** (2): "Sea of Claws" and "The Southern Coast". These are region maps, not battle maps.
- **World tables** (30). Draw any of them by name with the DM Helper's `table` (you have no chat
  box for `/table`); when to roll which: `tables-index.md` and `procedures/sea-voyage.md`. Their keys: `sea-of-claws-weather` (columns
  precipitation, winds, visibility, temperature), `wind-direction`, `course-change`,
  `shipboard-events`, `port-stay-events`, `quick-voyage`, `cargo` (spring, summer, autumn,
  winter), `fire-intensity`, `steam-malfunction`, `manann-mood-made-meaningless`, the boat hit
  location tables (`rowingboat`, `sailingboat`, `boat-with-oars-and-sails`), the boat crit tables
  (`crithull`, `critoars`, `critrigging`, `critcargo`; hits to fixtures use the `critoars` key too),
  and `seafarer` and `career` (the Norse class and career table).
- **Compendia** (not imported; use `search-compendium`): 52 actors. These are 18 sea creatures and
  captains, 6 crew hirelings (Doktor, Huffer, Landsman, Officer, Sailor, Seasoned Mercenary), 4 NPCs
  (Ludolf Köhler, Olg Blóðsalt, Skaldor, Throgg), 18 example boats from a coracle to a Cathayan gem
  ship, 5 named ships, and a diving bell. All boats and ships are **vehicle actors**. There are also
  199 items: 36 careers, 7 chanties, 15 prayers, 6 spells, talents, boat traits and upgrades,
  ammunition, and boat critical hits. The macros pack has Boat Movement Speed, Sea of Claws Weather
  and Shore Leave. The weather macro looks for Simple Calendar, which isn't installed, so it asks
  for the season instead.
- **What the module changes in the game:** it adds the weapon qualities Spread and Hullbreaker, the
  flaw Crewed, boat hit locations, a **Chanty** item type (a crew song, sung with Entertain
  (Singing)), and **sea trade**: `/trade` now offers maritime trade with its port gazetteer next to
  river trade. A new vehicle actor asks whether to add the crew roles and tests. The **character
  generator** now asks "use Seafarers?" before it rolls a career. Answer yes only when the player
  wants a coastal background.

## Rules in brief (search the text for the full version)
- **Three scales.** *Seafaring* covers small boats where the PCs outnumber the crew. *Sailing Larger
  Vessels* covers big crews, using Crew Tests and Morale. *Extended Voyages* resolves long trips in
  a few rolls.
- **Boat profile:** Cost, Crew, Sail M (C), Oars M (C), Manoeuvre, Size, T, W, Carries. C is the
  minimum crew. Cargo over Carries costs M and Manoeuvre, and 50% over makes the boat unseaworthy.
- **Boat Handling Tests:** use the steerer's Sail, or the best rower's Row (others can assist).
  Lore (Oceans) adds its tens digit. Without Sail, a PC can't sail on the ocean. How often to test
  depends on the sea: calm water is Average (+20) once a shift, a gale is Difficult (−10) every hour,
  and the Dragon's Maw in a storm is Very Hard (−30) every Round. The **Progress** table turns SL
  into speed, from M+2 at 4+ SL down to half M at −5 or worse. Rowers check fatigue every 2 hours,
  and sail and tiller hands every 8.
- **Manoeuvres, chases and collisions:** Manoeuvre Tests are Boat Handling Tests plus the boat's
  Manoeuvre. Pushing past M+4 risks damage. In chases, test every 10 rounds until the boats are in
  range. Collisions give three Perception chances to spot the hazard, then a Manoeuvre Test.
- **Weather:** roll each column of `sea-of-claws-weather`. Add +2 in spring and autumn and +4 in
  winter, and subtract 2 on warmer seas. **Navigation** is one test a day on the Bearings table; a
  bad result means rolling `course-change`.
- **Damage:** boats have T and W like characters. Roll hit location on the boat tables. A double
  on a successful hit, or any hit at 0 Wounds, is a Critical. Repairs take Trade (Boatbuilding),
  or Trade (Carpentry) at −10. A hull needs a slipway. A port boatwright charges 1 GC per Wound.
- **Large crews:** a **Crew Test** sums the tests of several role-holders (Captain, Chantyman,
  Deckhand, Helm, Navigator and others). **Morale** starts at 75 and is recalculated weekly using the
  Morale Modifiers table (pay, food, the captain's conduct, omens, port leave, hostile waters,
  officers per crew). High Morale gives SL bonuses; low Morale risks desertion and mutiny. There
  are rules for disease (scurvy too), provisions with costs, and crew hirelings.
- **Extended voyages:** work out daily distance from speed and winds, and keep a running
  **Manann's Mood** for the ship (sacrifices, a priest aboard, a well-treated ship's cat, a birth
  caul; against that, bananas aboard, killing an albatross, saying "drown", invoking Stromfels).
  Roll `shipboard-events` every d10 days at sea, modified by Manann's Mood, and `port-stay-events`
  within 2d10 hours of docking. Each 8-day week at sea allows one **Endeavour**, chosen from a set
  list plus Opportune Trade and Mapmaking. *Very Quick Long Voyages* uses one Hard Going Crew Test
  and a roll on `quick-voyage`.
- **Maritime trade:** buy by port (Produces, Surplus, cargo size, Haggle) and sell where there's
  Demand. Marienburg and Lothern are the big markets. Use `/trade` with the maritime option.
- **Sea magic** (on top of the Winds of Magic rules, which are ON in Malus): Beasts crits and
  fumbles on doubles and on multiples of 10; Fire takes −1 SL to Channel, but +1 SL on a burning
  ship; Heavens gets +1 SL in storms and −1 SL when becalmed; Life doubles Channelling SL but
  miscasts Major. There are six new sea spells.
- **Seafarer class:** an optional replacement for the Riverfolk section of the career table. It has
  8 careers (Beachcomber, Chantyman, Huffer, Officer, Sailor, Sailor-Priest of Manann, Ship's
  Gunner, Wrecker), class trappings, and the talents Chanty, Crew Commander and Master and Commander.
- **Cults:** Manann has strictures, Sacred Salt, holy orders and 8 prayers. Stromfels, the
  proscribed god of predators and wreckers, has strictures, penances, a Priest of Stromfels career
  and 7 prayers.
- **Norse characters:** optional species rules for Bjornling, Sarl and other Norse. Use them only
  if Dustin agrees to a Norse PC.

## When it matters for Malus
Use it whenever the party takes to the water, whether on a coast, an estuary or out at sea. Use its
boat damage, hit locations and crits on river boats too, such as the Berebeli barge in Enemy in
Shadows, and take the river handling rules from the Death on the Reik Companion. The sea creatures,
Norse raiders and Stromfels cultists can fill a coastal scene. Each is an improvised fight, so size
it by feel and give fair warning. Never change a stat block from the book.
