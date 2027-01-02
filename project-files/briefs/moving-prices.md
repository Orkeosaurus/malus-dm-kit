# Brief: prices that move, and a town's money card

Status: **Build 1 LIVE, PC test PASSED 2027-01-02** ("Build 1 as built" below); **Build 2 coded in the cloud 2027-01-02, its PC test waits on Dustin's yes** ("Build 2 as built" below). Dustin took every recommended answer of round 1 on 2027-01-01 10:12 PM ET ("recc to prices that move and town cards"); question 5 he had settled
at 10:09 PM ("work on the slip"). Don't re-ask.
Two builds, each with its own PC test. They go at the END of the queue, after #214's two. Build 2 starts when Build 1 is on main.
Design thread: "Research the Old World's economics" (on Opus 5.6, not Fable). Checked against main on 2027-01-01.
Spec issue: #215. The facts and pages: `project-files/research/economics.md`.

## Goal

One town's money differs from the next, by the books' own numbers. The shop knows that the harvest failed or that the fair is on, and the DM knows what a town lives on and what it
takes at its gate. Generic: any campaign, any place.

## Decisions (round 1)

1. **A rolled Event moves the shop by itself.** Crop failure (Core p. 193, 49-52): food doubles. Foul weather (41-44): food up 20%. In that place, until the next adventure ends.
2. **The DM says when a fair, a siege or a shortage is on**, with a reason. A fair doubles the price of goods (Enemy in Shadows). Anything else has no number in an owned book: the DM picks
   one, never above double, and logs it as a ruling.
3. **Dear food** is food, drink, rations and inn meals. Rooms, stabling, fares and wages stay as they are.
4. **Players see why:** one short reason on the pay card ("the harvest failed here").
5. **What a PC paid an inn counts towards the week's cost of living;** only what is left is asked for. The words are in since 2027-01-01 (8a90b8a); Build 1 adds the sum.
6. **Only the DM sees a town's card.** Players learn it by asking around.
7. **One pay card for the tolls of a whole journey.** Road tolls by the book; the gate tax, which no book prices, at the same rate at towns and cities, as a house rule.
8. **A town no book lists:** the DM makes up how rich it is and what it makes, once, and it is kept.

