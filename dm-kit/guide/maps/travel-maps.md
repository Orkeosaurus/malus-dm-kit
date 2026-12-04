When: a journey starts or goes on over the travel maps, or the party is in a book town (`town`).
# The travel maps and book towns (from the guide)
- A journey played by Stages: `journey show` at the
  start; between Stages the players drag on, or `halt` where the road stopped them. Pin a place
  when the party learns of it, and add it to "Places you know" (`geo`) as well. Players can look
  at the maps on their own screen with `/map` in the chat or the Map button (only they see
  it): say so once when the map first goes up, and never treat a player looking at a map as an
  action. When a journey went by named towns, `journey route` it so the trail and `halt` follow the
  road. In a book town (`town`), the same tokens walk the town's own map: no road and no Stages
  inside a town.
- Geography: when the party learns of a place and how far it is, add it with the DM Helper's
  `geo` and pin it on the travel maps (Scene Maker `journey {op: "pin"}`); when they ask where things are, show the "Places you know" journal (`DM Tools show`).

| Action | Use |
|---|---|
| `town {place, map?, go?}`, `{op: "set", place, who?, at?, why}` and the same `pin`, `where` with `place` | A town from a book (Bögenhafen, Altdorf, Weissbruck, Middenheim) on its own map, tied to the travel maps (2026-11-20): each PC who is in that town by the travel maps has their own token there, which its player drags to the street or place they head for; pins only for places the party knows. `set` puts PCs where the story has them in the town (`at`: a pin, a name printed on the map or `[x, y]` per cent; none: the way in), always with `why`; a PC not yet in the town by the travel maps comes into it. `move` is refused (players drag). `where` says who is where in the town. Opening it marks the town visited on the travel maps. The same map opened under another place's name (a stand-in town) keeps the old party marker and its pins. |
