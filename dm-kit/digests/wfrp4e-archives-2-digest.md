# Archives of the Empire, Volume II (wfrp4e-archives2): DM digest

Premium Foundry module, enabled in Malus on 2027-01-02. It is a **sourcebook, not an adventure**:
Ogres (as hirelings and as player characters), star signs, magical items, the Great Hospice of
Frederheim, and rules for large battles. The full journal and table text is in
`books/foundry_wfrp4e-archives2.txt` (about 267k characters, with `######## JOURNAL` and
`==== PAGE` headers, and the tables at the end). Grep it before you rule on any of these.
**Everything it put in the world can be seen by players** (Dustin, 2026-11-17).

**The no-improvising rule applies.** Most of this book is **optional rules**. None of them is
switched on at this table until Dustin says so (`table-rules.md`): Ogre player characters, star
signs at character creation, commissioning and crafting magical items, the Theatre of War, and
the psychological disorders. Until then use the book for what it describes (an Ogre hireling's
wage, a found scroll, the Hospice as a place) and say plainly when a player asks for a rule that
is not on.

## In Foundry
- **World journals** (7): *Gold and Grub: Ogres of the Empire* (Ogre mercenaries, what they cost,
  pit fighting, Gristle Valley, the Red Teeth Tavern in Bechafen, famous mercenaries, a timeline);
  *Grabbing A Bite: Ogre Player Characters* (species, careers, GM notes, equipment, magic, the
  Rhinox, three careers); *Signs in the Sky: Star Signs and Astrology*; *A Touch of Magic:
  Magical Items and Artifice*; *The Great Hospice* (23 pages, room by room, staff and patients);
  *The Theatre of War*; *Appendix* (Psychological Disorders, the Recuperation Endeavour).
- **World scenes** (2): "The Great Hospice" (the grounds) and "The Great Hospice Interiors"
  (walled, on a grid).
- **World tables** (26 in the book; two scroll tables share their ids with Winds of Magic, and the
  world keeps the Winds of Magic copies). Keys: `magical-artefact` (what kind of item is found),
  `magic-weapons`, `weapon-qualities`, `magical-history`, `magical-ammunition`, `magical-armour`,
  `armour-qualities`, `armour-size` (by species and by height), `magical-shield`,
  `shield-qualities`, `scroll` (Lore and Max CN), `wand`, `ring`, `talisman`, `oddities`,
  `quirks-curses`, `star-sign`, `environmental-factors` (battles), `random-creature`, and for
  Ogres `species` (a species table with Ogres in it), `career`, `hair`, `eyes`, and `corruption`.
  Draw by name with the DM Helper's `table`.
- **Compendia** (use `search-compendium`): 15 actors. The Hospice: High Priestess Margaret von
  Aschendorf, Anna-Lise Levertske, Clementine Clausewitz, Hanna Bratsch, Marie Duvallier, a
  Typical Sister, and the patients Adalmann von Hopfberg, Erzbet Wegener, Isabella and Richter
  Kless. Ogres: Isrogdal the Urgent, Ugrik the Lost, and a Rhinox (creature). Two ready
  characters: Artur Hammerfoot and Nazzaalta Talltale. 107 items: 27 weapons (Ogre weapons, war
  machines, magical weapons), 7 kinds of ammunition, 4 armours, 27 trappings (magical items), 7
  spells (the Lore of the Great Maw), 12 career tiers (Maneater, Rhinox Herder, Ogre Butcher), 20
  traits, 2 talents and 1 psychology.
- **What the module changes in the game:** the character generator gains a **Star Sign** step,
  and the Species table can be switched to one with Ogres (system Table Settings). A scene gets a
  **Mass Combat** option in its configuration; with it on, a token, tile or drawing can stand for
  an Army with a Power value, and a Power Test button rolls it to chat. Leave both alone unless
  Dustin asks.

## Rules in brief (search the text for the full version)
- **Hiring an Ogre** (not optional: this is a price list). Labourer 2/- a quick job, 6/- a day,
  2 GC a week. Mercenary 6/-, 1 GC, 6 GC. Bodyguard 8/-, 1 GC 6/-, 8 GC. Food is another 10/- a
  day from a butcher. Long-contract mercenaries expect a gold crown a day plus rations, and more
  against Undead and Daemons, because there is nothing to eat afterwards. They think in gold, not
  silver or brass. Hirelings otherwise follow Up in Arms.
- **Ogres and Size.** Ogres are Large. The Core Size rules do the work: their weapons gain
  Damaging against Average creatures and Impact as well against Small ones (and damage against
  Small is doubled); Average defenders take -2 SL on Melee defence and Small ones -4 SL; a hostile
  Ogre causes Fear in Average creatures and Terror in Small ones; smaller foes get +10 to hit;
  an Ogre need not Disengage from smaller opponents. The kit's size code already applies these.