Said with the questions, and taken with them: a holy day changes no price (#191 stands), and a rich town charges no more in its shops, since the books use wealth only for whole cargoes.

**A correction to question 7, told to him the same evening.** I had read the toll as 1 to 4 pennies a stretch of road. It is 1 to 4 pennies for each *leg that walks through* (Enemy in Shadows,
"Road Wardens"; Middenheim's gate takes "a shilling a leg" and the module's own button asks 2/- a person). So a person is 2 to 8d a toll gate, a horse 4 to 16d, with a gate every 20 to 40 miles. His decision (one card, by the
book, the gate tax at the same rate) is unchanged.

## Build 1: prices that move

**Marks.** A new DM Helper action, `market`, kept on the space's DM Helper journal beside the shop's own store (so the sandbox has its own and a reset puts it back):

    market {op: "mark", kind: "crop" | "weather" | "fair" | "dear", place?, what?: "food" | "goods", by?: 10 to 100, why, days?}
    market {op: "list"}        market {op: "clear", place, kind?}        market {op: "over"}

- `crop`: food x2. `weather`: food +20%. `fair`: all goods x2, `days` (3 if not said, ours). `dear`: the DM's own, `what`, `by` and `why` all needed; above 100 is refused, and the answer
  tells the DM to log it (`[note ruling]`).
- **The place** is the one named, else the town the party is in (`MalusTravel.whereIs`), else the map's place record. A mark holds for that town and the land within 20 miles of it
  (Enemy in Shadows: a town rules 10 to 20 miles around; the use of it here is ours). No town and no name: it asks.
- **By itself:** `downtime {op: "event"}` sets `crop` or `weather` from the total (49-52, 41-44), not from the table's words, and its answer says so. The same roll twice sets one mark. Karak Events has no price event.
- **Until the next adventure ends:** `market over` takes off every `crop` and `weather` mark; `adventure finish` does it by itself; `procedures/between-adventures.md` gets it as the first step, before new Events
  are rolled. A `fair` ends by the calendar (the day engine), a `dear` by its `days` or `clear`.
- **Two marks on one thing:** the higher one counts, never both (ours), so nothing is ever above double.

**In the shop** (`shop.js`, `shop-engine.js`):

- `find`, `offer` and `bill` use the marked price. The order: list price, Qualities and Flaws, the mark, then `off`. An exact `price` agreed in the story is left alone, and the answer says the mark was not used.
- The card's flavour line gives the reason; the DM's answer gives both prices ("Rations 4/-, listed 2/-: the harvest failed here").
- **What is food** is data: `dm-kit/foundry/market.json`, by item name: the Core food, drink and rations (p. 302), Sea of Claws' provisions. Rooms and stables are not on it. Names are read off the real compendia in the PC step.
- Selling (`buyer`, `sale`) does not change.
- `offer {trader: "pedlar"}`: 10% over the list (Enemy in Shadows, "Road Riffraff"), not added to a mark: the higher counts.
- **Altdorf** (Enemy in Shadows, "Heart of the Empire"), as data on the town, not as code: a failed `stock` may be tried again the next day, Exotic goods are in stock on 10%, and `stock {item, double: true}` rolls one failed
  item again each day at double price, which the offer then carries.

**An inn's bill.** `bill {to, inn: {room: "common" | "private", nights, meals, ales, stables?, quality?: "poor" | "fine"}}`: Core p. 302's prices, half or double for quality, the mark on meals and drink only. The DM does no sums.

**The week's keep.** `bill {to, keep: 7}`: half the Status a day for those days, less what that PC paid for inn bills, food and drink in them (our own paid cards). Something left: a pay card for it. Nothing left: it says so and posts
none. `guide/records/time.md` then names this call. A PC's Standing stays the player's own change.

**Tolls.** `bill {to, tolls: {miles, people, animals?, rate?: 1 to 4, towns?}}`: one card for the journey. Legs are two a person and four an animal; a toll gate every 30 miles (the books say 20 to 40; ours); each town or city entered
counts as one gate more. `rate` 2 where the DM does not say (ours). The card lists the parts. A town's own price (Middenheim's shilling a leg) comes from its data. Water tolls stay as `guide/vehicles/river-boats.md` has them.

**The DM's guide:** `guide/helper/shop.md` gets the marks and the three bills; the guide's DM Helper row names `market`. One line at most in the guide itself.

## Build 2: a town's money card

- **The data:** `dm-kit/foundry/towns.json`, facts in our own words, each with its book and page: name and other spellings, size, people, wealth, what it makes, ruler, ferry or lock, and any toll, tax, guild or market rule.
  From the gazetteers of the Reikland, Bögenhafen's and Auerswald's lands (Death on the Reik Companion pp. 75-77), the Duchy of Middenheim (Power Behind the Throne Companion p. 51), and the town pages of Enemy in Shadows and
  Middenheim. Where two books differ, both are given. The gazetteers' own slips (`economics.md`, section 4) are noted, not mended.
- **Sea ports** are read at run time from the system's own trade data, which Sea of Claws fills (`game.wfrp4e.trade`), not copied. The PC step looks at what it holds first; if it is not there, ports wait and the card says none is listed.
- **No plot.** Only what a gazetteer or a town's public page says. Nothing from an adventure, and nothing about who somebody secretly is.
- **The card**, 400 characters at most, to the DM alone:
  `Town card, Kemperbad (you alone): a town of 9,600, prosperous. Makes arms, wine and the Empire's best brandy; a trade town. Ruled by its own council, a free town. Ferry. Dear now: food, double, the harvest failed. [Death on the Reik Companion p. 76]`
- **When:** by itself with the travel drop that ends at a town (once a stay), with the `place` answer, and on `market {op: "town", name}`. It sets the place's size, so `stock` needs none.
- **How the DM uses it** (a new guide part, `guide/records/town-card.md`): show it in the scene (what is on the wharf, who is at the gate), answer questions from it, never read it out. Wealth changes no shop price.
- **A town no book lists:** the DM is asked once, `market {op: "town", name, size, wealth: 1 to 5, makes, ruler?}`, kept on the place's record and marked as made up. Refused for a listed town. Its story still goes on a world card.
- **Tolls** then read the town's own rule by themselves.

