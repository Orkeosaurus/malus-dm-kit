---
name: two-weapon-build
description: Two-weapon fix #122 (off-hand -20 by the book, Dual Wielder second strike): PASSED 12-20, rulings chosen
metadata:
  type: project
  modified: 2026-12-20T05:45:00Z
---

Thread "Fix two-weapon fighting rules", started 12-20 on Dustin's "start 119 122 124 125". **LIVE, PC step PASSED
12-20 ~05:40Z, first run, at ef659dd** (main 6db9221 build + ef659dd review fixes; his "yes" 05:16Z).
`node dm-kit/build-test/fight-rules/test-fight-rules.mjs --only o`: every o-line PASS, no GAP (the test reloaded the
hidden login itself on the new BUILD string). #122 CLOSED. #124 Surprise guide thread told the PC is free. Thread resolved on Dustin's "ok" 12-20 1:23 AM ET.

**The issue's parry diagnosis was wrong (keep):** WFRP4e 10.1.2 skips the off-hand -20 for a Parry-group weapon with
Defensive on ANY test, but drops all Qualities when the wielder has no skill in the weapon's group (Core p. 294). #79's
Test Fencer had no Melee (Parry), so its -20 parry was right. The real gap: a TRAINED wielder's ATTACK with an off-hand
Main Gauche got no -20 (p. 296's exception covers only opposing an attack). The system caches a weapon's properties by
Qualities/Flaws count, so a skill gained later shows only after the item updates.

**What it does:** `offhandOdds` (afterSetup, every window, engine on or off) adds the -20 back on such attacks (named
"Offhand (Core p. 162)" on the card); the engine's defence options use the off-hand target. Dual Wielder (Core p. 136):
an NPC's hit that opens it gets a line note; `> Attack: <NPC> on <token>[, <off-hand weapon>], second strike` takes it
once that Turn (the reversed roll, or the Critical table's roll after a Critical; system effect "dualwielder" -10 to
defences). A PC's second strike stays the card button (Rule Zero). Pure parts: malus-narrator/two-weapon-engine.js.

**Readings chosen by the book (told to Dustin):** "for your Action" = a free attack or a stray hit opens none; "no
Advantage ... unless both attacks hit" = the second roll leaves out the first strike's Advantage (-10 each, via actor
flag `malus-narrator.dualWielder`, so a PC's button roll gets it too) and a miss takes it back. The guide part
fights/attacks.md is unchanged (fight_start bundle would pass 8192 bytes); the note itself carries the how-to.

Related: [[future-fight-rules-test]], [[build-queue]], [[fights-by-code-build]]
