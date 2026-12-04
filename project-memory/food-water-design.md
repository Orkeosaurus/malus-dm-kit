---
name: food-water-design
description: Design of food and water tracking (thirst and starvation, Core p. 181), DONE 2026-11-27; BUILT and LIVE 2026-12-04, PC step PASSED (7580e95, fixes 66da179)
metadata:
  type: project
  modified: 2026-11-28T05:52:49.403Z
---

Design thread "Track food and water for players" (2026-11-27, Fable). Dustin: "test thirst and starvation. maybe
add a tracker to help players know when they need to eat and drink." Brief READY TO BUILD:
`project-files/briefs/food-and-water.md` (main, 23a65c5); spec issue **#80** (ready-for-agent). NOT built.
QUEUED at the end of the build queue (Dustin, 2026-11-28 12:52 AM ET: "q it"; [[build-queue]]). It reverses the video-findings brief's "no ration counter" for food and water
only. The brief holds the book table, the design and eighteen PC checks: read it, not the books.

**Dustin's answers (2026-11-27, "recc" to round 1 at 11:09 PM ET and round 2 at 11:14 PM ET; don't re-ask):**
1. Our own build in the DM Helper day engine with the system's four effects; no module.
2. Counts only away from a place that sells food (road, wilds, underground, sea, siege); the DM switches it.
3. Food is what the sheet holds; one day's food comes off each sheet per game day by itself; a player may skip or share.
4. Water is free unless the DM marks it scarce; then from waterskins on the sheet.
5. Code calls the Endurance test for the player, applies effect and damage, tells the DM.
6. Players get a strip ("Food 3 days · Water fine", amber at one day, red when without), a private dawn line.
7. Hirelings eat from their employer's food; mounts counted, grazing covers them where there is grass.
8. HALF a gallon of water a day, a table rule (he rejected a gallon: "a gallon sounds insane. most people dont
   drink a gallon"); a waterskin = 2 days; double in heat; a ship's crew keeps the book's gallon.
9. First test Challenging (+0), then -10 each test, capped at Very Hard (-30).
10. Penalties by the Foundry system's reading: 1st fail the small penalty; from the 2nd -10 to everything (does
    not deepen) and 1d10 minus TB damage on each later fail.
11. Ends (table rule): tests stop when they eat and drink; penalties lift after one full fed day.
12. Foraging by Core p. 127 feeds people for the day; Fisherman and Hunter's Eye when the DM says there is water
    or game; Stone Soup by code.
13. `travel` warns the DM who is short; spoiled food is the DM's call.
Told, not asked (no objection): an away player's PC is never counted; a long `pass` stops at the first dawn a
PC's test is due; a day is dawn to dawn; thirst and hunger keep separate -10 counts.

**The WFRP4e system** (src/system/config-wfrp4e.js) ships `thirst1`, `thirst2`, `starvation1`, `starvation2` in
`systemEffects`; the "2" ones are -10 to every characteristic plus a manual 1d10 minus TB script. Nothing counts
days or calls the test. Never tried in Malus: PC check 1.

**Module verdicts (never vet twice):** Mortal Needs 3.0.3: v14, GM-dragged meters, untested WFRP4e adapter: SKIP.
Survival 1.0.1 (LoboWerewolf): needs its own calendar, not Calendaria: SKIP. Simple Nutrition 5e, FIT, Food and
Water Tracker, Burger Time: dnd5e only. Ration Expiration Date, Cooking Pot, Expedition Tracker, Sundry: no
food tracking. foundryvtt.com is blocked from the container; the web-fetch agent reads it.

**Memory tip:** a memory file changed with a shell command is not saved to shared memory; use Write or Edit.

Related: [[dm-helper-clocks-and-wages]], [[lights-burn-design]], [[module-vetting]], [[build-queue]]

**BUILT 2026-12-04 (thread "build something", Opus), PC step PASSED (7580e95 + 66da179):** Malus Narrator
food-engine.js and food.js, DM Helper `food` action (guide part `guide/helper/food.md`), pass stops at a due test,
tick folds a jump's tests, travel names who is short. Real item names (probe): Core "Rations, 1 day", Sea of
Claws "Day’s Ration of ..." (curly apostrophe), in `dm-kit/foundry/food-items.json`. PC test:
`dm-kit/build-test/food/test-food.mjs`. Still owed: the strip and /food on a player's own login, at the table
(Sandbox test card line "Go hungry"). A sandbox test that renames a managed macro can race the 15-minute sync deploy.
