# DM kit text for the dungeon maker (not applied yet)

To go into the DM kit's `CLAUDE.md`, section "Places on the fly (Scene Maker)", once the
coordinator says the kit's CLAUDE.md may change. Backup first: `CLAUDE.md.pre-make.bak`.

## 1. Three rows for the table, after the `dress` row

| `make {place, kind: "cave" \| "tunnel" \| "dungeon", by?, purpose?, folk?, rooms?, only?, size?, state?, land?, lit?, go?}` | Draws a place that has no map, from scratch, in a few seconds; allowed in play. `by` is who made it: natural, human, dwarf, skaven, goblin, orc, beastmen, vampire, tombkings, undead, cult. `purpose` is what it is for (hold, outpost, burrow, lair, cave, hideout, cellars, prison, mine, tomb, or none); each maker has a default. `folk`: few, band, many or a number. The tool adds the rooms such a place needs; `only: true` adds none. The answer lists every room with what it is for and what is in it. The same name gives the same place again. |
| `light {who: "<PC>", source: "candle" \| "lantern" \| "storm lantern" \| "torch" \| "davrich lamp" \| "none", aimed?}` | Sets the light that PC carries, at the book distance (Core p. 308). Only after the player has said who carries what. |
| `theme {land?}` | The land new places are made in (reikland, kislev, mountains, marsh, forest, south). Set it when the party crosses a border. With no land, it says the current one. |

## 2. Bullets, after "Order of choice"

- A place no book scene and no ready map fits (a cave, a burrow, a cellar, a crypt, a hold):
  `make` it. Choose `by` and `purpose` from the story; a skaven tunnel and a dwarf road look
  and work differently. Then read the answer's room lines and describe only what is listed there.
- Improvising is fine: name your own rooms, give each a `use`, and say where it sits with
  `off: "<another room>"` (`side: true` makes it a small side room). Add `only: true` so the
  tool adds nothing of its own. Furniture follows the use you gave.
- Underground places are dark at every hour. Before anyone walks in, ask each player what their
  character carries for light, then `light` it. Never pick a light for a PC.
- Rooms named in the answer work with `cast {at: "<room>"}`, `dress` and `where`.
- A place made from a book's location keeps to what the book says. `make` draws the space; it
  never adds a book's people, treasure or traps.

## 3. One line in "Think ahead", the "No dead air" bullet

Replace "a place with no fitting map is played in words, with a title card." with
"a place with no fitting map is made with `make` (seconds) when positions matter, else played
in words, with a title card."
If the bullet's wording differs, change only that clause and report the exact before and after.
