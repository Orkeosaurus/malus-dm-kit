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
handles that already." He also asked to read a Reddit thread on money rewards for a long 4e campaign
(r/warhammerfantasyrpg, comments/gkhoqk).

**Reddit thread NOT read:** reddit.com is blocked from the cloud (don't go round it). Asked him to paste it.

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

**His inputs on owner rows, rust and cursed gear (12-04 evening):** [[loot-owner-rows]].

**Not yet asked (waits on the Reddit thread):** coin on foes with no purse listed, and reward sizes over a long
campaign.

Related: [[automation-items-design]], [[build-queue]], [[world-roll-tables]]
