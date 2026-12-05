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

**Dustin 2026-12-04, 9:18 PM ET:** asked how the code would decide an enemy's trappings' quality (walk-through
given: one `loot` call when a body is searched, reads the foe's sheet, fight damage kept, one d100 a piece by
owner band, a second roll for which book Flaw, written onto the item, Item Piles pile; odds 90/10, 70/25/5,
40/40/20 were EXAMPLES). HIS INPUTS: "i'd also say nurgle stuff is more likely to be rusted" and "well it would
probably be cursed if its good". Told him: Nurgle is its own worst band, a Flaw on metal is worded as rust; a
Nurgle piece that rolls sound is marked Chaos-tainted (hidden), and the book rule does the cursing: contact is a
Minor Corruption exposure, long carrying another (Core p. 182; already in Corruption #92), no made-up curse
effects. Code knows Nurgle from the sheet or the DM says so on the call. Nurgle-to-rust is his house rule.
9:20 PM: "khornate stuff is probably rusty too considering the blood". Told him: owner tags live in a small data
file (band + the DM's wording + tainted or not), so Khorne is one more row; my recc, his call: Khorne one band
better than Nurgle (blood-crusted, notched, rust in the wording) since its followers live by their blades; the
tainted rule covers every Chaos god's sound gear.
9:20 PM: "skaven stuff is often rusty as well". Told him: a Skaven row in the scavenger band, rust wording, not
tainted unless the thing holds warpstone; no owned book states it (grep), so a house row. The brief lists every
starter row for his OK. 9:20 PM: "and orcs and goblins dont keep their gear well either" (his word for the
greenskin scavenger row; Tribes backs it).

**Not yet asked (waits on the Reddit thread):** coin on foes with no purse listed, and reward sizes over a long
campaign.

Related: [[automation-items-design]], [[build-queue]], [[world-roll-tables]]