- **Ogre gear.** Ogre-sized versions of normal trappings cost double and count double
  Encumbrance; an Ogre using gear not built for it takes -20. Their own weapons: Ogre Club,
  Ironfist, Big Ogre Club, Great Throwing Spear, Leadbelcher Gun, Ogre Pistol, Harpoon Launcher,
  Chain Trap; armour: the Ogre Gutplate (Body, 3 AP). An Ogre eats and drinks at least twice
  what a Human does.
- **Ogre player characters (optional, OFF).** Attributes, Wounds as (SB + 2×TB + WPB) × 2, Fate
  0, Resilience 3, Movement 6, species skills and talents, the rule "Not Stupid, Just Single
  Minded" (no skill or talent that leans on writing or complex artistry without the GM's leave),
  23 starting careers, and the GM notes on fitting an Ogre into a party. The text itself says an
  Ogre is overpowered on purpose and that the whole group should agree first.
- **Ogre magic.** Ogres learn only the Lores of the Great Maw, Heavens, Death or Beasts (a
  Firebelly uses Fire). Casting always involves meat; Language (Magick) runs off Toughness for
  them. The Lore of the Great Maw has seven spells: Bonecrusher, Bullgorger, Braingobbler, Taste
  Death, Trollguts, The Maw, Feast of the Fallen.
- **Star signs (optional, OFF).** After characteristics, roll on `star-sign` (25 XP for keeping
  the roll); each of the 20 signs gives a personality cue and a small effect. Further optional
  steps: an ascendant sign and five celestial mansions, all for colour. The astrology chapter
  itself (how each class treats astrologers, the Celestial College's yearly ephemeris) is lore
  you may use freely.
- **Magical items.**
  - *Found:* roll `magical-artefact` for the kind, then the kind's own tables. A found weapon may
    have a history (`magical-history`); roll in secret for `quirks-curses` (not for scrolls).
  - *Identifying:* a character with Detect Artefact touches it and makes an Intuition Test;
    other wizards have a harder road. The SL table runs from knowing everything (+6) to being
    sure of quirks it does not have (-6).
  - *Scrolls:* one spell, anyone can try: brandish it, read the words, pass a Challenging (+0)
    Language (Magick) Test as an Action; on a pass the spell is cast and the scroll is destroyed.
    Miscasts can happen but the spell counts as cast with ingredients. Dark lores on a scroll are
    a source of Corruption.
  - *Staffs* lower the CN of spells of their Lore by 1. *Wands* improve a spell's effect when held
    in the primary hand. *Rings* often hold a spell for a non-wizard. *Talismans* protect.
  - All magical weapons hurt creatures that are immune to non-magical attacks. Qualities a weapon
    already has do not stack.
  - *Commissioning and crafting (optional, OFF):* finding a willing artificer is an adventure;
    crafting is an Extended Test to 20 SL with paired Lore (Magic) and Trade Tests, then a final
    pair of Tests read on a table that runs from Unbreakable to an explosion.
  - *Temporary enchantments:* the GM's call; they last 1d100 days.
- **The Great Hospice.** A nunnery of Shallya near Frederheim, half a day north of Altdorf on the
  Middenheim road. Weapons are locked away, no violence inside, visitors obey the staff; two
  physicians' sworn statements admit a patient. A visitor's welcome goes by Status tier. Doors:
  TB 5, W 12, Challenging Pick Lock; the strong room is harder (numbers on the page). The book
  gives hooks set there; they are seeds.
- **The Theatre of War (optional, OFF; this is the book that idea #218, armies and brigands,
  waited for).** Each side has a **Power** of 0 to 100 (a table of modifiers builds it from 30).
  Before a battle, PCs may spend Endeavours: Scout, Muster Forces, Infiltrate, Sabotage, Inspiring
  Speech, Plan. A battle is 1 to 5 **Battle Rounds**: lay of the land, **Cinematic Scenes** for the
  PCs (Charge, Let it Rain, Bolster, Protect, Hold This Ground, Countdown, Breach, and examples
  such as Duel), then each army makes a Dramatic Power Test and lowers the other's Power by
  10 + SL (least 5), then everyone regroups. Highest Power at the end wins. Army upkeep, war
  machines (Ballista, Battering Ram, Cannon, Mortar, Helblaster, Helstorm, Flame Cannon,
  catapults, Trebuchet), barricade numbers and the `environmental-factors` table are there too.
- **Psychological disorders (optional, OFF).** Broken Conditions from Terror add up to a Phobia;
  spending Fate to avoid death may leave Animosity; an Ambition made impossible may leave a
  Trauma. The **Recuperation** Endeavour (Very Hard (-30) Cool, easier with good care) removes a
  Psychology. The text asks the group to agree before using any of it.
