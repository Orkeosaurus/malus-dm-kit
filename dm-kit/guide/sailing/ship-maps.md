When: a ship is wanted on a map (a harbour, a beach), or her deck is: boarded, walked over, below decks, an airship's gondola.
# Ships and their decks on a map
- **A ship from above:** cast her by her kind, `{name: "Wolfship", at, facing: "east"}`: she lies there at her true length (2 yards a
  square) and turns the way she is dragged. Too long for the map, she is refused with the numbers: a bigger map, or tell her.
- **Kinds the books have:** Knarr, Longship, Cog, Carrack, Wargalley, Wolfship, Greatship, Bretonnian Galleon, Tilean Caravel, Arabyan
  Xebec, Indic Dhow, Cathayan Gem Ship; of the Dwarfs Steam Barge, Gunboat, Monitor, Ironclad, Dreadnought, Nautilus Submersible.
- **Kinds they have no sheet for** (Dustin's own pictures): Bretonnian Buccaneer, Bretonnian Corsair; Orc Hulk, Drillakilla,
  Bigchukka; of the Skaven Doombringer, Warp-raider, Deathburner; of the undead Bloody Reaver, Vampire Coast Galleon, Shadewraith.
  Cast by that name she has the sheet of the nearest hull in the books, and the answer says whose: her crew and what they
  shoot are yours, from the books' own (`guns`, `sea-fight.md`).
- **Bretonnian warships** are floating wooden castles and carry catapults, no cannon (Dustin's word over the book): Up in Arms' Catapult
  (small, medium, large), given to `guns` by its name, range, damage and crew.
- **A fight between ships** needs no map (`sea-fight.md`). To meet on deck, open the deck instead.
- **Her deck:** `open {place, map: "deck-<kind>", boat: "<ship>"}`, e.g. `deck-ironclad`, `deck-orc-hulk`, `deck-bretonnian-galleon`; the
  answer to `sail board` names it. A Longship has `ship-longship`, a Greatship `ship-galleon`, a Wargalley `ship-galley`, a Xebec
  `ship-tartane`. The marker there is the ship. Without a ship at sea leave `boat` out.
- **An airship:** `deck-airship` (45 yards) or `deck-airship-small` (30 yards), in the open sky: over the rail is a fall, so warn first.
- **Below decks:** the deck below is drawn under the open one, and no token walks from one to the other. When the party goes down, open
  the same map as a second place: `{place: "<ship> below", map: "deck-ironclad", at: "down below"}` (`ship-galleon`: `at: "down on the gun
  deck"`; `ship-tartane`: `at: "down in the hold"`).
- **Who is there:** cast only the foes the party meets. Two sides start with water or a rail between them.
