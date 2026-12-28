When: a ship at sea burns, is holed or is bailed out, or one ship lies alongside another to board her.
# Fire, water and boarding at sea (Sea of Claws)
Warn first: a ship can burn or sink with all hands. Each player says what their PC does; the crew's work is yours.
- **Holed or burning:** code counts it, a Round at a time: a Wound for each Ablaze, then whether the fire dies, grows or
  spreads; the hole's Rating in water. At half her Toughness she loses a Move and an SL, and guns fired let 1 more in. At all of it she
  sinks, after one warning that each player aboard hears: stop there and ask each what they do.
- **Who counts the Rounds:** a chase does at each step (single Rounds while a ship burns or is going down). A fight on a map
  does for the ship whose deck it is and the one alongside. Else you: `sail {op: "round", boat: ["<ship>", "<ship>"], rounds: N}`,
  one at a time while a ship burns or was told she goes down.
- **Bailing:** `{op: "bail", boat, hands: N}`: ten Rounds, a Strength Test a hand by code. Whoever bails does nothing else. A PC:
  Bail on their panel where they stand on a map, else `> Test for <PC>: Strength, Challenging, bailing <ship>`. Ten Rounds each.
- **A hole stopped:** `> Test for <PC>: Trade (Boatbuilding), Difficult, patching <ship>`, twenty minutes; Trade (Carpenter) 10 harder.
- **Fire:** the book has no rule for putting it out: the players' idea, your Test, then `{op: "hull", boat, fire: -2}` for 2 Ablaze
  fewer, `fire: 0` for out. `fire: 3` sets one, `hole: 2` holes her, where your story does.
- **To board:** first alongside: a chase at distance 0, or a ship that lets them. `{op: "board", by: "<ship>", into: "<ship>"}` tells both
  crews' numbers.
- **Her deck:** the answer to `board` names it: `open {place, map: "ship-galleon", boat: "<ship>"}`. A great ship has `ship-galleon`, a
  galley or wolfship `ship-galley`, a longship `ship-longship`, a smaller sailing ship `ship-tartane`, a steamer `river-barge`: the nearest
  we have, so say it as hers. The marker there is the ship. Cast only the foes the party meets; put the two sides with water or a rail
  between them.
- **Below decks:** the galleon's and the tartane's decks are drawn side by side, and no token walks from one to the other. When the party
  goes down, open the same map as a second place: `{place: "<her gun deck>", map: "ship-galleon", at: "down on the gun deck"}`.
- **The two crews around them:** a ruling, one opposed Leadership Test of the captains a Round. The side that loses is short a few hands,
  `{op: "crew", boat, lost: N}`. Say how it goes by what the party sees. A crew that has had enough strikes its flag.
- **After:** `{op: "board", end: "<why>"}`. Prisoners, cargo, and a prize to sail are the players' word.
