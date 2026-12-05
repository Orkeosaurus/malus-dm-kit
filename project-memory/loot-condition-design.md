---
name: loot-condition-design
description: Design of looted-gear condition and money rewards (thread "Design loot and monetary rewards", 2026-12-04): his words, round 1 asked and NOT yet answered, Reddit thread unread
metadata:
  type: project
---

Thread "Design loot and monetary rewards" (Fable design, 2026-12-04). No brief, no issue, nothing queued yet.
Book facts already read: [[loot-book-facts]]. Module verdict (skip wfrp4e-looting): [[module-vetting]].

**Dustin's words (2026-12-04, about 4:56 AM ET):** "as far as loot goes i imagine code could handle percentage
chances. like maybe a weapon is useless because it broke in the fight or its rusty. etc. i dont know if the book
handles that already." He also asked "how does loot work", whether the wfrp4e-looting module is useful, and to
read a Reddit thread on monetary rewards for a long 4e campaign (r/warhammerfantasyrpg, comments/gkhoqk).

**Reddit thread NOT read:** reddit.com is blocked from the cloud container (don't go round it by mirrors). No
Chrome was connected. Asked him to paste the text.

**Round 1 asked 12-04, NO ANSWER YET (the recommendations are mine until he answers):**
1. Two sources of condition: damage done in the fight carries onto the loot by the book with no roll; then one
   percentage roll a weapon or armour piece for its state before the fight, giving only book Flaws.
2. Odds by who owned it, three bands (well kept; ordinary; scavengers such as greenskins, beastmen, mutants). The
   numbers are a house rule (the books give none), proposed in the brief for his OK.
3. Never rolled: anything a book adventure places or describes, and a named book NPC's gear.
4. Rolled by code when the body is searched; the DM is told and describes it; the Flaw goes on the item so the
   system applies it and shopping #95 prices it.

**Walk-through told to him 12-04 9:18 PM ET** (he asked how code would decide an enemy's trappings' quality): one
`loot` call when a body is searched; reads the foe's sheet; fight damage kept; one d100 a piece by the owner's
row; a second roll for which book Flaw; written onto the item; Item Piles pile. Odds 90/10, 70/25/5, 40/40/20
were EXAMPLES. Owner rows live in a small data file (band, the DM's wording, tainted or not); the brief lists
every starter row with odds for his OK.

**HIS INPUTS on rows, 12-04 9:18 to 9:21 PM ET (his words; house rules unless a book is named):**
- "nurgle stuff is more likely to be rusted": Nurgle is the worst band, rust and rot wording.
- "it would probably be cursed if its good": a Chaos piece that rolls sound is marked Chaos-tainted (hidden); the
  book does the cursing (Core p. 182: contact is a Minor Corruption exposure, long carrying another; Corruption
  #92 starts them). No made-up curse effects.
- "khornate stuff is probably rusty too considering the blood": a Khorne row; my recc (not answered) one band
  better than Nurgle, blood-crusted and notched.
- "skaven stuff is often rusty as well": scavenger band; tainted only if it holds warpstone.
- "orcs and goblins dont keep their gear well either": scavenger band (Tribes backs it).
- "what about tomb kings": no owned book has Tomb Kings stats or gear (passing lore only); no code-made tomb
  curse (no owned rule). "undead gear should be its own category as well. although a vampire would keep their
  gear well maintained": UNDEAD is its own category, two rows: the mindless dead (skeletons, zombies: old,
  brittle, poor band) and vampires (well-kept band).

**Not yet asked (waits on the Reddit thread):** coin on foes with no purse listed, and reward sizes over a long
campaign.

Related: [[automation-items-design]], [[build-queue]], [[world-roll-tables]]
