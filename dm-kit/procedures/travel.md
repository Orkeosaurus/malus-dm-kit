# Travel: journeys
Read this for any journey of more than a few hours. Two ways; pick by what the journey is.
Underground Stages go by `delve.md`; at sea by the DM Helper's `sail`: a small boat `guide/sailing/small-boats.md`, a big
ship `crew-tests.md` beside it.

## A short or safe trip
Within a day, a patrolled road, nothing at stake: as before. The DM Helper's `travel {days}`
makes the Core's daily check (p. 262); give the road a line or two, then `pass` the time. Over 6
hours of travel a day means Endurance tests or Fatigued (Core p. 262).

## A journey that matters (Dustin, 2026-11-18)
Wild country, being hunted, several days, or the players want it played: the Enemy in Shadows
Travel rules, as written (journal "Travel" in the Enemy in Shadows module; text at the top of
`books/foundry_wfrp4e-eis.txt`). The book calls them optional; Dustin chose them for these trips.
1. **Stages.** Neighbouring settlements: 1 Stage. Between important cities: 2 to 4. Longer:
   break it into legs with stops. +1 to 2 if the slowest Move is 3 or less; halved (minimum 1)
   if everyone rides at Move 6 or more. One Challenging Navigation or Lore (region) test may cut
   one Stage (Average with a proper map). Say the number. `travel {stages: N, days: D}` does the
   arithmetic (it reads who rides from the sheets) and lists what falls due on the way (promises,
   paydays). A long or hard ride: `travel {pace, hours}` (`guide/mounts/riding.md`).
   By cart, wagon or coach: `by: "<vehicle>"`, or `by: "coach"` for a public one, here and on every
   Stage (`guide/vehicles/driving.md`). By river: `by: "<their boat>"` or `by: "barge"`, with `river: "down"` or
   `"up"` (`guide/vehicles/river-boats.md`); `travel {miles, by, river}` tells the hours. By air: `by: "<craft>"`
   (`guide/mounts/air-journeys.md`); `travel {miles, by}` tells the hours and the coal.
2. **Each Stage, in this order:**
   - **Weather.** `travel {stage: k, of: N}` (with `by`, and `road: "bad"` where it is: the
     driver's Drive Test comes with the answer) draws it from the module's Weather table (or give
     the die to a player first: `> Roll for <PC>: 1d100, the weather`, then `roll: <result>`).
     Say its one rule in a `> ` line (rain: -10 to ranged and 75 ft sight; downpour: -10 to all
     physical tests, -20 ranged; snow and blizzard: Endurance or Fatigued). Set DM Tools `fx`.
   - **One Travel Endeavour each.** Ask each player by name what their PC does this Stage:
     Forage, Gather Information, Keep Watch, Make Camp, Map the Route, Practice a Skill,
     Recuperate or Woodcraft (the book gives each one's test). A failed Endeavour test gives
     Fatigued. "The usual" is fine once it is written on their line of the "Party notes" journal.
     The helper's Stage answer lists each PC's targets for these tests.
   - **At most one Encounter.** Positive after an impressive success (+4 SL) or as a reward for
     good planning; Harmful after a fumble or when most of the party failed; otherwise
     Coincidental or none. `travel {stage: k, encounter: "positive" | "coincidental" |
     "harmful"}` draws one. Where an offstage clock has left a trace on this road, use the trace
     instead. A fight still needs a reason in the story (the book says so too).
   - **Narrate** the Stage in two or three beats, then `pass` its days.
3. **Arrival** (last Stage): describe the place and how the locals take them; Fatigued
   travellers of Silver and Gold Status are scruffy (-10 / -20 Fellowship until they clean up);
   diseases caught on the road break out now; an Average Lore (region) test finds supplies, a
   Challenging Gossip test the local news. Mark the place visited on the travel maps: Scene Maker
   `journey {op: "arrive", place: "<name>"}` (`open` and `town` do it by themselves). When the
   road went by named towns, `journey {op: "route", via: ["<town>", ...]}` so the trail follows it.
- Mishaps (Enemy in Shadows): a mount pushed past its day that fails its Endurance Test draws
  `table {name: "Riding Mishaps"}`; a driver's Drive Test at -6 SL or worse, or a Fumble, draws "Vehicle Mishaps".
- Food: 1 Encumbrance a day each, 2/- (Enemy in Shadows); forage to save it. Away from food the helper
  counts it off the sheets and calls the book's thirst and hunger tests: `food {op: "on"}`
  (`guide/helper/food.md`); `travel` names who carries too little.
- Exposure (Catching a Cold option): at the end of each Stage in rain or snow without a good coat
  and shelter, test for Exposure (Core p. 181).
