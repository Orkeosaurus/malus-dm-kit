# Dustin's WFRP Library: index for the DM

Source folder on Dustin's PC: `J:\warhammer fantasy roleplay` (read 2026-11-10). Every book has been turned into searchable text in `/mnt/project-files/wfrp-library/text/` (layout-preserved, so page breaks and two-column text can interleave). **To look something up, grep the text file, then read the surrounding lines.** Example: `grep -n -i "kurts" text/nightofblood_cubicle7.txt`.

The books are the foundation for Claude acting as DM for Dustin's WFRP 4e game (Foundry v14, world "Malus"). Rules quick reference: [wfrp4e-dm-rules-digest.md](wfrp4e-dm-rules-digest.md). Greenskin lore: `../wfrp4e-greenskins-lore-digest.md`.

Edition matters. **4e** books can be used as written. **2e** books (Black Industries, 2005) use different stats and mechanics: keep the plots, NPCs and locations, but swap 2e stat blocks for 4e equivalents from the Core bestiary (digest §11). In 2e, "Attacks" and "Wounds" differ, and Fate works similarly.

## How the PDF folder is sorted (2026-11-24)

On the PC the PDFs are sorted by whether the book is in Foundry (checked against Cubicle 7's package list on foundryvtt.com). Only the PDFs moved; the searchable text is where it was.

- `1 - Already in my Foundry`: the Core Rulebook folder (rulebook, errata, Reikland map), the GM Screen booklet (its tables are in the Core module), Up in Arms, the Middenheim folder.
- `2 - Foundry module not owned`: Altdorf: Crown of the Empire zip (`wfrp4e-altdorf`), Starter Set zip (`wfrp4e-starter-set`), Rough Nights & Hard Days (`wfrp4e-rnhd`; its module was bought and installed 2027-01-02, so the PDF belongs in folder 1, not yet moved), Buildings of the Reikland (in Places & Perils, `wfrp4e-owb3`), If Looks Could Kill (in Ubersreik Adventures I, `wfrp4e-ua1`), the Death on the Reik, Power Behind the Throne and Horned Rat companions (each volume's module holds its companion: `wfrp4e-dotr`, `wfrp4e-pbtt`, `wfrp4e-horned-rat`), Empire in Ruins with its endpapers and companion (`wfrp4e-empire-ruins`).
- `3 - Not in Foundry`: Night of Blood (only a fan conversion exists), One-Shots of the Reikland; in `2nd edition\` the 2e Core, Ashes of Middenheim, Spires of Altdorf and Plundered Vaults.
- `Duplicates`: byte-identical second copies (`wfrp_4theditionrulebook.pdf`, `rulebook_enemywithin_V2.zip`, the long-named Buildings of the Reikland, `WFRP_Empire_in_Ruins_Companion (1).pdf`) and the `__MACOSX` leftovers.
- `_book-sort-2026-11-24\`: `moves.csv` lists every move; `undo.ps1` moves them back.
- Not turned into text yet: Altdorf: Crown of the Empire (book and maps) and the Starter Set (Adventure Book, Guide to Ubersreik, sheets) are only in their zips.

## Rules

| Book | Ed. | Text file | What it's for |
|---|---|---|---|
| WFRP 4e Core Rulebook (352 pp) | 4e | `wfrp_4theditionrulebook.txt` | Everything. Also in `rulebook_enemywithin_V2.zip` (identical, plus errata and Reikland map). See the digest for page refs. |
| Core Errata v1.1 | 4e | `WFRP_Errata_28_Feb.txt` | Already folded into this PDF printing and the digest. |
| GM Screen booklet (32 pp) | 4e | `wfrp_gmscreen.txt` | GM advice: themes (class struggle, grim and perilous), social Status and costs of living, running combat (retreat, Advantage tips), handling character death ("survival at a cost"). |
| GM Screen panels (the GM's side of the screen) | 4e | `wfrp_gmscreen_panels.txt` | Quick reference from the official screen and a fan-made updated screen, checked against the books and set to this table's optional rules: difficulty, success levels, ranges, Advantage, Fate/Fortune/Resilience/Resolve, hit locations, Up in Arms critical hits and death, healing, Corruption, psychology, every Condition, money, availability, XP, advancement costs, movement, travel, creature size, weapons, armour, weapon/armour/item Qualities and Flaws, Creature Traits, Winds of Magic casting, skills, names, the trait/motivation/quirk table. Grep a `## ` heading, or an entry's name at the start of a line; the book and errata win where they differ. |
| Up in Arms (143 pp) | 4e | `warhammerfantasyroleplay_upinarms.txt` | Military sourcebook covering the State armies, new soldier careers, knightly orders (Blazing Sun, White Wolf, Panther), mercenaries and Tilean characters, and the Cult of Myrmidia. Also expanded weapons, shields and blackpowder, structures and siege weapons, hirelings and henchmen, complex pursuits, mounted combat, **Group Advantage** rules, and new talents. |
| WFRP 2nd Edition Core (259 pp) | 2e | `wfrp_2ndeditioncorerulebook.txt` | Old ruleset. Useful for extra setting lore and inspiration only. |

## The Enemy Within campaign (4e Director's Cut)

Dustin has **Vol 1 Enemy in Shadows in full** (premium Foundry module since 2026-11-17, with its Companion material: see `wfrp4e-enemy-in-shadows-digest.md`, text in `books/foundry_wfrp4e-eis.txt`), the companions for volumes 2–4, and the full Volume 5. **Not in the folder:** the main books for Vol 2 (Death on the Reik), Vol 3 (Power Behind the Throne) and Vol 4 (The Horned Rat). The companions are add-on material and can't run those volumes alone. Don't make up the missing volumes.

- **Enemy in Shadows, Vol 1 (full, Foundry module)**: Kastor Lieberung's double, the Purple Hand, the coach journey to Altdorf, the Berebeli and Josef Quartjin, Bögenhafen and the Schaffenfest, Teugen, Gideon and the Ordo Septenarius ritual. Companion parts: Road Wardens, travel rules, Supporting Cast, side adventures. There are 71 fan-made battle maps too.

- **Death on the Reik Companion** (`WFRP_Death_on_the_Reik_Companion.txt`): Easter eggs; herbs and their uses; deleted scenes; the Empire's rivers, locks and tolls; river navigation, boat damage and hazards; Imperial River Patrol; fellow-traveller NPC types; riverfolk encounters; semaphore service; boat customisation; **trading rules**; wreckers, smugglers and pirates; river bestiary (giant leeches, Reik eels, naiads, river trolls); waterborne diseases; **The Red Crown (Tzeentch cult) GM guide**; the Emperor Luitpold riverboat; and the adventure *Vengeance of the Gravelord*.
- **Power Behind the Throne Companion** (`WFRP_Power_Behind_the_Throne_Companion.txt`): *The Graf's Garden Party* (Middenheim event); cameo adventures (The Wine of Madness, Watch the Birdie, Nice Teddy, Down Among the Dead Men, Devouring the World); Golthog the Ogre mercenary; **the Jade Sceptre (Slaanesh cult) GM guide** and Lore of Slaanesh; **Cult of Ulric**; key Middenheim NPCs (Sascha Rothbert, Hausmeister Breugal, Nastassia, Alfric Half-Nose, Thognar, High Priestess Edel Mueller…); The Changeling; *The Ritual* (Yellow Fang); *Flying Death Skulls*; *The Wizard in the Woods*; pregens.
- **The Horned Rat Companion** (`WFRP_The_Horned_Rat_…Companion1.txt`): **Skaven history, clans, weapons, magic and bestiary** (Clans Eshin, Mors, Rictus, Pestilens/Septik, Moulder, Skryre); the Skaven conspiracy; the Yellow Fang cult; the Middle Mountains guide; *Brass Keep*; Dwarf Ironbreakers; and the adventures *A Little Help From My (New) Friends* and *Horror in the Darkness* (Oberholzbek mine), plus a Gravelord chapter.
- **Empire in Ruins, Vol 5 (full campaign book, 208 pp)** (`CB72423_Empire_in_Ruins_Release_23.09.21.txt`, from the zip): the finale. The PCs are rescued by Baron Heinrich Todbringer's dirigible *Sky Wolf* and return to a Middenheim in a fracturing Empire (civil war, Nordland rebels). It confronts Gideon and Sheerargetru, the Changeling and the Gravelord. It needs the earlier volumes for context.
- **Empire in Ruins Companion** (`WFRP_Empire_in_Ruins_Companion.txt`): Shining Rock (Ulrican relic); Altdorf in chaos (Blue Scribes, body thief…); **the Madcraw greenskin tribe** (Olgog Gristlefang, Gitface), which is very relevant to an orc-heavy game; the Imperial Ostlanders; the Nordland question; alternative Empires (how the rival claimants win); the Changeling; ominous threats; *The Road to Blackfire Pass*; *The Bigger They Are*; *The Siege of Diesdorf* (a 5-day siege scenario); the Gravelord's attack.

## Setting books

- **Middenheim: City of the White Wolf** (4e, 160 pp, `WFRP-Middenheim-City-of-the-White-Wolf_18.01.2021.txt`, from the zip): the full 4e city sourcebook for Middenheim (districts, politics, cults, NPCs, adventure hooks).
- **Buildings of the Reikland** (4e, 16 pp, `wfrp_buildingsofthereikland.txt`, also a duplicate copy): ready-made locations with maps. Herbert Harzert's cheese shop, Oldenhaller Warehouse, Limburg's Farm, Widow Hurkle's Boarding House, The Pouncing Pegasus and The Drum and Hat inns, Hartsklein Lock, Tower NG-163-HY (semaphore), Pfeiffer Toll Gate, Walen Temple, and the Diesdorf Table. Several tie into *One-Shots of the Reikland*.

## Ready-to-run adventures (4e)

- **Night of Blood** (11 pp, `nightofblood_cubicle7.txt`): **the best first session.** One night with new characters, set at any road or river spot. A storm forces the PCs to the Hooded Man inn and ferry. Beastmen hunt them in the woods on the way. The inn has been taken by the cultist Hans Jinkerst (disguised as a road warden) and mutants: Otto the fat "landlord", Fagor with bulging eyes, Grat the wall-crawler eating the stable boy, and skull-faced Wilhem (Fear 1). They serve stew drugged with *kurts* (1 dose Fatigued, 2 Unconscious; Very Hard Perception to taste it) and plan to sacrifice the captives in a hidden Tzeentch shrine under the cellar. The shrine's statue becomes a Pink Horror (Fear 2) that splits into two Blue Horrors and turns on the cultists. At dawn, suspicious road wardens arrive. XP: 50–75 roleplay, +30 mutants, +50 statue or daemon, +25 road wardens.
- **If Looks Could Kill** (30 pp, `wfrp_iflookscouldkill.txt`): merchant Rutger Reuter hires the PCs to guard a mill-building camp on the Grausee. Their barge sinks on the way. At camp, the Dwarf foreman Thulgrim and partner Johanna Stiegler hate each other, and the Strigany labourers fear the standing stones (oghams). Reuter is murdered and staged as "the Beast of the Ortschlamm". Stiegler hired the killers, and a real basilisk is hunting them in the swamp. Thulgrim then steals the paychest. The ending is the PCs' moral call.
- **One-Shots of the Reikland** (38 pp, `wfrp_oneshotsofthereikland.txt`): five short adventures, each one session. Several use maps from *Buildings of the Reikland*.
  1. *Come Drown With Me*: ravens, a descent into darkness, Kurgorn Three-Eyes (NPC Henrietta Garland).
  2. *The Lock-In*: an inn lock-in with a witch hunter, a bear called Grumbles, and a Disc of Tzeentch.
  3. *The Siege of Walen Temple*: beastmen besiege a temple (Krezok Soulflayer, Father Stihlman, militia captain Else Frink).
  4. *Curd Your Enthusiasm*: cheese-shop horror at Herbert Harzert's, with skaven (Squitshank).
  5. *A Sheep in Wolf's Clothing*: Limburg's Farm, a wolf mystery.
- **Rough Nights & Hard Days** (98 pp, `warhammerfantasyroleplayfourtheditionroughnightsandharddays.txt`): five linked or standalone adventures that also slot into The Enemy Within.
  1. *A Rough Night at the Three Feathers*: a farce at a coaching inn, built around Gravin Maria-Ulrike von Liebwitz on her way to trial by combat.
  2. *Inn Trouble / Trial by Combat* at Kemperbad, where Baron von Dammenblatz rigs the duel and witch hunter Matthias Hubkind investigates.
  3. *A Night at the Opera*: Nuln, the Staatsoper.
  4. *Nastassia's Wedding*: Castle Grauenberg.
  5. A ball in Ubersreik with skaven warpstone poisoning.

  Appendices cover **Gnomes as a playable species** and **pub games** (Al-zahr, Alvatafl, arm wrestling, bowls…).

## 2nd-edition adventures (plots usable; convert stats)

- **Ashes of Middenheim** (2e, 99 pp): part 1 of the *Paths of the Damned* trilogy, set after the Storm of Chaos. It includes a district-by-district Middenheim gazetteer and Undercity, plus a 2e-era picture of Middenheim's powers. Plot: skaven in the sewers, a brass skull artefact, poisoners, a Sigmarite vs Ulrican riot, and the trial of witch hunter Jakob Bauer. Note that 4e's Middenheim is set *before* the Storm of Chaos, so the timeline differs.
- **Spires of Altdorf** (2e, 99 pp): part 2. Altdorf gazetteer (Colleges of Magic, Temple of Sigmar, guilds, local colour, chance meetings, combat obstacles), plus the hunt for the second shard and an artefact intrigue with an NPC relationship map. (Part 3, *Forges of Nuln*, is not in the folder.)
- **Plundered Vaults** (2e, 99 pp): an anthology.
  - *The Grapes of Wrath*: Pritzstock village during the grape harvest.
  - *For Love or Money*: Mittleresdorf. A noble's runaway daughter turns out to be part of a skaven deal.
  - *The Haunting Horror*.
  - *A Rough Night at the Three Feathers* (2e version).
  - *Carrion Call*: Schloss Vonreuter, with necromancer Ondurin Vonreuter.
  - *Sing for Your Supper*: a butcher rivalry investigation.

## Other items in the folder

- Duplicates: in the `Duplicates` folder since 2026-11-24 (see above).
- `WH40K Final Liberation/`: a video game install, not a book.

## Foundry premium modules (installed and enabled in Malus, 2026-11-15; four more 2027-01-02)

Official Cubicle 7 content in Foundry: compendia (careers, talents, spells, items, actors, tables)
plus GM-only journals and maps imported into the world. Journal text was exported to `books/foundry_*.txt`
for grepping. Digest per book:

| Module | Text | Digest | Highlights |
|---|---|---|---|
| WFRP4e Core Rulebook (`wfrp4e-core`) | (PDF above) | `wfrp4e-rules-digest.md` | All core compendia. |
| Winds of Magic (`wfrp4e-wom`) | `foundry_wfrp4e-wom.txt` | `wfrp4e-winds-of-magic-digest.md` | Revised casting/channelling/overcasting, 8 College careers, 224 spells, rituals, familiars, potions, saturation and waystones, Magisters Vigilant. **Lambert's book.** |
| Up in Arms (`wfrp4e-up-in-arms`) | `foundry_wfrp4e-up-in-arms.txt` (+ PDF text) | `wfrp4e-up-in-arms-digest.md` | Group Advantage, alternative injury, complex pursuits, mounted combat, hirelings, soldier/knight careers, weapons. |
| Dwarf Bundle (`wfrp4e-dwarfs`) | `foundry_wfrp4e-dwarfs.txt` | `wfrp4e-dwarfs-digest.md` | Grudges and oaths, runesmithing (68 runes), Dwarf origins and careers, gear, underground rules, Karak Norn maps. **Gundrik's people.** |
| Tribes & Tribulations (`wfrp4e-tribes`) | `foundry_wfrp4e-tribes.txt` | `wfrp4e-tribes-digest.md` | Greenskin templates, Waaagh! magic, 7 ready tribes (Cluster-Eye goblins of the Drakwald are closest), trolls, 49 actors. |
| Middenheim (`wfrp4e-middenheim`) | `foundry_wfrp4e-middenheim.txt` (+ PDF text) | `wfrp4e-middenheim-module-digest.md` | City maps, 40 NPCs, Low Kings underworld, dark cults, Middenball. |
| Sea of Claws (`wfrp4e-soc`, 2026-11-19) | `foundry_wfrp4e-soc.txt` | `wfrp4e-sea-of-claws-digest.md` | Boats, seafaring, crews and Morale, long voyages, Manann's Mood, maritime trade, sea magic, Seafarer careers, Manann and Stromfels, Norse coasts and characters, sea bestiary, 23 ship actors. A sourcebook, not an adventure. |
| The Imperial Zoo (`wfrp4e-zoo`, 2026-11-19) | `foundry_wfrp4e-zoo.txt` | `wfrp4e-imperial-zoo-digest.md` | Bestiary of 71 creatures (Grim trait), three expeditions with scenario seeds (Clan Moulder, a beast cult around Wheburg, Clan Skryre), monster-part prices, potions and trophy weapons. |
| Archives of the Empire Vol. I (`wfrp4e-archives1`, 2027-01-02) | `foundry_wfrp4e-archives1.txt` | `wfrp4e-archives-1-digest.md` | Halfling clans of the Reikland, Karak Azgaraz, the Laurelorn and the Eonir, the Grand Provinces, the Mootland, Imperial Dwarfs; careers Ghost Strider, Fieldwarden, Karak Ranger, Badger Rider; Eonir, Dwarf and Halfling weapons; 13 NPCs, 2 maps. |
| Archives of the Empire Vol. II (`wfrp4e-archives2`, 2027-01-02) | `foundry_wfrp4e-archives2.txt` | `wfrp4e-archives-2-digest.md` | Ogre mercenaries and what they cost, Ogre characters, star signs, magical items and how they are found and made, the Great Hospice (2 maps), the Theatre of War (battles), psychological disorders; 15 actors, 26 tables. |
| Archives of the Empire Vol. III (`wfrp4e-archives3`, 2027-01-02) | `foundry_wfrp4e-archives3.txt` | `wfrp4e-archives-3-digest.md` | Enterprises (a business the party owns), Suits of Steel (armour piece by piece), the cults of Handrich, Solkan and Rhya, the Old Faith, the Lore of Hedgecraft, animal familiars, Cants, Altdorf origins; 22 actors. |
| Rough Nights & Hard Days (`wfrp4e-rnhd`, 2027-01-02) | `foundry_wfrp4e-rnhd.txt` (+ PDF text) | (the PDF entry above) | An adventure book: five adventures with 6 maps, 103 actors and 4 tables, and two appendices, Gnomes (a playable people) and Pub Games. Run it from its adventure pack, not from here. |

Compendium name lists (careers, spells, actors, tables per module): `books/foundry_premium-modules-items.json`.
Roll tables, by when a rule calls for each, drawn with the DM Helper's `table`: `tables-index.md` (2026-12-03).
Optional rules ON (2026-11-15): Up in Arms crits/bleeding/shields and WoM Overcast/Channelling/Influences.
Group Advantage OFF.
Archives of the Empire (2027-01-02): each volume's optional chapters are OFF until Dustin says so: Ogre player
characters, star signs at character creation, commissioning or crafting magical items, the Theatre of War,
psychological disorders and Recuperation, Enterprises, Suits of Steel, and Gnome characters from Rough Nights.
If a player asks for one, say it is in his books and not switched on, and ask Dustin. What is simply more of the
world is in use: the new careers, weapons, cults, miracles, the Lore of Hedgecraft, gifted animals, magical items
as treasure, Ogre hirelings at their prices, the lore chapters and the maps.

## From the DM's guide (moved here 2026-12-04, guide look-ups #89)

What the guide said of the premium modules; the guide keeps which optional rules are ON and the not-owned warnings.
- **Premium Foundry modules (enabled 2026-11-15):** Winds of Magic, Up in Arms, Dwarf Bundle,
  Tribes & Tribulations, Middenheim. Digests:
  `digests/wfrp4e-winds-of-magic-digest.md` (casting, magic law, Magisters Vigilant),
  `wfrp4e-dwarfs-digest.md` (Dwarfs: grudges, oaths, runes), `wfrp4e-up-in-arms-digest.md`,
  `wfrp4e-tribes-digest.md`, `wfrp4e-middenheim-module-digest.md`; full text in
  `books/foundry_wfrp4e-*.txt`. `digests/wfrp4e-rules-digest.md` is a rules quick reference
  from the 4e Core with page numbers; `digests/wfrp4e-greenskins-lore-digest.md` is orc lore.
  The WFRP4e Core Rulebook module is enabled too (bestiary, items, tables, scenes in the
  `wfrp4e-core.*` compendia). **Enemy in Shadows** (`wfrp4e-eis`, Enemy Within Vol 1 with its
  Companion material) was added 2026-11-17: digest `digests/wfrp4e-enemy-in-shadows-digest.md`,
  text `books/foundry_wfrp4e-eis.txt`. Its 71 fan-made battle maps (`wfrp4e-eis-maps`) are in the
  scene folder "Enemy in Shadows - Fan Maps", on their own squares, 2 yards a square.
  **Sea of Claws** (`wfrp4e-soc`, added 2026-11-19) holds the rules for boats, the sea, ship crews,
  long voyages and sea trade (`/trade` now has maritime trade), the coasts and the Norse, Seafarer
  careers, Manann and Stromfels, and sea monsters: digest
  `digests/wfrp4e-sea-of-claws-digest.md`, text `books/foundry_wfrp4e-soc.txt`.
  **The Imperial Zoo** (`wfrp4e-zoo`, added 2026-11-19) is a bestiary of 71 creatures with
  the Grim trait, three expedition write-ups, and rules for selling monster parts (Gory Riches):
  digest `digests/wfrp4e-imperial-zoo-digest.md`, text `books/foundry_wfrp4e-zoo.txt`.
  Generators, GM Toolkit, Night Vision and Pursuits are free community add-ons.

## Gaps worth knowing

- Not owned: Altdorf: Crown of the Empire as a module (the PDF is owned, not yet text), Salzenmund, Lustria, Death on the Reik module, etc.
- The core books of Enemy Within volumes 1–4 are missing.
