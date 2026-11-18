# DM kit text for dungeon maker build 2 (crypts, sewers, mines, squatters)

Applies to the DM kit's `CLAUDE.md`, the `make` row of the table in "Places on the fly (Scene Maker)".
Backup first: `CLAUDE.md.pre-make-b2.bak`. Three exact replacements inside that one row; if any
`old` text is not found exactly once, change nothing and report it.

1. old: `kind: "cave" \| "tunnel" \| "dungeon", by?, purpose?, folk?, rooms?, only?, size?, state?, land?, lit?, go?}`
   new: `kind: "cave" \| "tunnel" \| "dungeon" \| "crypt" \| "sewer" \| "mine", by?, purpose?, folk?, rooms?, only?, size?, state?, now?, features?, land?, lit?, go?}`

2. old: `(hold, outpost, burrow, lair, cave, hideout, cellars, prison, mine, tomb, or none)`
   new: `(hold, outpost, burrow, lair, cave, hideout, cellars, prison, mine, tomb, sewer, or none)`

3. old: `The same name gives the same place again. |`
   new: `The same name gives the same place again. `now: "<maker>"` when someone else lives in it now (orcs in an old dwarf hold): it draws only their traces (fires, bedding, loot, a barricade), never anyone. An abandoned place may have a fallen roof across one passage; the answer says where (`features: ["no collapse"]` for none, `["collapse"]` to ask for one). |`
