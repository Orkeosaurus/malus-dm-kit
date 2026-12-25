When: a coracle, row boat, skiff, barge or patrol boat on a river is bought, boarded, rowed, sailed, moored, cast or taken on a journey.
# River boats (Death on the Reik Companion; Core p. 262; #131). At sea: `guide/sailing/small-boats.md`
- **Theirs to do (Rule Zero):** Board, Take the oars, Take an oar, Take the tiller, Get off, Jump in the water, Load, Leave and
  Bring are buttons on each player's panel. Never row or steer for a PC; ask who does, and wait.
- **A coracle, row boat or fishing skiff** is a token with everyone aboard. It goes on water only; the player at the oars or
  tiller drags it. `open {place, map, current: "south"}` says which way the river runs: 30% further with it, 30% less against.
- **A barge or patrol boat** is a map of her own: `open {place, map: "river-barge", boat: "<her name>"}`. The marker at the
  tiller is the boat herself: blows, shots and rams at it land on her sheet. Whoever stands beside it may take the tiller, and
  everyone on the deck is aboard. Her marker never travels; you say where she is.
- **Boat Handling:** `> Test for <PC>: Boat Handling, Challenging, shooting the rapids`, naming anyone aboard: code puts it to
  whoever steers (Sail) or rows best (Row) and counts load, wind, water in her and broken parts. Skilled hands test only when
  something happens. It failed: what goes wrong is yours, or a hazard (`on-the-water.md`).
- **In a fight (table rule)** rowing or sailing her is the driver's Move. Nobody trained at it: one Test each Round she moves.
- **Journeys:** `travel {miles: 40, by: "<boat>", river: "down" | "up"}` tells her speed, hours and hands. Then `travel {stages}` and
  each Stage `travel {stage, of, by, river, hours: <under way>}`: one wind roll under sail, one Test, the miles made. Once the
  players said so: `driver: "<who steers>, <who else rows>"`, `aboard: "<names>"`, `way: "oars" | "sail"`.
- **A hired barge:** `by: "barge"` (Move 8, her own crew, no Tests). The fare: `shop bill {to, fare: {by: "barge cabin" |
  "barge deck", miles: N}}`; a ferry's is `{by: "ferry", yards: N}`.
- **On the way (prices by `shop bill`):** a lock is an easy pass for skilled hands; else an Average (+20) Boat Handling Test, a
  failure knocks her about (`travel {hazard: "shallows"}`). Tolls: some shillings to 1 GC for a small barge, 6 to 12 GC for the
  largest. A Huffer pilots a hard stretch: 6/- a small boat, 3 GC a large one.
- **Buying:** `shop offer` a Coracle, Row Boat, Fishing Skiff, Typical Barge, Large Barge, Patrol Boat. Paid, code makes her theirs.
- **NPCs:** `cast {who: [{name: "Row Boat", crew: "2 Boatman", at: "the river"}]}`, `> Move: Row Boat to the jetty`, `> Do: mount <NPC> on
  <boat>`, `> Do: dismount <NPC>` (over the side if there is only water).
