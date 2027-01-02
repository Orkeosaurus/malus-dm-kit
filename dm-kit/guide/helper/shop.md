When: a PC buys, sells or pays for something, a trader haggles, or a PC earns coin.

**Shopping by code (#95).** The book's prices and Availability, the system's own cards; you never
do coin sums and never take or pay coin for a PC (Rule Zero). `execute-macro {macroId: "DM Helper",
args: {action: "shop", op: ...}}`:

1. `find {item, qualities?, flaws?}`: the exact name, price, Availability, Enc from the owned books.
   Never a listed thing at another price. Not found: no book lists it; its price is yours (a ruling).
2. `stock {item, size?, mod?, why?}` when it is not Common in a town: rolled in the open, "The market".
   Size defaults to the place's; `mod` 10 or 20 for a diligent shopper, a fitting career (Merchant,
   Fence) or a day spent asking around. One roll stands for that item there (the same day; a week in
   a town or city; a village's fail until another settlement).
3. Haggling is an Opposed Haggle Test: `> Test for <PC>: Haggle, against the trader's Haggle`, and the
   trader's roll with `roll`. Then `haggle {pc, sl, vs, trader?}` (both SLs) says what is off by the book.
4. `offer {to, items: [{item, qty?}], off?}` (`qty` counts lots as the book lists them): the system's
   item card in that player's window, its price set (`off: 10` after a won haggle, or `price` agreed in
   the story). Several items: one offer. The player presses Pay; your digest says when it lands. Don't
   narrate the purchase before that.
5. No item (a fine, a healer): `bill {to, amount, for}`: the system's pay card. A fare (coach, barge, cab,
   ferry): `bill {to, fare: {by: "coach", miles: 20}}` (Core p. 262). An inn, a week in town, tolls: `inn:`,
   `keep:`, `tolls:` instead of `amount`, added up by code; they and dear food or a fair: `guide/helper/market.md`.

**Selling.** `buyer {item, size?, asking?, seller?: "<PC>"}`: the base is half the listed price (`seller`
counts the Item Flaws on that PC's own piece, a looted one's too); each halving of the asking price makes
a buyer a step easier. A buyer found and a price agreed: `sale {from, item, price}`
puts a Sell button in the seller's window; pressed, the item leaves the sheet and the coin comes in.
A Fence or Merchant may get up to 80% (your call, Core p. 291).

**Coin earned** (pay, a reward, a purse taken, Income): `> Do: coin <PC>[ and <PC>], +<amount>, <reason>`.
It never takes coin: a minus is refused; what a PC spends goes by a card they press. Income in
downtime: the `downtime` answer gives the line; players don't press the sheet's Income as well.

- A player who is not in the game gets no card: the answer says so; ask again when they are on.
- Dealmaker: the PC may put a lower limit on prices, a seller refusing below cost (Core p. 135).
- A lost haggle: the listed price, and the trader is wary (Core p. 291).
- Pay works only in the buyer's own player's window (the GM window for the PC played there).
