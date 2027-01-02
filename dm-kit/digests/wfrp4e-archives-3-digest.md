# Archives of the Empire, Volume III (wfrp4e-archives3): DM digest

Premium Foundry module, enabled in Malus on 2027-01-02. It is a **sourcebook, not an adventure**:
businesses the characters can own, a fuller set of armour rules, three cults (Handrich, Solkan,
Rhya), the Old Faith and Hedgecraft, animal familiars, and Altdorf origins. The full journal and
table text is in `books/foundry_wfrp4e-archives3.txt` (about 358k characters, with
`######## JOURNAL` and `==== PAGE` headers, and the tables at the end). Grep it before you rule
on any of these. **Everything it put in the world can be seen by players** (Dustin, 2026-11-17).

**The no-improvising rule applies.** Two chapters are **optional rules that change how the table
plays** and are not switched on until Dustin says so (`table-rules.md`): Enterprises and Suits of
Steel. Its Alternative Channelling is the same rule as Winds of Magic's, which is already ON here
(`wfrp4e-winds-of-magic-digest.md`). Dustin does not own Altdorf: Crown of the Empire as a module;
the Altdorf page here is character options only.

## In Foundry
- **World journals** (9): *Legitimate Business Enterprises* (the rules, ten templates, an example
  creditor, and Three Unusual Shops); *Suits of Steel*; *The Cult of Handrich* (with the Priest of
  Handrich career and miracles); *Minor Gods, Folk Worship & Hedgecraft* (the Old Faith, spirits,
  ancestors, minor gods, the Cult of Khaine, the Cult of Solkan with its career and miracles, the
  Cult of the Old Faith, hedge witches, the Lore of Hedgecraft); *The Cult of Rhya* (11 pages, with
  the Priestess of Rhya career and miracles); *Animal Familiars*; *Altdorf — A World to Itself*;
  *Alternative Channelling* (with Cants); *Lord Adalbert Knopp-Inzel* (an NPC write-up).
- **World scenes:** none.
- **World tables** (5): `enterprise-events` (d100, rolled between adventures in place of the
  normal Events table), `armet-damage`, and three `armour-fit` tables (leather and soft kit;
  brigandine and chainmail; plate). Draw by name with the DM Helper's `table`.
- **Compendia** (use `search-compendium`): 22 actors. Six NPCs: Adalbert Knopp-Inzel, Brother
  Samhel, Ella Terenz, Griselda von Wallenstein, Leonard, Ridrek Blackhelm. Six gifted animals
  (Badger, Cat, Crow, Fox, Owl, Stoat). Ten **Enterprise** actors, one for each template. 109
  items: 18 prayers, 16 spells, 24 cants, 16 career tiers (Priest of Handrich, Priest of Solkan,
  Priestess of Rhya, Power Familiar), 22 armour pieces, 11 traits, 1 talent, 1 skill.
- **What the module changes in the game:** it adds an actor type **Enterprise** and the item
  types **Cant** and its own **Armour** (`wfrp4e-archives3.armour`, the Suits of Steel pieces).
  Those armour pieces are not the Core armour items: the kit's armour and looted-gear code was
  written for Core armour, so do not hand a Suits of Steel piece to anyone while that chapter is
  off.

## Rules in brief (search the text for the full version)
- **Enterprises (optional, OFF).** A character, or several together, may own one business from
  ten templates: Courier Service, Crafting Workshop, Criminal Gang, Holy Temple, Knightly Order,
  Tavern, Market Parlour, Noble Estate, Performance Troupe, Publishing House. No character runs
  more than one.
  - *Start-up:* pay the template's cost (a Courier Service is 10 GC), or at least 10% of it with a
    **Creditor** covering the rest as Debt. While in Debt, an **Interest Payment** is due every
    downtime (it does not reduce the Debt), and the Enterprise cannot expand. Repaying Debt costs
    an Endeavour.
  - *Missed payments:* first a Conversation (the next payment is tripled), then a Warning (seized
    trappings, obstruction, or violence), then the Creditor makes an Example.
  - *What it gives:* Sources of Income, each with its own Earning Skill and a Status the owner may
    use in place of their own when earning; Trappings (premises, vehicles, hirelings); a Special
    Rule; two Alternate Events (results 55–57 and 58–60 on `enterprise-events`); adventure hooks;
    and a worked example For Sale.
  - *Expansion:* three further levels, each with a cost, a new Interest Payment, better Status and
    more trappings and rules.
  - This sits next to idea #184 (a home, on hold for buying property): tell Dustin if a player
    asks to own a business.
