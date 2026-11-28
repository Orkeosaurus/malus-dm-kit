---
name: fallen-pc-facts
description: Book and WFRP4e system facts for a PC who falls to Chaos (Corruption Limits, Core p. 183), looked up 2026-11-27 so nobody re-reads
metadata:
  type: reference
---

**Books:**
- Core p. 183 "Corruption Limits": more mutations than Toughness Bonus, or more mental corruptions than
  Willpower Bonus = fallen to Chaos, soul lost; "time to create a new character"; the old one is "an NPC controlled
  by the GM, meaning you may well see the wretched creature again". The GM Screen panel repeats it.
- Core p. 183: Corruption over WPB + TB = Challenging (+0) Endurance; fail = lose WPB points and mutate; body or
  mind by d100 (Human 01-50 body, Dwarf 01-05, Halfling 01-10, Elf always mind); tables pp. 184-185.
- Core p. 171 "I Deny You!": a permanent Resilience point refuses a rolled mutation (no Corruption lost); the only
  way out. Fate is for death. Enemy in Shadows "Options: How Much Corruption?" tells the GM to remind players.
- No XP rule for the replacement. Core p. 41: a RETIRED character becomes an NPC, half earned XP. Dwarf Player's
  Guide: half XP on a dwarf's DEATH, less 25 per open Grudge. Core p. 309: henchmen make good replacements.
  GM Screen booklet p. 9: five ways to bring a new character in.
- Death on the Reik Companion p. 97: Chaos Spawn = Mutant or Gor + 2d10 mutations. Core p. 333: Mutant stat block.

**WFRP4e 10.1.2 (public source read, not run):**
- Nothing knows the limit. A mutation is an item of type `mutation`, `system.mutationType.value` "physical" or
  "mental", so code can count against TB and WPB.
- A failed mutate test only posts a table link (`handleMutationResult`); nothing is rolled or put on the sheet
  (ticket #70). `checkCorruption` opens the test in the window whose update changed the number.
- No actor type change in the system. The Character Creation button (Actors tab, `CharGenWfrp4e.start()`) works on
  a player login: without the create permission a logged-in GM makes the actor for them by socket.
- Our code: party.js `isPC` = a character owned by a player (or the GM-window PC); but fight.js, looks.js, hand.js,
  common-tongue.js, health.js `pcsNoPlayer`, dm-helper.js 540 test `type === "character"` alone, so an ownerless
  character sheet would still be read as a PC there. The DM guide has no line for the limit.

See [[fallen-pc-design]].
