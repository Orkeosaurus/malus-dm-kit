# The Imperial Zoo (wfrp4e-zoo): DM digest

Premium Foundry module, version 7.2.1, enabled in Malus on 2026-11-19. It is a **bestiary told as a
travelogue**. The scholar Theodosius Schreiber writes up three expeditions for Altdorf's Imperial
Zoo, with notes from his companions, and adds appendices on making money and gear from what's left
of a dead monster. The full journal text is in `books/foundry_wfrp4e-zoo.txt` (about 266k
characters, with `######## JOURNAL` and `==== PAGE` headers). Search it before you run any of its
creatures. **Everything it put in the world can be seen by players** (Dustin, 2026-11-17).

**The no-improvising rule applies.** The book itself warns that Schreiber's notes record legend,
not always fact. Use the stat blocks and rules as written, and treat the travelogue as rumour that
NPCs can repeat. Where it points to *Archives of the Empire II* (full rules for making magic items),
say that Dustin doesn't own that book.

## In Foundry
- **World journals** (5, folder "Imperial Zoo"):
  - **The Imperial Zoo:** a preface, and Vera Warnicke's letter introducing the crew.
  - **The First Expedition:** up the Talabec through the Great Forest to Fortenhaf, the Worlds Edge
    and Karak Kadrin, then home by the Stir past Waldenhof in Sylvania. Creatures: Great Stag,
    giant spiders and Forest Goblins, Great Wolf, Razorgor, Griffon, Dread Maw, Rhinox, squigs and
    Night Goblins, Dragons, Wyvern, Halagrundsor 'the Horrible', Stirpike, and the Things from the
    Dead Wood.
  - **The Second Expedition:** the Reik wetlands into Bretonnia and the Grey Mountains, ending at
    Wheburg. Creatures: Amoebae, Amphisbaena, River Trolls, Chameleoleech, Fen Worm, the Corpse
    Render of Carroburg, Dark Pegasi, Nightravens, Preyton, Great Raptors, Cockatrice, Chimera.
  - **The Third Expedition:** to Tilea, the Great Coliseum of Miragliano, and Tobaro (called
    Vedenza here). Creatures: Great Taurus, Tregara, Razorbill, beasts of the Southlands, wild
    cats, Il Potente Granchio, Siren, Merwyrm, Shard Dragon.
  - **Appendices:** Gory Riches, Potions and Unguents, Weapons and Armour, Magical Items,
    Afterword, Expected Expeditions, Pre-Generated Characters and Creature Traits.
- **The three "Incidents"** are told as journal entries, not written as adventures, but each comes
  with its stat blocks and works as a scenario seed:
  1. *The Griffon and the Ratmen.* Clan Moulder Skaven raid a nesting Griffon in the Worlds Edge
     foothills and drag her to their warren. With them are a Packmaster, Wolf Rats, a Rat Ogre
     Bonebreaker and a unique experiment.
  2. *What Happens in Wheburg.* Savage attacks and vanishings run across the Vorbergland, from
     Bögenhafen to Eilhart. Behind them are the Wayward Moon cult and a Skin Wolf. This one is
     closest to a Reikland campaign.
  3. *Lesser Evils.* In Molto, a mining hamlet under Tobaro, the Iron Circle takes "marked"
     children down into the mines. Involved are a Wight and Clan Skryre, with a Warlock Engineer
     and a "Prototype".
- **World scenes** (5): Empire, Expedition Crew, and one for each expedition. They are route and
  overview maps, not battle maps.
- **Compendia** (not imported; use `search-compendium`): **71 creature and NPC actors**. These
  include every creature above, plus Arachnarok Spider, Carnosaur, Stegadon, Great Eagle, War Lion
  of Chrace, Forest Dragon, Caledair the Scythe of Fire, Night Goblins (fanatic, squig hopper, cave
  squig swarm), a Forest Goblin shaman, Clan Moulder and Clan Skryre Skaven, a River Troll Hag, a
  Leviathan, and the six crew members. There are also 51 items: 29 trappings (potions, unguents,
  trophies), 14 weapons, 3 ammunitions, 3 Goblin prayers (Kiss of da Black Pit, Plague of
  Scuttlin', Snare 'Em Good) and the traits **Grim** and Burrow.
- **Pre-generated characters** (the expedition crew): Erich Massenbach (Artist), Jorunn
  Gromsdottir (Dwarf Apothecary), Lynathryn Nightsong (Wood Elf Hunter), Theodosius Schreiber
  (Scholar), Vasya Ghorshkov (Pit Fighter) and Kistiane Brockdorf (Jade Wizard). They can serve as
  NPCs or patrons. Never turn one into a PC.

## Rules in brief (search the text for the full version)
- **Grim (new creature trait, Rating).** At the start of its turn the creature's Advantage rises to
  at least its Rating, unless it is Surprised, Unconscious or Entangled. The book says to spend that
  Advantage on the creature's special attacks, such as a Troll's vomit or a Dragon's breath. Grim is
  part of the stat block, so don't take it off. When you pick a Grim creature for a fight you're
  making up, the book's own advice is to choose one whose Grim Rating isn't higher than the number
  of PCs. Size the fight by feel, as Dustin's fight rule says, and give the players fair warning.
- **Gory Riches (selling monster parts):**
  - The **Threat & Price Table** gives each creature's rarity (Common, Scarce, Rare, Exotic or
    Unique) and threat (Harmless ×½, Hazardous ×1, Dangerous ×2, Deadly ×3).
  - Usable material goes by size: under Average 1 Enc, Average 2, Large 4, Enormous 8, Monstrous 16.
  - A **Lore (Beasts or Medicine)** test finds the parts buyers want (Trade (Poisoner) for venomous
    creatures, Lore (Magick) for mystical ones). Each SL of failure drops the yield one size.
  - **Preservation:** Fresh (×2) lasts one day. An Outdoor Survival test with the right materials
    preserves parts (Difficult for toxins). Preserved parts turn Gamey at 6 days, Rotten at 9 and
    worthless at 12. Unpreserved parts are Gamey at 2 days and Rotten at 5. Only Exotic parts keep
    any value when Rotten. A Wizard's Conserve spell keeps 1 or 2 Enc preserved.
  - **Finding a buyer** is a Gossip test: Easy (+40) in a city, Challenging in a town, Very Hard
    (−30) in a village. If the parts are sold for their poison, the buyers are criminals, and a
    failed test draws the law. Commissioned hunts are covered too.
  - Follow the worked Cockatrice example in the text rather than doing the sums from memory.
- **Potions and Unguents** (potions, unguents, poisons, antidotes, other concoctions, and
  "apothecary or witch?"), **Weapons and Armour** (mundane items made from monster parts by
  commission, ammunition, prices), and **Magical Items** (the "Wizard's Work" crafting outline,
  example weapons, clothing and armour, odd items). Making mundane items uses the Core Crafting
  Endeavour.
- **Expected Expeditions:** advice on running a beast-hunting game. It covers patrons (the Imperial
  Zoo on Goellner Hill in Altdorf, pit fights, the Grand Coliseum in Miragliano), bringing beasts
  back alive, bounties ("Wanted, Dead"), local heroes, and maps.

## When it matters for Malus
Use it as the bestiary when the party meets a monster the Core book lacks, and as the rules for
monster-part loot, bounties and trophies. The Wheburg incident and the Imperial Zoo as a patron are
the hooks that fit the Reikland. The Clan Moulder and Clan Skryre stat blocks add to the Skaven in
the Core book. Its greenskins are Night Goblins and Forest Goblins; the Tribes & Tribulations digest
has the rest.
