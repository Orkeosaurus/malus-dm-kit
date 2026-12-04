---
name: npc-quirks-design
description: A rolled character for recurring NPCs (#96, Dustin 2026-12-04): code rolls book tables once when an improvised NPC gets a card; brief ready, two questions asked and not yet answered, queued at the END; the `rolled:` card marker shared with the greenskin nemesis design
metadata:
  type: project
  modified: 2026-12-04T09:32:59.639Z
---

Thread "Roll quirks for recurring NPCs" (Fable design, 2026-12-04). Brief `project-files/briefs/npc-quirks.md`,
spec issue #96 (label `needs-info` until he answers; then `ready-for-agent`). Not built.

**Dustin's words (2026-12-04, about 4:25 AM ET):** "are you using the character tables for npcs"; asked whether every
NPC should be rolled: "would a dm do that"; to "roll quirks only when an NPC becomes recurring, the same moment their
token stops being a stranger": "hmm sure".

**Asked 12-04, NO ANSWER YET (recommendations are mine until he answers):**
1. Which tables: the GM Screen booklet's character table, one roll a column (Character Trait, Motivation, Ambition,
   Quirk; Core module tables `spark` already draws) plus one Up in Arms "Physical Quirks" look. Up in Arms Personality
   Quirks and Work Ethic stay hirelings only.
2. The dark results stay in (hidden mutation, prayers to Darker powers, heresy; about 1 recurring NPC in 12), true
   and hidden from every player, him included.

**Settled from his standing rules and told to him (he may still object):** rolled once when an improvised NPC gets
their card (a `[card]` block, a `meet` that turns it met, or a prep card); book NPCs never rolled by code; people
already in play left alone; what was said or shown at the table stands (one line may be redrawn); never touches a
stat block; hidden from all players; queued at the END (he did not place it).

**Design in short:** card frontmatter `rolled:` (`owed`, `character`, `hireling`, `nemesis`, `none`) and a card
section `## Rolled` only code writes; the bridge marks `owed`, runs the DM Helper's new `quirks` action in the table
GM's window before the next prompt (silent draws, no doubles), writes the card, tells the DM in one hidden line; the
card summary then carries a "Rolled:" piece. `quirks {card}`, `{card, again}`, `{card, none: true}`. How-to goes in a
new guide part (`guide/people/rolled.md`): the guide was 476 bytes under its 149,000 cap on 12-04.

**Seam with "Give greenskin leaders nemesis traits" (agreed between the two threads 12-04):** one roll set per NPC.
This build never rolls a greenskin, beast, monster, daemon or undead. The nemesis build writes `rolled: nemesis` and
its own line under the shared `## Rolled`; its changing numbers live in the DM Helper journal flag
`world.dmHelperNemeses`. The route by which a helper answer makes the bridge write the marker and the section is built
once, by #96, which builds first; the nemesis build is spec #98 (READY 12-04, queued right after #96), brief
`project-files/briefs/nemesis-traits.md`.

**Book facts (so nobody re-reads):** the character table is in `wfrp_gmscreen_panels.txt` ("Character Trait,
Motivation & Quirk Table", 25 entries a column, d100 in fours). Up in Arms p. 116: Physical Quirks (01-06
unremarkable; 07-12 missing hand, leg, eye; 13 slow mutation in 1d10 months; 00 resembles someone the PCs know),
Work Ethic; p. 117 Personality Quirks (17 long entries, 51-55 a Mental Corruption). GM Screen booklet p. 3: give every
NPC a Motivation and at least one Ambition.

Related: [[token-art-known-design]], [[npc-state-movement-design]], [[dm-helper-clocks-and-wages]], [[build-queue]],
[[guide-lookups-design]]
