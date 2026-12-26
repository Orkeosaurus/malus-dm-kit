When: one boat runs from another, a chase at sea or on a river is on, or a boat rams another.
# Boats in a chase, and ramming (Sea of Claws)
- **Start:** `sail {op: "chase", quarry: "<boat>", pursuer: {name: "Black Cog", move: 6, skill: 45}, yards: 600, water: "open"}`.
  A side is a boat's name (its voyage says who steers) or `{boat | name, tiller, how, move, skill}`; `move` and `skill` for
  one with no sheet. `water` sets how far is away: `fog` 100 yards, `inlets` 300, `mist` 500, `chop` 700, `open` 1,000, or
  your number in tens of yards. `reach`: the distance, in tens of yards, at which either side can touch the other (10 for
  bows; more for ship's guns). At sea code counts wind, weather and a strait for both, and a sailing boat's tiller needs Sail.
- Say the distance, what escape takes and why, before the first roll. The table sees it as a clock; code keeps it.
- **Each step:** `sail {op: "chase"}`: both tillers' Boat Handling tests, a PC's owed on their gold button. Out of reach a
  step is ten Rounds (one while a boat burns or is going down); in reach, one Round, and each side has its Actions too: shots by `> Attack:` and `> Test` lines
  between steps. Between steps the players may change what they do (throw cargo over, reef, turn for the shallows): give it
  a `difficulty` on a new chase or your ruling.
- **Alongside** (distance 0): the side that wanted it says what it does: ram (below), or `{op: "board"}` (`alongside.md`; two
  small boats' people simply fight).
- **On a battle map** no chase is run: at sea code gives each boat her yards by the wind.
- **Away:** the quarry is gone. `{op: "chase", end: "<why>"}` stops one that ends another way.
- **Ram, or two boats that meet:** `sail {op: "ram", by: "<boat>", into: "<boat>", where: "amidships" | "stern" | "bow",
  headOn: true, away: true, steer: {by: "worse", into: "softer"}}`. `steer` only by the word of whoever has that tiller:
  their Manoeuvre test makes the blow worse or softer. Code takes the Wounds off both hulls. Before it, say it can sink
  them.
- A chase on foot or on the road: `procedures/pursuit.md`.
