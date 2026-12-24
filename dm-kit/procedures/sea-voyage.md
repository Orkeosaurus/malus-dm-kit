# Sea voyage
**A small boat** (a skiff, a row boat, the party's own barge at sea) goes by code: DM Helper `sail`,
`guide/sailing/small-boats.md` (2026-12-23, #132). Weather, wind, miles, the navigator, tiredness, rocks and
chases are its work; Shipboard Events and Manann's Mood below stay yours if a voyage in one matters that much.
**A big ship**, most of whose crew are not the party, goes by code too (2026-12-23, #132): `sail {op: "crew"}` signs
them on, `guide/sailing/crew-tests.md`; her days, stores, Morale, Mood and ports are `voyage-days.md`, her guns
`sea-fight.md`. Code counts, rolls and keeps the numbers.
**The rest of this file is the same voyage by hand**, for a day `sail` fails or a table that wants it so; never do by
hand what `sail` did. Sea of Claws, as written (journals
"Seafaring", "Sailing Larger Vessels", "Extended Voyages"; `books/foundry_wfrp4e-soc.txt`;
`digests/wfrp4e-sea-of-claws-digest.md`). Tables are drawn with the DM Helper's `table`
(names in `digests/tables-index.md`). Rivers: the Death on the Reik Companion's rules.

**Where the numbers live, by hand:** one line in the campaign log's "Current Situation", rewritten each
day at sea: the ship, Manann's Mood, Morale, days to the next event, miles left. The days to the next
event are your secret.

## A voyage nobody wants to play out ("Very Quick Long Voyages")
Length: distance (the book's Voyage Distances table) over 18 miles a day for each point of the
ship's Move, half that if she cannot sail through the night. Work out Manann's Mood (below), one
Hard Going Crew Test, then `table {name: "Quick Voyage", mod: <Mood's tens digit + the Test's SL
- 1 a week at sea>}`. Say what it cost in crew, cargo and damage, then `pass` the days.

## A voyage that matters
1. **Before sailing.** Distance, the ship's Move, crew, provisions. **Manann's Mood** starts from
   the book's list ("Effect on Manann's Mood": a priest aboard, sacrifices, the ship's cat, sailing
   on a Festag or the 13th, bananas in the cargo...); each item counts once, sacrifices do not
   add up, and it is kept as a running total for the ship. A large hired crew has **Morale**,
   75 to start, reckoned again each week by the book's table; a ship crewed mostly by PCs has none.
2. **Each day at sea.**
   - Weather: `table {name: "Sea of Claws Weather", all: true}` and `table {name: "Wind
     Direction"}`; say each one's rule in a `> ` line. On warmer seas draw "- Temperature" and
     "- Visibility" one by one with `mod: -2`.
   - One Navigation Test (the navigator's player), read on the book's Bearings table: +4 SL knows
     where they are; 0 to +3 on course; -1 to -2 off a little (a second time: Course Change);
     -3 to -4 `table {name: "Course Change"}`; -5 or worse the same with `mod: 2`. Off course:
     1d10, 1-5 starboard, 6-10 port.
   - Progress: a Boat Handling Test (a Crew Test on a large ship), each SL a tenth more or less
     of the day's miles. Bad weather makes the Crew Tests harder, not the days longer.
   - What the crew did today that moves Manann's Mood.
3. **Every 1d10 days at sea** (roll it in secret; days in port do not count, the count carries
   on): `table {name: "Shipboard Events", mod: <Manann's Mood>}`. Play it; a fight still needs
   fair warning.
4. **Every 8 days at sea:** one Endeavour each, asked of each player by name: the book's Opportune
   Trade, Mapmaking, Train Crew, Ship Maintenance, and the Core ones it allows where there are
   facilities and a teacher. No Money to Burn at sea.
5. **Docking.** Within 2d10 hours, `table {name: "Port Stay Events", mod: 1}` if the Mood is above
   0, `mod: -1` if below. A cargo to buy: `table {name: "Available Cargo - <season>"}`.
6. **Damage, fire, a failing engine:** a hit on a boat draws "Hit Location - Rowing Boat",
   "- Sailing Boat" or "- Boat with Oars and Sails", a critical its "Critical Hits - ..." table;
   a fire aboard "Fire Intensity" at each turn's end; a steam engine "Steam Malfunction". The
   book's Damaging Boats page has the rest.
- The Stromfels miracle "Manann's Mood Made Meaningless" draws the table of that name.
- Each day `pass` 1 day; the lights, clocks and wages move with it.