## Build 1 as built (2027-01-02, thread "Build prices that move", on Opus 5.6, not Fable)

On main since 2027-01-02; the PC test is `dm-kit/build-test/moving-prices/test-market.mjs`. Its first two runs (2027-01-02) passed everything but the real DM turns: with the rule in front of it, the DM passed a paid week
without a word about the keep. So code names it now (the `Keep:` line, below), and the third run passed: 35 of 35, the shop's own test 49 of 49, the DM right about both weeks. Owed: Dustin's look at a sandbox night.

The rules are `market-engine.js`, the marks and the place `market.js`, the three bills `shop-engine.js` (`innBill`, `keepOf`, `tolls`), the cards `shop.js`. The DM's page is a new part, `guide/helper/market.md`,
for `shop.md` had no room. What the brief left open, settled here (all ours, all easy to change):

- A fair, and a shortage of "goods", are everything the shops sell, food too. Carts and wagons are goods; a skycraft is not touched. Fares and a plain `amount` never move.
- A mark ends on its day by the calendar itself; `pass` (or a hand on the calendar) only tells the DM. A second mark of the same kind in the same place takes the first one's place.
- "Poor" and "fine" bear on the room, meals and drink, not on stabling (the book's line is for food, drink and rooms).
- **The keep:** days count back from today and never twice; what was paid on the first day and on the last both count. A payment is counted once; nights paid ahead carry what is left of theirs into the next week. A plain `bill`
  whose words say it is for a bed, food or drink counts too, and its answer says so. Our own card not yet paid is named and not counted; paid later, it comes off the next count. Stabling does not count.
- **The `Keep:` line:** `pass` (or a hand on the calendar) says it by itself once a PC in the game has been 7 days or more in one town since the last count. All paid for: code counts it, and the DM only says so. Something left: the line gives the
  DM the bill to send, and comes again until it is sent. The town is where the travel maps have the PC; days while food is being counted (the road, the wild) are none of it. Code still posts nothing by itself.
- **Tolls:** `towns` may be names, so that Middenheim's own price is asked at Middenheim's gate and the road's rate elsewhere.
- **Altdorf:** `double` works on the day the roll failed, one thing a day; found so, the offer asks double as long as that roll stands (a week).
- A place the maps don't know (a tavern, a market square) is taken to stand in the town the party is in, so that town's prices hold there.
- `market clear {all: true}` is for a new campaign.

## Build 2 as built (2027-01-02, thread "Build town cards", on Fable)

Coded in the cloud on branch `claude/project-thread-ap4guw`, NOT on main until its PC test (`dm-kit/build-test/moving-prices/test-town-cards.mjs`) has passed on Dustin's yes. Cloud checks pass.

The data is `dm-kit/foundry/towns.json`: 86 places (the Reikland 56, Bögenhafen's lands 6, Auerswald's 7, the Duchy of Middenheim 17), each with its book and page; Altdorf's market rule and Middenheim's gate moved there from `market.json`.
The card's rules are in `market-engine.js` (`findTown`, `townCard`, `newTown`, `seaTown`), the Foundry half in `market.js` (`town`, `dropped`, `sizeAt`, `cardAt`). The DM's page is `guide/records/town-card.md`; the guide's Records row names it.
What the brief left open, settled here (all ours, all easy to change):

- **Wealth in words** follows the table the gazetteers themselves point to (Companion p. 71): 1 poor, 2 average, 3 bustling, 4 prosperous; 5 (Altdorf, Middenheim), which that table lacks, reads "the richest there is". The Size is the book's own column,
  with the count beside it, even where the two disagree (Castle Reikguard: "a town of 300").
- **What a card always has:** size, people, wealth, what it makes, ruler, ferry or lock, its book. While the 400 characters last, in this order: what is dear now, where a second book differs, the town's rules, its note.
- **Once a stay** is kept for each PC: a card comes when a PC's drop ends at a town where no other PC of the party already is by their own last drop. All gone and back again is a new stay. The DM's own `journey set` brings no card.
- **A named place no book lists** is asked about once, ever, unless its name is a river's, a wood's or a land's (the patterns of `party-map.json`). An answer is not forced: the line only says how.
- **A made-up town is kept on the DM Helper journal's market flag** (`malusMarket.towns`), not on the place's record: the sandbox has its own and its reset clears them. `again: true` with all of it replaces one made up wrongly.
- **The shop's size:** a size given in the call, then the town's (the map's place by name, else where the party is), then the place record's. The `place` action takes the town's size only for the town's own name, so an inn is no city.
- **Not taken from a book:** Hope Square's second trade in the gazetteer is left off its card (it reads as an adventure's secret), and Bögenhafen's card has only what its public pages say.
- **Sea ports** are read from `game.wfrp4e.trade.gazetteers.maritime` as the system's code reads it; the PC test prints what it really holds before a card is trusted.
- Known gap: when the party is split, `stock` with no place asks where most of the party is, not where the shopper is; `place: "<town>"` says it.

## Out of scope

Trading whole cargoes (Dustin did not pick it, 2027-01-01). Prices that answer to what the party does. Moneylending and exchange rates. Wages or fares that move. Less food in stock in a famine (the book says scarce, with no number). The other
Events' Income effects, which the DM still reads out. Poll tax and the exciseman by code: they stay story and the Events table. A price change for holy days. Anything a player can browse.

## What it touches

- **Shared, one build at a time:** `dm-helper.js` (the `market` action, `downtime event`, `place`, `adventure finish`), a row of `dm-kit/CLAUDE.md`; `do.json` and `do_lines.py` for `market mark` and `over` (`clear` stays a tool call).
- Build 1: `shop.js`, `shop-engine.js` (their `BUILD`), new `market.js` and `market-engine.js`, `narrator.js`, `dm-kit/foundry/market.json`, `tools/deploy-map.json`, `guide/helper/shop.md`, `guide/records/time.md`, `guide/parts.json`,
  `procedures/between-adventures.md`, `dm-kit/sandbox/check.json`, the "Cost of living" and "Shopping" rules in both `table-rules.md` files.
- Build 2: `market.js`, `market-engine.js`, `travel.js` (the drop's line), `dm-kit/foundry/towns.json`, the new guide part, `guide/parts.json`, `check.json`.
- Rule Zero: coin leaves a sheet only by its player's own Pay. Code never pays, and never says what a PC thinks of a price.

## How to check it worked

Cloud, Build 1: the mark on each listed food and on none of the rooms; the two Event ranges and the numbers either side of them; the higher of two marks; the order with Flaws and `off`; an exact price left alone; above 100
refused; a mark 20 miles away and 21; `over`, `finish` and a fair that runs out; the inn bill at all three qualities; the keep with nothing, part and all of it paid; tolls for people, horses and a town; Altdorf's three rules.
Cloud, Build 2: every row has a book and a page, a size, and no name twice; a town named by another spelling; a card under 400 characters for every row; a made-up town kept, and refused for a listed one.

PC, sandbox, Build 1:
1. `downtime event` with a set 50: the mark is there. Rations are offered at 4/-, the reason is on the card in a player's window, Pay takes 4/-.
2. A private room in the same bill costs what it did. `market over`: rations are 2/- again.
3. A fair for two days: a sword costs double; two days on by `pass`, it does not.
4. **One real DM turn for the cost of living** (owed since the words changed on 2027-01-01): a PC who paid a week's inn is asked for nothing more; one who slept rough in town is asked for the whole.
5. A journey on foot of 60 miles to a town for three: one toll card, with its parts.

PC, sandbox, Build 2: a drop on a listed town brings its card to the DM once and nothing to any player; one real DM turn shows the town without reading the card out; an unlisted town is asked about once.

**Watch list** (a real table): does the DM call a fair too often; do the toll cards feel like a chore (then fold them into the journey's other costs); does the reason on the card give away news the party has not heard.
