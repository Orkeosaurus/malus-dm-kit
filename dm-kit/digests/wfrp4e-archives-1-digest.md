# Archives of the Empire, Volume I (wfrp4e-archives1): DM digest

Premium Foundry module, enabled in Malus on 2027-01-02. It is a **sourcebook, not an adventure**:
Halflings, Dwarfs and Elves inside and beside the Empire, and one chapter on the Grand Provinces.
The full journal and table text is in `books/foundry_wfrp4e-archives1.txt` (about 317k characters,
with `######## JOURNAL` and `==== PAGE` headers, and the tables at the end). Grep it before you
speak for a Halfling clan, the Moot, Karak Azgaraz, the Laurelorn or an Imperial Dwarf quarter.
**Everything it put in the world can be seen by players** (Dustin, 2026-11-17).

**The no-improvising rule applies.** Run what the text says. The book frames itself as papers
gathered by a noblewoman kept in the Great Hospice (that place is in Volume II); her letters and
dream notes are its handouts. The Grand Provinces chapter is the Empire **in 2512 IC**, just before
The Enemy Within opens; for the Empire after that it points to Empire in Ruins, which Dustin owns.
For Dwarf rules (grudges, oaths, runes, holds) the Dwarf Bundle is the fuller book
(`wfrp4e-dwarfs-digest.md`).

## In Foundry
- **World journals** (7):
  - *Halfling Clans of the Reikland*: the twelve clans, one page each (Ashfield, Brambledown,
    Brandysnap, Hayfoot, Hollyfoot, Hayfoot-Hollyfoot, Lostpockets, Lowhaven, Rumster, Skelfsider,
    Thorncobble, Tumbleberry), each with what the clan is known for and a named NPC.
  - *A Guide to Karak Azgaraz*: the hold in the Grey Mountains allied to Ubersreik, its timeline,
    the hold today, a visitor's guide (writs of passage, the King's Highway, the trading post) and
    the kingdom around it.
  - *A Guide to the Laurelorn*: the Eonir, their birth kindreds and government, a timeline, a
    visitor's guide, and the four wards (Sun with the capital Tor Lithanel, Rain, Storm, Frost)
    with rulers, politics and who lives there, plus places on the forest's edge.
  - *The Grand Provinces*: one page each for Averland, Middenheim, Middenland, Nuln, Ostland,
    Reikland, Stirland, Sudenland, Talabecland and Talabheim. Each gives the official name, ruler,
    government, capital, internal provinces, free towns and exports.
  - *A Guide to the Grand County of the Mootland*: history, a Halfling timeline, clans within
    clans, the Mootish tongue (Haffennaff), the three areas (Aver March, Auld Styrland, the
    Greenleafs), the towns Eicheshatten, Saurapfel and Pfunzig, and outside threats.
  - *Imperial Dwarfs*: the history of Dwarfs who live in the Empire, their society, and their
    settlements and quarters in Human towns.
  - *Appendix*: four careers and the weapons (below).
- **World scenes** (2): "The Laurelorn" and "The Mootland". Region maps, not battle maps: gridless
  use, no tokens fight on them.
- **World tables** (3): `career` for a Cityborn Eonir ("Career - Wood Elf (Toriour)"), and two
  joke tables with the key `euphemism` (a participle and a noun). Draw by name with the DM
  Helper's `table`.
- **Compendia** (use `search-compendium`): 13 NPC actors, one for each of the twelve Halfling
  clans and the Dwarfs Alrik Skagsson, Gurniksson Hammerback, Karstin Largsdottir, Ragni
  Thorisson, Thyk Hurgarsson and Volund Sliverscar. 35 items: 16 career tiers (4 careers), 14
  weapons, 4 kinds of ammunition, 1 talent (Youngblood).
- **Handouts** (6, in `handouts/book-handouts.json`): the Grand Tour fairground poster from the
  Mootland chapter and five pages in the compiler's own hand.

## Rules in brief (search the text for the full version)
- **Halfling clan skills and talents (an option at character creation).** A Halfling keeps the
  Core species list and adds 4 Clan Skills and 1 Clan Talent in place of some picks. The table is
  on the page "Halfling Clans of the Reikland"; for example Ashfield adds Cool, Intuition,
  Language (Mootish), Ranged (any) and Acute Sense (Sight) or Etiquette (Soldiers); Lostpockets
  (the clanless) add Endurance, Gamble, Gossip, Intuition and Hardy or Stone Soup.
- **Halfling nobles (an option).** A Thorncobble with the Noble Blood Talent may enter the Noble
  career at character creation.
- **Eonir characters.** Most Wood Elves in the Empire are Eonir of the Forestborn (Faniour)
  kindred and use Wood Elf careers. At the GM's option a Cityborn (Toriour) Eonir uses High Elf
  careers (the `career` table above) but is still written "Wood Elf (Eonir)". A Younger (Harioth)
  Eonir uses Wood Elf careers and takes the Talent **Youngblood**. This matters for Miri
  Starling, a Wood Elf: it is her player's choice, never yours.
- **Four careers**, each entered at character creation by choice, or in place of a rolled career:
  - **Ghost Strider** (Wood Elf, Ranger; in place of Bounty Hunter): Forest Ranger, Ghost
    Strider, Windwraith, Forest's Wrath.
  - **Fieldwarden** (Mootland Halfling, Ranger; in place of Road Warden): Novice Warden, Field
    Warden, Field Warden Sergeant, Field Warden Captain.
  - **Karak Ranger** (Dwarf, Ranger; in place of Messenger): Hold Runner, Karak Ranger, Karak
    Pathkeeper, Karak Mountain Strider.
  - **Badger Rider** (Mootland Halfling, Warrior; in place of Soldier): Badger Botherer, Badger
    Rider, Badger Sergeant, Badger Master. The text asks the player to convince the GM that
    Badger Riders exist.
  Advance schemes, skills, talents and trappings are on each career's page and in the compendium.
- **Weapons** (prices and availability are for places where that people is common; some are
  almost never sold to outsiders):
  - Eonir: Eonir War Blade (Basic, +SB+3), Eonir Spear (Polearm, +SB+4), Wildwood Sword
    (Two-Handed, +SB+4), Blackbriar Javelin (Throwing); arrows Starfire Shafts and Swiftshiver
    Shafts.
  - Dwarf: Bearded Axe and Dwarf Hammer (Basic, +SB+4), Slayer's Axe (Two-Handed, +SB+6), Dwarf
    Handgun, Dwarf Pistol, Dwarf Crossbow, Drakefire Pistol (Engineering), Cinderblast Bomb
    (Explosives); shot Drakefire Shot and Precision Shot and Powder.
  - Halfling: Nan's Cleaver and Iron Skillet (Basic, +SB+3).
  Qualities, flaws and special rules are on each item in the compendium: read the item, don't
  guess.

## What to use it for
- A Halfling NPC or PC: the clan page gives manner, trades and how other clans see them.
- Gundrik Gimlisnev is a Dwarf: "Imperial Dwarfs" says how Dwarf quarters in Human towns live,
  and Karak Azgaraz is the hold nearest Ubersreik.
- Who rules where: the Grand Provinces pages. Check the year before you quote a ruler: they are
  true for 2512 IC.
- Each lore chapter has adventure hooks in short paragraphs. They are seeds, not adventures; if
  you build on one, log what you made up.
