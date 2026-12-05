---
name: magic-player-casting-design
description: Magic and prayers #93 Build 2 (a player's caster): queued 2026-12-04 on Dustin's word right after Build 1, what the brief's Build 2 now holds, and his three "recc" answers (warn once before Sin, Petty Concerns ON, unscripted spells by hand)
metadata:
  type: project
  modified: 2026-12-05T02:13:14.072Z
---

Thread "Queue player spellcasting build" (Fable design, 2026-12-04). Brief `project-files/briefs/magic-and-prayers.md`,
spec #93. Not built. Nothing is open.

**Dustin, 2026-12-04, 4:48 AM ET (another chat):** "player spellcasting needs to be added 100% as well as npc
spells". So Build 2 is QUEUED right after #93 Build 1, before Corruption #92 ([[build-queue]]), and is proved on
sandbox copies (no PC casts or prays yet). This replaced his 12-03 hold ("until a PC can cast or pray").

**His answers, "recc" to all three (12-04, 9:12 PM ET; don't re-ask):**
1. The DM warns once, plainly, the first time each stricture is about to be broken; after that Sin lands unwarned.
2. Core's option "Petty Concerns" (p. 220) is ON: leaning on the same Blessing over and over in one scene, on one
   target or one injury, brings 1 Sin after one warning. Goes into table-rules.md and the players' guide at step 2b.
3. Spells and prayers with no scripted effect (about a third, some 300) stay by hand: the DM applies the text with
   its lines. When a PC learns one that has no script, a small build scripts that one: tell him then.

**Build 2 as filled in by the books (my reading of "100%", told to him, not objected to):** two PC-tested steps.
2a a player's spells: code fills the player's own dialog (armour penalty, Malignant Influence, standing modifiers)
and sets it again at the roll; `> Do: casting|praying <who|here>, <-10 | -1 SL | none>, <time>, <reason>` carries a
place's or a miscast's or a Wrath result's penalty to rolls the DM does not start; a miscast after a FAILED roll
waits for a Fortune reroll by the fight engine's own times (15 s, 30 s for a Major), after a success it is rolled at
once; a cast with nothing to choose is applied by code, one with a choice waits for one gold button and never times
out; held power in the table state, `> Do: interrupt`, `> Do: vent` (only on the player's word). 2b prayers, Sin
and dispelling: `sin` on `> Do: sheet`; Sin falls once per prayer that brought the Wrath (the system's double count
undone); a PC who can dispel gets "Dispel" / "Let it come" and code never answers for them; an NPC caster dispels by
default (`> Do: dispel <name>, off`); +1 Advantage for the same Lore in a Round.

Related: [[automation-items-design]], [[one-player-one-pc]], [[effects-build-2]]
