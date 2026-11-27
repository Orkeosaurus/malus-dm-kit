---
name: fallen-pc-design
description: Design (started 2026-11-27) for a fully corrupted PC becoming a DM-run NPC and a plot hook; book and system facts found, questions asked, Dustin's answers
metadata:
  type: project
  modified: 2026-11-27T13:14:10.212Z
---

Thread "Turn fully corrupted PCs into NPCs" (design on Fable; no build in this thread). Dustin 2026-11-27:
"test corrupted players becoming a corrupted npc. could be a plot hook. Rules say a fully corrupted player then
makes a new player character." Brief to come: `project-files/briefs/fallen-to-chaos.md` (not written yet).

**Book facts (so nobody re-reads):**
- Core p. 183 "Corruption Limits": more mutations than Toughness Bonus, or more mental corruptions than
  Willpower Bonus = fallen to Chaos, soul lost; "time to create a new character"; the old one is "an NPC controlled
  by the GM, meaning you may well see the wretched creature again". The GM Screen panel repeats it.
- Core p. 183: Corruption over WPB + TB = Challenging (+0) Endurance; fail = lose WPB points and mutate; body or
  mind by d100 (Human 01-50 body, Dwarf 01-05, Halfling 01-10, Elf always mind); tables pp. 184-185.
- Core p. 171 "I Deny You!": a permanent Resilience point refuses a rolled mutation (no Corruption lost). The only
  way out in the book. Fate is for death, not this. Enemy in Shadows ("Options: How Much Corruption?") tells the GM
  to remind players of it.
- No XP rule for the replacement character after a fall. Core p. 41: a RETIRED character (long-term Ambition)
  becomes an NPC and gives half earned XP; Dwarf Player's Guide: half XP on a dwarf's DEATH, less 25 per open Grudge.
  Core p. 309: henchmen "make marvellous PC replacements". GM Screen booklet p. 9: five ways to bring a new
  character in (already the guide's rule for a death).
- Death on the Reik Companion p. 97: a Chaos Spawn = Mutant or Gor profile + 2d10 mutations (needs the Enemy in
  Shadows Companion table). Core p. 333: Mutant stat block (Corruption (Minor), Mutation, Weapon+7).

**System facts (WFRP4e 10.1.2 source read):** nothing in the system knows the limit. A mutation is an item of type
`mutation` with `system.mutationType.value` "physical" or "mental", so code can count them against TB and WPB. A
failed mutate test only posts a table link: the mutation is not rolled or added to the sheet (open ticket #70).
Our DM guide has no line about the limit; DM Helper `due` only lists Corruption against WPB + TB.

**Settled from standing rules, not asked:** fair warning (full lethality), dice stand, the new character comes in
the way the player chooses, clocks are hidden from every player, builds bin and never delete, tools stay generic.

**Round 1 asked 2026-11-27 (waiting):** 1 two separate counts (body vs TB, mind vs WPB); 2 the handover moment =
the limit-breaking mutation going on the sheet, after a cost line, a wait for "I Deny You!" and the player's last
moment; 3 the same in a fight; 4 what the fallen does first is the DM's roleplay, leaning to getting away; 5 the
table is told openly, characters know what they saw; 6 new character by the book with nothing carried, or a
hireling taken over; 7 no way back. Round 2 to come: the Foundry sheet, the NPC card, the offstage clock, putting
mutations on the sheet (#70), the sandbox test.

Related: [[npc-state-movement-design]], [[dm-helper-clocks-and-wages]], [[sandbox-design]], [[foundry-automation-map]], [[dm-gm-craft-design]]
