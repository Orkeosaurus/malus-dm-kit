---
name: loot-owner-rows
description: Dustin's words (2026-12-04, 9:18 to 9:24 PM ET) on which enemies keep gear badly, what rust does and cursed Chaos gear, for the looted-gear condition design; one Chaos row, undead its own category
metadata:
  type: project
---

Part of [[loot-condition-design]]. Owner rows live in a small data file (band, the DM's wording, tainted or not).
Starter rows so far: well kept, ordinary, greenskins, Skaven, beastmen and mutants, Chaos followers, the mindless
dead, vampires. Book facts: [[loot-book-facts]].

**HIS INPUTS on rows, 12-04 9:18 to 9:21 PM ET (his words; house rules unless a book is named):**
- CHAOS, one row (9:23 PM: "nurgle doesnt need to be its own row", after "nurgle stuff is more likely to be
  rusted" and "khornate stuff is probably rusty too considering the blood"): my reading, told to him: Nurgle and
  Khorne fold into one Chaos-followers row, poor band, rust wording; which god only colours the DM's words.
- CURSED GEAR IS OUT (9:25 PM: "dont do house steps", after I said marking a sound Chaos weapon as tainted
  would be our house step; earlier he had said "it would probably be cursed if its good" and asked "khorne
  cursed weapons, thats in the rules?"). No god-specific cursed-weapon rule is in the owned books. Code marks
  NOTHING as tainted by itself; a thing is tainted where a book or adventure says so, OR where the DM says it
  is (9:26 PM: "well also if the dm says it is."), so the `loot` call lets the DM name a tainted piece; Core
  p. 182 then applies (Corruption #92). My reading, told to him: this is about the tainted step; the condition odds are also house
  numbers but were his own idea, so they stay unless he says otherwise (asked once).
- "what does rusty do stat wise": told him it is the DM's word for a book Flaw: light rust Unreliable, bad rust
  Shoddy (his "recc" 11:07 PM). The starting damage point for rust I floated is NOT in the brief.
- "skaven stuff is often rusty as well": scavenger band; tainted only if it holds warpstone.
- "orcs and goblins dont keep their gear well either": scavenger band (Tribes backs it).
- "what about tomb kings": no owned book has Tomb Kings stats or gear (passing lore only); no code-made tomb
  curse (no owned rule). "undead gear should be its own category as well. although a vampire would keep their
  gear well maintained": UNDEAD is its own category, two rows: the mindless dead (skeletons, zombies: old,
  brittle, poor band) and vampires (well-kept band).

**The tables, shown 12-04 9:25 PM ET and OK'D by his "recc" at 11:07 PM ET (light rust Unreliable, bad rust Shoddy
too; no starting damage point for rust).**
Sound / one Flaw / two Flaws on d100: well kept 90/10/0; vampires 90/10/0; ordinary 70/25/5; Chaos followers
45/40/15; greenskins, Skaven, beastmen and mutants 40/40/20; mindless dead 30/45/25. Which Flaw: Unreliable 01-40,
Shoddy 41-70, Ugly 71-90, Bulky 91-00; rusty rows (Chaos, Skaven, mindless dead): Unreliable 01-50, Shoddy 51-90,
Ugly 91-00. Two Flaws: roll twice, reroll a repeat.

Related: [[automation-items-design]]
