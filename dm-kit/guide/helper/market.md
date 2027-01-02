When: something makes things dear (a failed harvest, foul weather, a fair, a siege, a pedlar), or a PC pays an inn, a week in town or a toll gate.
# Prices that move (`market`), and three bills (`shop`)
**A price mark** makes things dear in one town and 20 miles around it. Code charges it: `find`, `offer` and an inn's bill ask the
marked price, the card tells the buyer why, and the answer gives you both prices. Never work it out or add to it yourself.

    > Do: DM Helper market {"op": "mark", "kind": "fair", "days": 3}

| `kind` | What is dear | Until |
|---|---|---|
| `crop` | food, drink, rations, inn meals: double | the next adventure ends |
| `weather` | the same: 20% more | the next adventure ends |
| `fair` | everything in the shops: double | `days`, 3 if you don't say |
| `dear` | your own shortage: `what` ("food" or "goods"), `by` (10 to 100), `why`, all three | `days`, or you clear it |

- The Events table sets `crop` and `weather` by itself (`downtime {op: "event", roll}`); `place` when it is not where the party is.
- `adventure finish` ends both; after an adventure of your own, `> Do: DM Helper market {"op": "over"}`.
- `why` is what the players read: what they could see or hear for themselves, never a secret cause.
- A `dear` one is your ruling: log it (`[note ruling]`), and only for what the story shows. Nothing goes above double, and the
  highest price mark alone counts. Rooms, stabling, fares, wages and what a PC sells never move. A holy day changes no price.
- A pedlar asks 10% more: `offer {..., trader: "pedlar"}`. Look-ups, as tool calls: `{action: "market", op: "list"}`, `{op: "clear", place, kind?}`.
- Altdorf has its own market rules; `stock` says them (a second try the same day at double the price: `double: true`).
- What a town lives on, its gate and its market rule: its money card, `{action: "market", op: "town", name?}` (`guide/records/town-card.md`).

**Three bills code adds up** (`{action: "shop", op: "bill", to, ...}`, one pay card each; the player presses Pay):
- **An inn:** `inn: {room: "common" | "private", nights, meals, ales, stables?, quality?}`. `meals` and `ales` in all, or "2 a day";
  `stables`: how many animals; `quality`: "poor" (half) or "fine" (double).
- **A week in town:** `keep: 7` (the days to count): half their Status a day, less what they paid in those days for rooms, food and
  drink by our cards. Nothing left: it says so and posts no card; say so, and ask for nothing. `pass` names it after a week (`Keep:`).
- **Tolls,** one card for the whole road, sent to whoever pays: `tolls: {miles, people, animals?, towns?, rate?}`. A gate every 30 miles and at
  each town they enter (`towns`: how many, or their names, for a town may have its own price). `rate`: 1 to 4 pennies a
  leg, 2 if you don't say. On a river the boat pays instead (`guide/vehicles/river-boats.md`).
