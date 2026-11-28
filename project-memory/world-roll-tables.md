---
name: world-roll-tables
description: The 226 roll tables in the Malus world (read 2026-11-28), which the DM's tools roll, which nobody rolls, and how to read the list again
metadata:
  type: project
  modified: 2026-11-28T10:39:54.373Z
---

Read from the PC on 2026-11-28 (game off): `node tools/world-change.mjs read table.list limit=1000` and
`read compendium.index pack=<pack> limit=1000`. Both give names only; a table's wfrp4e key needs `table.get`.

**226 world roll tables**, a full import of the eight module packs: wfrp4e-core 56, eis 34, dwarfs 34, wom 46,
soc 30, up-in-arms 14, middenheim 6, tribes 6. The Imperial Zoo has no table pack. GM Toolkit's "Dark Whispers"
and Monk's name tables are in packs only. Name clashes: Eye/Hair Colour - Dwarf (core and dwarfs), Hit Location -
Quadruped (eis and up-in-arms).

**The DM's tools roll 24** (dm-helper.js, by exact name): Travel Table, Events Table, Weather Table (4 seasons),
Positive/Coincidental/Harmful Encounters, You Find Yourself In A Tavern, I Need A Job! (Who, What, Why),
Character Trait/Motivation/Quirk/Ambition, Job Generator (3), Hireling Templates, Physical Quirks, Work Ethic,
Personality Quirks. **The system rolls 14 itself** (13 table settings plus Hit Location).

**Never rolled (as of 11-28):** How Do I Know You Again?; Dooming; EiS Expanded Physical/Mental Mutations, Beast
Head, Demonic Mien, Fixations, Delirium, Riding Mishaps, Vehicle Mishaps, Optional Encounters; Orc and Goblin
Animosity and Nemesis Traits; Reckoning Table (rolled between adventures, Dwarf book), Karak Events, Delving
Encounters, Underground Tunnel Conditions, Instability Risk, Dwarf name tables; WoM Random Grimoire, Scroll,
Potion Spoilage, Brewing Disasters, Arcane Marks, Familiar Personality; Stinking Drunk; the Sea of Claws voyage
tables (Quick Voyage, Shipboard Events, Port Stay Events, weather, Available Cargo); Middenball.

**The 170 expansion tables, read against their books 11-28:** 14 the DM's tools roll, 7 Foundry rolls, 26 are
for making characters, 102 a rule in play calls for and nothing can roll (the DM has no chat box, so `/table`
is out; brief #87 adds a `table` action and an index), 21 belong to one spell, item, creature or adventure.

**Book tables not in Foundry:** Gazetteer of Reikland (Death on the Reik Companion p. 75), the Status table "We
don't serve your kind" (GM Screen booklet p. 15), Trade Rumours and Exposure (DotR Companion).

Related: [[gm-guide-reread]], [[gm-screen]], [[world-cli-design]]
