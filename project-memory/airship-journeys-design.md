---
name: airship-journeys-design
description: Airship journeys with wind and coal (design started 2026-12-27 ET): book facts, the 14 questions, state
metadata:
  type: project
---

Thread "Add airship journeys with wind and coal" (Dustin 2026-12-27 7:56 PM ET, in the river boats thread: "are there rules
for airship travel?", "add wind and coal. does sailing journeys use those things too?"; the second half was answered there:
wind yes, coal no). Design on Fable, high. Builds on [[mounts-b3-build]] (sky.js, sky-engine.js), [[vehicles-b3-build]]
(river journeys: the pattern), [[sailing-build]]. Facts for the craft: [[mounts-facts]].

**State: design DONE.** Dustin 2026-12-27 8:34 PM ET: "recc" to all 14 round 1 questions (don't re-ask). Brief
`project-files/briefs/airship-journeys.md` READY on main (c21d800), spec issue #148 (ready-for-agent), two builds QUEUED at
the END ([[build-queue]] item 32), nothing built. Build 1 waits for the airship deck plan to be on main. The brief's
"Readings told to Dustin, not asked" were told to him in the closing reply.
His 14 answers in short: 1 all six craft, wind for the four with "Wind"; 2 medium's numbers for all airships, War Balloon
its own; 3 Move = mph, fins 2 or steam 6, player picks each watch; 4 wind four times a day by code; 5 coal by weight (10
Enc/6 h, height, forced), out of coal = fins only; 6 DM says coal aboard and its price (story); 7 cruise 100 ft, to 2,000;
8 gale: land, ride or run, the player's choice; 9 sheet keeps Criticals by part; 10 air fights = Build 2; 11 only Sail
(Skycraft), drop the -3 SL rule; 12 TABLE RULE night watches need a second pilot or Endurance/Fatigued; 13 Stage rules
stay, ground trouble is a sight below, NPC crews same rules; 14 two builds at the END after the deck plan is on main.

**Book facts (rules only; Empire in Ruins ch. 1 is adventure text, its STORY IS KEPT FROM DUSTIN):**
- Empire in Ruins pp. 37 to 39 (library text lines ~2060 to 2290): a Medium Dwarf Dirigible, Enc 180, Carries 120, Move
  "2 or 6" (vanes and fins, or steam turbine), T 40, W 20, 30 yards: the Dwarfs book's Airship (Medium), which names it.
- Wind table = the Death on the Reik Companion's (p. 28), word for word in its per cents; "check at dawn, midday, dusk and
  midnight by rolling a d10" is DotR's rule cut short (a 1 = one step). Side wind's gain only by tacking (a Sail test).
  Very Strong: land (Sail test) and take down the fragile parts, or a Difficult (-10) Sail test: failed = a Critical on the
  location chart and 2d10 feet lost; or turn tail to it and be carried off until it drops.
- Cruises at 100 ft; to 2,000 ft by heating the gas. Coal: 10 Enc per 6 hours of engine; over 500 ft, 2 Enc an hour for
  each further 500 ft; 1 Enc a turn in an evasive manoeuvre or steaming into a Very Strong wind. The book's craft sets out
  with 90 Enc. Over Carries: -1 SL on Sail tests per 10%.
- Pilot: Sail, -3 SL without Lore (Engineer) (older than the Dwarfs book's Sail (Skycraft) rule, which is live).
- Damage: location by front/side/rear (Hull, Deck, Engine, Balloon); a double = Critical, every hit past 0 Wounds too.
  Hull: cargo spills 1 Enc a turn per Critical; Deck: Challenging Athletics or a S5 hit; Engine: speed -25%, -1 SL on
  Sail; Balloon: ceiling -500 ft each, four = she sinks. Fire Intensity table, canisters and cloths. Crash: Challenging
  Dexterity or fall 20 yards. Repair: 15 minutes, Hard (-20) Trade (Engineer) (Dwarfs book, live: Difficult (-10)).
- Dwarfs book: airships and War Balloon "Steam Engine, Wind"; War Balloon Move 4, coal for a week; airships Move 6; a
  dirigible's crew is six (two pilots, two engineers, two hands). Gyrocopters "Steam Engine" only.
- NO book prices coal (Core, Dwarfs, Sea of Claws, DotR, EiS, Up in Arms, Winds of Magic searched). Move = miles an hour
  fits the book's own "just under 80 miles in two or three days" on fins.

**Kept out of other builds' files:** the river boats thread is making the airship deck plan map; until that is on main,
stay out of ship-token.js, vehicle.js, boat.js, mount.js, scene-maker.js, map-catalogue.json.
