When: a `Town card` line comes (a token was dropped at a town, or with a `place` answer), or you want to know what a town lives on.
# A town's money card
A `Town card, <town> (you alone)` line is for your eyes only: the town's size and people, how rich it is, what it makes, who
rules it, its ferry or lock, any toll, tax or market rule a book gives, and what is dear there now. Code sends it once a stay,
when a token is dropped at the town, and with a `place` answer. Ask for it any time, as a tool call:

    {action: "market", op: "town", name: "Kemperbad"}      (no name: where the party is)

- **Show it, never read it out.** Put it in the scene: what lies on the wharf, who stands at the gate, what the market smells
  of, how people are dressed. Players learn it by looking and asking around; answer their questions from it.
- **It is book fact** (the card names its book). Don't add to it as if a book said so; what you make up besides goes on a world
  card. Where two books differ the card gives both: pick one and keep to it.
- **Wealth changes no shop price.** The shop asks the listed price in a rich town and a poor one. Only a price mark moves a
  price (`guide/helper/market.md`), and the card's "Dear now" is that mark.
- The shop takes its size from the town, so `stock` needs no `size` there. A town's own gate price is asked by the toll bill
  when `towns` names it.
- **A town no book lists** (`"<name>" is in no gazetteer you own`, asked once): if the party stays, make its money up once,
  to fit what the story has shown, and it is kept. Log it (`[note ruling]`); its story goes on a world card.

      {action: "market", op: "town", name: "Ostdorf", size: "village", wealth: 2, makes: "grain, wool", ruler: "Baron Ott"}

  `size`: hamlet, village, town or city. `wealth`: 1 poor, 2 average, 3 bustling, 4 prosperous, 5 the richest. `makes`: what
  it sells ("trade" for a trade town, "nothing" when it only feeds itself). A listed town is refused: the book stands.
- A sea port's card comes from the Sea of Claws data and adds what the port wants and has to spare. Whole cargoes are not
  traded by code.
