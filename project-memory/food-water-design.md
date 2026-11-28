---
name: food-water-design
description: Design of food and water tracking (thirst and starvation, Core p. 181), started 2026-11-27 - book facts, what the WFRP4e system ships, module verdicts, questions asked; NOT built
metadata:
  type: project
  modified: 2026-11-27T13:16:01.874Z
---

Design thread "Track food and water for players" (2026-11-27, Fable). Dustin: "test thirst and starvation. maybe
add a tracker to help players know when they need to eat and drink." Design only; ends in
`project-files/briefs/food-and-water.md` with a sandbox test. **State: round 2 asked 2026-11-27, waiting.** This ask reverses the video-findings brief's "no ration counter" (2026-11-18).

**Dustin's round 1 answers ("recc" to all seven, 2026-11-27 11:09 PM ET; don't re-ask):** 1 build our own in the
DM Helper day engine with the system's four effects, no module. 2 counts only away from a place that sells food
(road, wilds, underground, sea, siege); in a town or inn assumed fed, nothing counted. 3 food is what the sheet
holds; one day's food comes off each sheet per game day by itself with a chat line; a player may skip or share.
4 water is free unless the DM marks it scarce; then it comes from waterskins on the sheet. HE REJECTED A GALLON A DAY (11:09 PM: "a gallon sounds insane. most people dont drink a gallon"): Claude proposed half a gallon on land as a table rule (a full waterskin = 2 days), asked in round 2. 5 code calls the
Endurance test (Roll button to the player), applies the effect and damage, tells the DM. 6 players get a small
strip ("Food 3 days · Water fine", amber at one day, red when going without) plus a private dawn chat line.
7 hirelings eat from their employer's food and are counted; mounts counted, grazing covers them where there is grass.
Round 2 (readings, recovery, foraging, spoilage, warning) asked 2026-11-27.

**Book facts (all owned texts searched 2026-11-27):** Core p. 181: Endurance, cumulative -10 a test, no base
Difficulty; water daily, food every 2 days; 1st fail -10 Int/WP/Fel (water) or S/T (food); later fails all -10
and 1d10 ignoring armour; no natural healing or Fatigue recovery; nothing on how penalties end. Stone Soup p. 145
(half food, test every 3 days). Foraging p. 127 (forage 1 + SL fed, hunt or fish 2 + 2 per SL); Fisherman p. 138,
Hunter's Eye pp. 138-139 feed self + level. Rations 2/-, groceries 10d Enc 1, inn meal 1/- (p. 302); waterskin
1 gallon (p. 301). Enemy in Shadows: PCs and mounts eat 1 Enc a day, food may spoil. Sea of Claws: a gallon of
water a day, two in heat. Dwarf Bundle: Find Water Endeavour. The brief will hold the full table.

**The WFRP4e system (10.x, src/system/config-wfrp4e.js, read from GitHub):** ships four system effects, keys
`thirst1`, `thirst2` ("Thirst 2+"), `starvation1`, `starvation2`. 1 = the first-fail penalties; 2 = -10 on EVERY
characteristic (so it stands in place of 1, like cold2) with a manual script that rolls 1d10 minus TB (min 1)
Wounds. Nothing counts days, eats rations or calls the test. Not yet tried in Malus.

**Module verdicts (never vet twice):** Mortal Needs 3.0.3 (wand-and-widgets): v14 verified, GM-dragged meters, a
WFRP4e adapter its author never tested, reads no items, not the book's rule: SKIP. Survival 1.0.1 (LoboWerewolf):
v14, needs its own Hub and Calendar modules (we use Calendaria): SKIP. Simple Nutrition 5e, FIT, Food and Water
Tracker, Burger Time: dnd5e only (the last three not v14). Ration Expiration Date: only dates rations. Cooking
Pot, Expedition Tracker, Sundry: no food tracking. foundryvtt.com is blocked from the container but the web-fetch
agent reads it.

**Where it will live:** the DM Helper's day engine (`runDays`, `pass`, `tick`, dawn `due` lines, `travel`), a pure
engine file in the narrator module like lights-engine.js, the sandbox for the test.

Related: [[dm-helper-clocks-and-wages]], [[lights-burn-design]], [[module-vetting]], [[module-search-v14]]
