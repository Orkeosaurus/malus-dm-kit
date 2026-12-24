When: a big ship sails for days, her crew's Morale or stores matter, she lies in port, or a voyage is to be skipped.
# Days at sea on a big ship (Sea of Claws)
- **Under way:** `sail {op: "day", days: 6}`: one Crew Test for the way made, weather, stores and miles day by day, then the
  bearings. It stops at the first thing the table must meet: an event, land, sails to get down before a gale, a full
  week, stores running out. Then `pass` what it says and go on. `night: false` when she lies to in the dark. Use `{op: "shift"}`
  for hours that matter: stores, events and the week go by the clock there too.
- **Shipboard Events** come by code's secret count, with the row for you alone. Play it as a scene; never read it out, never
  name the table. A fight in one still needs fair warning. What it does to Morale and the Mood you put in (below).
- **Stores:** `{op: "stores", barrels: 20, tack: 600, preserves: 300, broth: 100}` when she loads: 32 gallons a barrel, a ration a
  head a day. `fresh: true` when they eat fresh food, `spoiled: 25` in a hundred, `set: true` for what is there, not added.
  While she feeds the party: `food {op: "off", why: "the ship's stores"}`; on again ashore or when they run dry.
- **Manann's Mood is yours alone.** `{op: "mood", did: ["hat overboard"]}` (each thing counts once; a refusal lists the book's words)
  or `change: "-2d10", why`. Code adds the day they sail, the moon, a priest aboard, bananas. Show it by omens.
- **Morale:** a captain's players may know it in words. After each week (8 days at sea) `{op: "morale", was: ["regular pay",
  "able captain"]}` with what was true ("disease" only when it is all over the ship); code adds officers, food, short hands,
  days from port, leave. Officers are those signed on as such and the Captain; `officers: N` when more of the party stand by
  the captain before the crew. In between `change: "-1d10", why`. At 10 or less the book has no row: desertion or mutiny is your scene, with warning.
- **A week's Endeavour**, one each, asked by name: `{op: "week", who, do: "train", skill: "Sail"}`, `"repair"` (`parts: N`, `critical: true`,
  `port: "small" | "big"`, `who: "crew"` without a craftsman, once a week at sea), `"map"` (`ports: [a, b]`), `"trade"` (`put: <GC>`, paid first by their own Pay).
  The others the book allows go by hand. No Money to Burn at sea.
- **In port:** `{op: "in"}` rolls the port's own event for you alone, some hours on. Shore leave is the captain's word:
  `{op: "leave", given: true}`; some may not come back.
- **A voyage nobody wants to play:** `{op: "quick", boat, to, miles}` before she sails: one Hard Going test, the toll on crew, hull and
  cargo by code. Say so first: it can cost the ship dear. Then `pass` the days.