- **Suits of Steel (optional, OFF).** A replacement armour list (soft kits, boiled leather,
  chainmail, brigandine, plate, helmets with visors) and rules:
  - *Looted armour fit:* roll `armour-fit` by kind: Suitable Fit, Poor Fit (counts its full
    Encumbrance while worn until refitted) or Won't Fit.
  - Chainmail or plate: -10 to Stealth.
  - *Armour damage:* a damaged location loses 1 AP. **Critical Deflection:** the wearer may let
    the armour on that location lose 1 AP to ignore a Critical Wound.
  - *Repair:* an Extended Challenging (+0) Trade Test, one roll an hour, 5 SL per AP for leather,
    7 brigandine, 10 chainmail or reinforced soft kit, 15 plate; or an Endeavour (Average (+20)
    Trade, 1 AP per SL); or a smith at 10% of base price per AP.
  - *Qualities:* Impenetrable, Overcoat, Reinforced, Visor. *Flaws:* Partial, Requires Kit,
    Weakpoints. What may be worn over what is under "Combining Armour".
  - This table already has Up in Arms shields and crits ON and its own looted-gear condition
    (`loot`, #102). The two do not mix by themselves; that is why this stays off.
- **Cult of Handrich** (god of trade; Haendryk in Marienburg). Career Priest of Handrich
  (Academics): Clerk, Circuit Trader, Officiant, Profit. Blessings: Charisma, Fortune, Hardiness,
  Protection, Wisdom, Wit. Six miracles (A Deal's a Deal, Carry My Burdens, Shake On It, Supply
  and Demand, Trickle Down, Twist of Fortune); they can be invoked after a successful Test.
- **Cult of Solkan** (god of Law and vengeance). Career Priest of Solkan (Academics): Acolyte,
  Priest, Inquisitor, Grand Inquisitor. Blessings: Battle, Conscience, Courage, Hardiness, Might,
  Tenacity. Six miracles (Absolute Purity, Fist of Vengeance, Flaming Blade, Fury of the
  Righteous Sun, Light of Stasis, Still the Winds). **Solkan grants nothing to a priest with any
  Sin or Corruption points.** The other Gods of Law are lore only.
- **Cult of Rhya.** Foundation, strictures, worship, festivals, sacred sites, and the career
  Priestess of Rhya with six miracles (Rhya's Abundance, Demand, Dominion, Flock, Rage, Taming).
- **The Old Faith, Khaine, minor gods, spirits, ancestors:** lore with sample spirits, venerated
  souls and minor gods (among them Bogenauer, god of the River Bogen). Use them as written; a
  local god you make up is logged like any other invention.
- **Hedgecraft.** How hedge witches live, hide and meet, and the Lore of Hedgecraft: 15 spells
  (Dagger of the Art, Fellstave, Goodwill, Invigorate, Lovelock, Mirkride, Nepenthe, Nostrum, Part
  the Branches, Protection Pouch, Protective Charm, Sightstep, Silvertide, The Ousting, Wyrd
  Ward), and skill swaps for a Hedge Witch who is an animal doctor.
- **Animal familiars.** A gifted animal can only be a **Power Familiar** (Winds of Magic has the
  constructed kinds). Finding one: a Hard (-20) Perception Test each night with Second Sight or
  Magical Sense, or a lair (Outdoor Survival or Track, 50% chance of a gifted young), or a
  Difficult (-10) Channelling Test with Aethyric Attunement, or 200 GC for a young one (100 GC
  mature) by Commission. Then the Animal Training Endeavour (Charm Animal to befriend), a week of
  closeness, and the Spirit-Bonding ritual. Within 4 yards it gives its **Companion Trait**
  (Deception, Divination, Perception, Resilience, Stealth or Transformation): two Talents, with
  behaviours others may notice. Corruption is shared both ways. If the familiar dies, the caster
  makes a Hard (-20) Cool Test or takes 2d10 Wounds past TB and armour, and gains a Trauma. The
  career Power Familiar: Newly Bonded, Animal Familiar, Spirit Companion, Witchling. A familiar
  that advances with XP is made as a character-type actor owned by its player.
- **Cants** (with the Channelling that is ON here). A caster with channelled power may spend at
  least 1 SL of it on a Cant of their Lore: small effects, at most one a Round, most without an
  Action. One Cant is learned with the first spell of a Lore, a second with the third spell, a
  third with the sixth. 24 Cants, three for each Colour Lore, are in the compendium. Lambert
  Georgroch is a Student: if he learns a Lore, this is his to use.
- **Altdorf origins (character options).** Skill and talent lists for Humans from the South
  Bank, the East End, the Hexxerbezirk and the Docklands, and for Altdorf Dwarfs.
- **Three Unusual Shops** and **Lord Adalbert Knopp-Inzel:** ready places and a ready NPC.
