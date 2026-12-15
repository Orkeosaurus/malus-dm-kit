# Brief: shopping and coin (availability, the item's card, Pay, coin by a line)

Status: LIVE, PASSED 2026-12-15 (main 1a02029 to d33b017; PC step run 4 at d33b017, all checks 0 to 10; see "As
built"). Dustin answered "recc" to all eight round 1 questions
(2026-12-03, 11:57 PM ET) and "recc" to all three round 2 questions (11:58 PM ET), so every answer
under "Decisions" is his decision: do not re-ask. Spec issue: #95. Decides the money rows of ticket #73 (the
automation map #60: rank 21 in `research/foundry-automation/takeover-list.md`). The test rows of #73 are
`tests-by-code.md` (#90).
QUEUED (his round 2 answer 3): at the end of the build queue, after routine blows (#88): the last of the
eight automation builds, after tests by code Build 2.
Thread: "Design the open Foundry automation items" (design, Fable, 2026-12-03).
Build: one build, an Opus cloud thread, then the PC step (workflow rules 1, 5, 8 and 9).
**Needs `tests-by-code.md` Build 2** for haggling as an Opposed Test; the rest stands alone.
Money came last in Dustin's order of priorities (#60 answer 5), so this is the last of the six.

## Goal

Buying and selling run on the system's own market, with nobody reading prices off the GM screen or
doing coin sums. The DM asks for an item and gets its real price and rarity from the owned books.
Whether a place has it is one open roll. The buyer gets the item's own card and presses Pay: the
coin leaves their purse and the thing is on their sheet. Coin a character earns reaches the sheet
by one line. Coin never leaves a sheet except by its player's own click. Generic: any item in the
owned compendia, any settlement.

## What the books say

Core Rulebook. Own words; the page is the source.

| Fact | Where |
| --- | --- |
| Availability: Common is in stock; Scarce and Rare are a percentage roll that rises from village to town to city; Exotic is not in stock. How many are in stock depends on the settlement and the rarity | p. 290 |
| The percentage may rise by 10 or 20 for a diligent shopper, a fitting career (Merchant, Fence) or a day spent asking around; the GM may overrule by what the place is | p. 291 |
| Haggling is an Opposed Haggle Test: winning takes 10% off, up to 20% for a very large win or the Dealmaker talent | p. 291; Haggle, p. 123 |
| Selling goes the same way round: a roll for a buyer, then bargaining; the base is half the listed price; each halving of the asking price makes a buyer one step easier to find | p. 291 |
| Each Item Quality doubles the price and makes the thing a step rarer; each Flaw halves it and makes it a step commoner | p. 292 |
| Routine purchases need not be played out | p. 291 |
| Income between adventures | p. 198 (the DM Helper's `downtime`, live) |

## What is already there (so nothing is built twice)

- **The system's market** (`research/foundry-automation/system-outside-attacks.md`): an item
  posted to chat is a card with its price and three buttons. **Pay** takes the price from the
  presser's character and puts the item on their sheet. **Roll Availability** rolls stock for a
  settlement size. **Haggle** moves the card's price by 10% a press, and the source shows no check
  on who presses it. `/pay` posts a pay request card; `/avail` rolls availability.
- **`/credit ... target=` takes money away when the player is logged out (bug 2).** Not used.
- **The DM Helper** already posts the system's pay card for wages and records the payment when the
  player presses Pay (`wages {op: "request"}`, `upkeep.js`). Its `downtime` works out Income; the
  system's own Income button has bug 4 (two earning skills) and needs the player to drag the coin.
  `accounts` records promises, debts and deals; `give` moves a recorded item between sheets.
- **The guide**: "Never take coin off a PC's sheet yourself, and never pay for a PC", and no coin
  a PC did not offer (Rule Zero). Prices and availability are read from the GM screen text.
- **Today no line puts coin on a sheet.** A reward or a sale is by hand.

## Decisions

### Dustin's answers, round 1 (asked 2026-12-03 11:27 PM ET; "recc" to all eight, 11:57 PM ET; numbered as asked)

8. **Shopping is the item's own card and its Pay button.** Availability is rolled by the system in
   the open. Haggling is an Opposed Haggle Test, and the DM sets the card's price from it.

### Dustin's answers, round 2 (2026-12-03, "recc" to all three, 11:58 PM ET)

3. **The queue.** The eight automation builds go at the end of the build queue, after routine blows (#88), in
   this order: tests by code Build 1, Psychology, magic and prayers Build 1, Corruption, disease and healing
   Build 1, disease and healing Build 2, tests by code Build 2, shopping. This brief is last.

### Settled by earlier answers (told, not asked)

- Coin leaves a sheet only by its player's click (the guide; Rule Zero).
- The system's market is used as it is; our code keeps players off the two buttons that are the
  GM's, and never uses the credit command that loses money (#60 answer 3).
- Only items from books and modules Dustin owns.
- The Income Endeavour stays the DM Helper's (`dm-helper-clocks-and-wages.md`).

## How it works

**A new DM Helper action, `shop`.** Called like the others, answered in the same turn.

    shop {op: "find", item: "crossbow"}
    shop {op: "stock", item: "Crossbow", size: "town", mod: 10, why: "Gundrik is a Fence"}
    shop {op: "offer", to: "Gundrik", items: [{item: "Crossbow"}, {item: "Bolt", qty: 12}], off: 10}
    shop {op: "bill", to: "Miri", amount: "3ss", for: "a week at the Red Moon"}
    shop {op: "buyer", item: "Hochland Long Rifle", size: "city", asking: "half"}
    shop {op: "sale", from: "Gundrik", item: "Crossbow", price: "12ss"}

- **`find`**: looks the name up in the owned item compendia and answers with the exact name, the
  listed price, the rarity, the Encumbrance and its Qualities and Flaws. Several matches are
  listed. `qualities: N` and `flaws: N` work the price and rarity out for a better or worse one
  (Core p. 292). Nothing found: it says so, and the DM does not invent a price for a listed thing.
- **`stock`**: rolls Availability and the number in stock with the system's own market, in the
  open, speaker "The market". `size` is village, town or city; where the place the party is in has
  a size on record it is the default. `mod` is the book's +10 or +20 with its reason. The answer:
  "Crossbow, Scarce, in a town: 60%, rolled 34. In stock: 2." One roll for an item in a place in a
  game day: a second call the same day answers the first result.
- **`offer`**: posts the system's own item card for each item, with the price set (the listed
  price less `off` percent, or an exact `price`), named for the buyer. The buyer presses Pay.
  Our code takes the Haggle and Roll Availability buttons off the card in every player's window.
  When Pay lands the DM's digest says so ("Gundrik paid 22/6 for a Crossbow").
- **`bill`**: the system's pay request card for anything that is not an item (a room, a toll, a
  bribe, a fine), to the named PC's player. This is the wages card, made general.
- **`buyer`**: selling. Rolls for a buyer as `stock` rolls for goods, at the rarity of the thing,
  a step easier for each halving of the asking price (Core p. 291), and answers with the base
  price (half the listed one).
- **`sale`**: posts our own small card to the seller's player: "Sell: Crossbow for 12/-", one
  button. Pressed, one of the item leaves their sheet and the coin is added. Nothing leaves a
  sheet by the DM's line alone.

**Haggling.** The DM calls it as an Opposed Test (`tests-by-code.md`, Build 2):
`> Test for Gundrik: Haggle, Challenging, against the armourer's Haggle` (or `against 40` for a
trader with no sheet). The roll turn's outcome line adds the book's result: "Gundrik wins by 3:
10% off (Core p. 291)", "wins by 6 or more, or has Dealmaker: up to 20%", or "loses: the listed
price, and the trader is wary". The DM puts `off` in the offer. Evaluate is an ordinary test.

**Coin by a line.** A new `> Do:` form:

    > Do: coin Gundrik, +2gc 10ss, the reeve's bounty
    > Do: coin Miri and Lambert, +15ss, their share

- It adds the amount to each named PC's purse with the system's own coin handling (the probe
  finds the function that adds to one actor's money; never the chat command with `target=`), and
  whispers that player a line. The reason is shown.
- A minus is refused: "Coin leaves a sheet by its player's Pay. Use shop bill." A hireling or NPC
  is refused: their coin is not tracked.
- Income from the DM Helper's `downtime` is put on the sheet by this line, which its answer now
  names. `procedures/between-adventures.md` tells the players not to press the sheet's own Income
  button as well.

**Routine shopping.** A trip for ordinary things is one `offer` with several items and no
haggling; the cards are the shopping list, and each player pays for their own.

**The guide.** Two lines of rule stay in the guide: never pay for a PC and never buy for a PC (a player's
Pay is their yes), and `> Do: coin` for coin earned. The how-to (find, then stock, then haggle if the players
want to, then offer; `bill`; selling) is a part (`guide/helper/shop.md`), carried by the `shop` action's
first answer of a conversation. The table-rules file says the trader's prices are the book's. The guide (`dm-kit/CLAUDE.md`) is at its cap (`test_pages.py`: 149,000 bytes since guide look-ups #89 Build 2). This build adds
no net bytes to it: the by-hand steps it takes out pay for the few rule lines it adds, and the how-to goes in
a part, `dm-kit/guide/<subject>/<part>.md` (3 KB at most, first line `When: ...`), listed in
`dm-kit/guide/parts.json`. Where code raises the moment the part rides on that prompt (an `event`); where a
helper's answer starts it, on the answer (`tool`, live since #89 Build 2).

## Out of scope (do not build)

- A shop window, a merchant's inventory or a trading post that players browse.
- Bartering ratios by code (Core p. 291): the DM's ruling.
- Counterfeit coin, coin weight and exchange between realms.
- River trade and cargo rules.
- Coin for NPCs and hirelings beyond the wage ledger.
- The cost of living and Status upkeep.
- XP (`> Do: xp`, live).
- New modules.

## What it touches

- `dm-kit/foundry/dm-helper.js`: the `shop` action; the `downtime` answer's coin line.
- `dm-kit/voice/foundry-module/malus-narrator/`: new `shop.js` (the card's buttons taken off for
  players, the sale card, the paid notice) and a small pure `shop-engine.js` (price with Qualities,
  Flaws and `off`, the buyer's step, the answer lines); `do.js` (`coin`); `upkeep.js` (the paid
  notice it already has for wages, made general); `panel.js` (the haggle outcome's extra words).
- `dm-kit/hand/do.json` (the `shop` ops a line may run, if any), `dm-kit/panel/do_lines.py`,
  `do-config.json`, their tests.
- `dm-kit/CLAUDE.md` (no net bytes), a new guide part and `dm-kit/guide/parts.json`, `dm-kit/table-rules.md`,
  `dm-kit/procedures/between-adventures.md`,
  `dm-kit/players-guide.md` (Pay and Sell are yours to press).
- `dm-kit/sandbox/check.json`, `tests.md`; `tools/test/` (new `shop-engine.test.mjs`);
  `dm-kit/build-test/shopping/`.
- It shares `dm-helper.js`, `do.js` and the guide with other builds: one at a time.

## How to check it worked

In the cloud, before the push: `node --test tools/test/*.test.mjs` with tests for the price (a
Quality doubles, a Flaw halves, `off`, an exact price), the rarity steps, the buyer's step for a
halved asking price, one stock roll a day for an item in a place, the coin line's grammar and
refusals, the haggle outcome's words; the panel unit tests; `node --check`; JSON parses.

The PC step, in the sandbox on the PCs' copies, after a world backup, with forced dice:

1. **Probe**: the market's functions for availability, for payment and for adding coin to one
   actor, as they are in 10.1.2 in the world; the posted item card's fields and button names; the
   item compendia that count as owned.
2. `find` a Core item, an Up in Arms item, a name with several matches, a name with none.
3. `stock` for a Scarce item in a village, a town and a city with forced dice: the right
   percentage, an open roll, the number in stock; a second call the same day gives the first
   answer.
4. `offer` to a copy: the card is up with the price less 10%; from a player login where there is
   one (else "try at the table") the Haggle and Roll Availability buttons are not there; Pay takes
   the coin and adds the item; the digest says so. A copy too poor to pay keeps its coin and gets
   the system's own refusal.
5. `bill`: the pay card; paid, the digest says so.
6. `> Do: coin <copy>, +2gc 10ss, a test`: the purse is up by that, the player has the line; a
   minus is refused; a hireling is refused.
7. `buyer` and `sale`: the roll, then the card; pressed, the item is gone and the coin is in.
8. A haggle by the Opposed Test line: the outcome names 10%.
9. `downtime` Income names the coin line.
10. The "Sandbox check" macro is green. No campaign PC's purse or sheet changed.

Watch list (a real table): a player on their own PC pressing Pay and Sell; a shopping trip for
three players at once.

## Readings told to Dustin, not asked

- Players never see the card's Haggle button: pressed freely it would take 10% off each time.
- A place's stock for an item is rolled once a game day.
- A sale is the player's click, as a purchase is.
- The DM never invents a price for something the owned books list.
- A trader with no sheet haggles on a number the DM gives from the book's nearest profile.

## As built (2026-12-15, thread "Build shopping by code", on Opus 5.5, the model the thread started on)

Branch `claude/project-thread-dgvt4c`; not on `main` until Dustin's yes. What the build chose where the brief left room:
- **Files.** `malus-narrator/shop-engine.js` (pure: coin reading and writing in the book's way, Quality and Flaw prices,
  the Availability table, the buyer's steps, the haggle outcome; `tools/test/shop-engine.test.mjs`) and `shop.js` (the
  ops, the cards, the notices; `tools/test/shop.test.mjs` on a mock). DM Helper `shop` hands over to `MalusShop.act`.
- **A stock roll stands** for that item in that place the same game day always, a week in a town or a city (Core
  p. 291, "try again next week"), and a village's fail until another settlement. Kept on the space's DM Helper journal
  (`flags.world.malusShop`), so the sandbox has its own.
- **Availability** is rolled with Foundry's dice in the open ("The market") against the system's own Availability
  table (`game.wfrp4e.config.availabilityTable`; the book's numbers if it is missing), not by the market's own roll
  function: so the PC step can force the dice and one roll can stand for the place. Check 1 lists the market's
  functions; switching to its own roll is a small change if Dustin wants it.
- **Haggle.** Tests by code Build 2 (#90: the `against` line) is not built, so `shop {op: "haggle", pc, sl, vs}` reads
  the two SLs the DM gives by the book (a win: 10%; a win by 6 or more: up to 20% at the DM's call; Dealmaker: 20% and
  its lower limit; a loss: the listed price, and the trader is wary). The panel's own haggle words wait for #90 B2.
- **Coin.** `> Do: coin <PC>[ and <PC>], +<amount>, <reason>`: parsed by `do_lines.py` (a minus is refused there and
  in `do.js`; at most 1000 GC a line, a typo guard), added by the system's `creditCommand` and checked on the sheet
  afterwards; if that function is missing or adds nothing, the sheet's own coin items are counted up instead. A
  part-way credit is taken back, so a purse changes by the whole sum or not at all. A whisper tells the player. Only a
  PC (a played sandbox copy counts); a hireling, an NPC or a fallen PC is refused.
- **Pay on our cards charges the buyer.** The system's Pay charges the clicker's selected token, else a player's
  assigned character: a sandbox copy's player has the campaign PC assigned, and the Gamemaster window plays with no
  character. So on an offered card and on our bill Pay goes on only in the buyer's own player's window (the Gamemaster
  window for the PC played there while its player is away: a GM window sees every whisper and owns every token), with
  the buyer's token selected first where it is on the map; else the click is stopped with a word why (`guardPay`).
- **Paid and sold notices.** The table's window tells the DM's digest: an offered item that lands on the buyer's sheet
  (by the offer's mark; failing that, by name only for an item a player's own window made: a GM's give or loot is no
  Pay), a bill answered by the system's "Paid by" card (`upkeep.js` hands it over), a Sell pressed. The store on the
  journal is written by two windows (the ops in the Claude login, the notices in the table's); each keeps, by id, what
  the other saved meanwhile. The Sell card is ours (one button, the seller's own player only); the item leaves and the coin comes in.
- **The guide** grew 331 bytes: one new Do-table line (it also carries "never pay or buy for a PC"), and the Look-ups
  row and the rarer-actions list name the part. That is the repo's rule since guide room #108 (a build adds at most one
  line, cap 136,000 bytes); the brief's "no net bytes" was written while the guide sat at its old cap.
- **Found, not changed:** the sandbox's pedlar (Wilma) is still an Item Piles shop from the sandbox's set-up; buying
  there skips the book's Availability. Whether to retire it is Dustin's call.
- **Found in the PC step (12-15):** WFRP4e 10.1.2's `Item#postItem(qty, mergeData)` puts its second argument into the
  ITEM, and the item model's `create` makes the card public with no speaker, without waiting for its own
  `ChatMessage.create`. So an offer posts the card through the model and dresses the message in a
  `preCreateChatMessage` hook (matched by the offer mark) that stays on until the card is in the chat; a card that
  still came out to everyone is deleted at once and the offer refused. Bump `BUILD` in `shop-engine.js` with each push:
  the PC test reloads the Claude login only when it differs.
- **Settled in the PC step (12-15, run 4):** `createPayMessage` keeps our `malusBill` flag; Pay on a card of a bundle
  (Lead Bullet, 24) adds the whole quantity and takes the whole price; buying an item the sheet already holds makes a
  second item (rows [1, 1]), so the paid line sees it. The system posts its own "Payment complete" answer public, as the
  PC: the table sees what a PC paid (the system's way, left as it is). A copy too poor to pay is refused by the system
  and keeps its coin. Two public test cards from runs 1 and 2a (7il61kkTeo3y5ls0, gffY6oQUeSkyKrG0) were left in the
  world's chat for Dustin's word.

PC step: after a world backup, restart the bridge (do_lines.py), `reload-gm.mjs --if-stale`, then
`node dm-kit/build-test/shopping/test-shop.mjs` (checks 1 to 9 and the campaign half of 10, a player login from a
headless Edge) and `node dm-kit/build-test/sandbox/test-check.mjs` (its shop and coin lines).
