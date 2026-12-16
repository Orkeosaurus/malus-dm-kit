---
name: npc-quirks-design
description: A rolled character for recurring NPCs (#96): Dustin's answers 2026-12-04 ("recc. use every table that fits"), the table set, the design in short, the `rolled:` card marker shared with nemesis traits #98; brief READY, not built, queued before #98
metadata:
  type: project
  modified: 2026-12-05T02:16:16.263Z
---

**BUILT, PASSED 2026-12-16: see [[npc-quirks-build]].** Thread "Roll quirks for recurring NPCs" (Fable design, 2026-12-04). Brief `project-files/briefs/npc-quirks.md`,
spec #96 (`ready-for-agent`). READY, NOT BUILT; one build (Opus), at the END of the queue, before #98.

**Dustin (2026-12-04):** "are you using the character tables for npcs"; "would a dm do that" to rolling everyone;
"hmm sure" to rolling only when an NPC becomes recurring (the moment their token stops being a stranger).
**9:13 PM ET, to my two questions: "recc. use every table that fits". Don't re-ask:**
1. Tables: every world roll table that describes a person, one roll each (I went through all 226). Everyone:
   Character Trait, Motivation, Ambition, Quirk (GM Screen booklet), Physical Quirks and Personality Quirks (Up in
   Arms pp. 116-117), Beyond the Social Norm (Core p. 50). By species: Eye and Hair Colour (the five playable species;
   a Dwarf uses the Dwarf book's), Dooming (Humans; Core p. 206, GM booklet p. 28), Distinguishing Features and Place
   of Origin (Dwarfs). Left out as not fitting: Work Ethic and Hireling Templates (hirelings only), careers, species,
   talents (stats from stat blocks only), names, Job Generator - Personality, Familiar Personality, mutation tables.
2. Dark results stay in as true facts, hidden from every player, him included (about 1 recurring NPC in 7 now that
   Personality Quirks' Mental Corruption is in; he was asked at 1 in 12 and told the new figure).

**Settled from his standing rules and told to him:** rolled once when an improvised NPC gets their card (a `[card]`
block, a `meet` that turns it met, or a prep card); book NPCs never rolled by code; people already in play left
alone; what was said or shown stands (a line may be redrawn or dropped); never touches a stat block; hidden from all.

**Design in short:** card frontmatter `rolled:` (`owed`, `character`, `hireling`, `nemesis`, `none`) and a card
section `## Rolled` only code writes; the bridge marks `owed`, runs the DM Helper's new `quirks` action in the table
GM's window before the next prompt (silent draws, no doubles on the character lines), writes the card, tells the DM
in one hidden line; the card summary carries the main lines. `quirks {card}`, `{card, again}`, `{card, drop}`,
`{card, species}`, `{card, none: true}`. How-to goes in a new guide part (`guide/people/rolled.md`): the guide was
476 bytes under its 149,000 cap on 12-04.

**Seam with nemesis traits #98 (agreed between the threads 12-04):** one roll set per NPC. #96 never rolls a
greenskin, beast, monster, daemon or undead. #98 writes `rolled: nemesis` and its own line under the shared
`## Rolled`. #96 builds first and makes the route by which a helper answer has the bridge write the marker and the
section; #98 reuses it.

Related: [[token-art-known-design]], [[npc-state-movement-design]], [[dm-helper-clocks-and-wages]], [[build-queue]],
[[world-roll-tables]]
