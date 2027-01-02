# Brief: players own and run businesses

Status: **DRAFT, waiting on Dustin.** His words, 2027-01-02 3:35 AM ET, in the project chat: "work on businesses". Round 1 (seven questions, each with a recommended answer) was asked at
3:40 AM ET in the thread "Let players own and run businesses"; this draft is written on the recommended answers and changes where he answers otherwise. Not to be built from until this line says READY.
Two builds, each with its own PC test. They go at the END of the queue unless he places them. Build 2 starts when Build 1 is on main.
Design thread: "Let players own and run businesses" (Fable, high). Checked against main on 2027-01-02 (ef0a75b). Spec issue: none yet; it is filed when this is READY.

The rules: Archives of the Empire III (the Foundry module, owned since 2027-01-02), journal "Legitimate Business Enterprises". In the cloud its text is
`/mnt/project-files/wfrp-library/text/foundry_wfrp4e-archives3.txt`: the general rules at lines 3-77, one page for each kind at 79-380, the Example Creditor at 382-393, the Enterprise Events Table
(d100, key `enterprise-events`) at 2252. The module text has no page numbers, so the DM cites the page's name. Read those pages before building; this brief does not repeat them.

## Goal

A player character can own a business, alone or with partners, by the book: buy or start it, borrow from a Creditor, pay interest every downtime, roll its Events, earn from it at its own Status, pay the debt
off and expand it three times. Code keeps the books and does the sums; the DM plays the Creditor, the staff and everything the book leaves to the GM. Generic: any campaign, any place, all ten kinds.

## Taken as settled, told to him with the questions

- Players own and run businesses by these rules (his "work on businesses"; the other thread, "Build taverns from the new tables", keeps inns the party visits and the pub games).
- All ten kinds are in as data: Courier Service, Crafting Workshop, Criminal Gang, Holy Temple, Knightly Order, Tavern, Market Parlour, Noble Estate, Performance Troupe, Publishing House. The Tavern is the
  one tested in Foundry.
- By the book, so not asked: one business a character, partners may share one; a character gets one at character creation (the Trappings step), by an Endeavour in downtime, or in an adventure.

## Decisions (round 1, the recommended answers; each stands until he says otherwise)

1. **Code keeps the books.** Level, debt, Creditor, interest, missed payments, partners, what it owns. The owners read them on the business's own sheet. Interest and every other payment is a pay card that a
   player presses.
2. **The Creditor is an NPC with a card**, the kind's four named ones first. Code counts missed payments and tells the DM which step is due. The DM plays it. Code alone never harms a character, takes a
   Trapping or closes a business.
3. **Of an Event, code applies only the sums** (the list is under Build 1). What the book gives to the GM, the DM decides and logs.
4. **What the business owns.** A thing with rules becomes real when it is bought: a horse by the mounts' own way of owning one (#111), a wagon, coach or boat by the vehicles' (#131, #132), a weapon as an
   item kept on the business's sheet until a partner takes it. Staff get an NPC card the first time they matter in a scene, not before.
5. **A business far away** (the book is silent; this is ours). Interest is due every downtime wherever the party is. Earning from it needs that character to spend the downtime where it stands. An owner may
   still choose its Events roll; what it brings reaches a far-off owner as a letter (slow mail, #183).
6. **A map of its own**, as Build 2. #184 ("a home that fills up") can sit on it later; it is not part of this.
7. **Tried in the sandbox:** the Old Toll Inn, already in debt to a moneylender in its card, goes up for sale.

## What Foundry already has (read 2027-01-02 through the Foundry tools)

The module adds an actor type, `wfrp4e-archives3.enterprise`, with its own sheet; one for each kind is in the pack `wfrp4e-archives3.actors` (the Tavern is `YLsEdSJEApsWKBab`). Its data:

- `system.income.list[]`: `label`, `skill`, `tier` ("g", "s", "b"), `standing`. The kind's starting Sources of Income are filled in.
- `system.events.list[]`: `low`, `high`, `description`. The kind's two Alternate Events (55-57, 58-60).
- `system.eventTable`: the Enterprise Events Table's uuid and name.
- `system.owners.list[]`: `uuid`, `id`, `name`. Empty in the pack.
- `system.details.public` and `system.details.gm`: HTML. In the pack the public page holds the kind's Adventure Hooks, the GM page its costs, Special Rules and Expansions.
- Three money items (a purse of its own).

It has no field for level, debt, Creditor, interest or missed payments. Not yet seen: what the sheet shows a player who owns it, and whether it shows items other than coin (PC test, step 1).

## Build 1: the books

**The record.** One world actor for each business, copied from the pack's actor of its kind, named as the players name it, in a folder "Businesses" (the sandbox's carry the sandbox flag, and its reset bins them).
Its partners are in `system.owners.list`, and their players own the actor, so they can open it. Our books are a flag on it (`world.business`). Code rewrites `system.details.public` from the flag on every change:
level, debt, Creditor, interest due, payments missed, what it owns, what is in force from an Event. The pack's Adventure Hooks move off the public page to the GM page: owners do not read them.
`system.income.list` always holds the Sources of Income as they now stand.

**The data.** `dm-kit/foundry/businesses.json`, numbers and short labels in our own words, no book text: for each kind the cost, the least that must be paid and the interest at each of the four levels; what
each Expansion gives (a Source of Income raised or added, what is bought, and each choice the book leaves to the player); the four named Creditors; one line on its Special Rules; its two Alternate Events' sums,
where they have any. The Alternate Events' words and the Events table are read from the module at run time, never copied.
As printed, and kept: the Criminal Gang may borrow all of its Start-Up Costs; the Crafting Workshop's first Expansion and the Courier's second leave the interest where it was; the Publishing House's third costs
what its second did; the Performance Troupe's interest falls at its third; the Holy Temple starts at 6d interest. The Crafting Workshop's "Example Expansion Table" has other numbers than its text: the text is used.

**A new DM Helper action, `business`:**

    business {op: "kinds"}
    business {op: "start", kind, name, owners: [PC, ...], pay: [{pc, amount}, ...], creditor?, place?, scene?, free?}
    business {op: "show", name?}        business {op: "list"}
    business {op: "event", name, by: PC, roll?}        business {op: "choose", name, what}
    business {op: "income", name, pc, source, how?: "income" | "earning"}
    business {op: "interest", name?, to?: PC | [PC, ...]}        business {op: "missed", name, outcome?}
    business {op: "repay", name, pc, amount}
    business {op: "expand", name, by: PC, pay: [{pc, amount}, ...], choices}
    business {op: "owns", name, add? | lost? | change?}        business {op: "creditor", name, to}
    business {op: "close", name, why}        business {op: "edit", name, ...}

- **`start`.** One business a character: refused for an owner who has one. The payments must come to a tenth of the cost or more (a Gang: nothing or more), and no more than the cost. What is left is the Debt, and
  then a Creditor must be named: without one the answer lists the kind's four and asks. It posts the pay cards; the business opens when every card is pressed, and `close` takes an unpaid one away.
  The answer says it is that character's Endeavour, unless `free` (at character creation, in an adventure, a Merger). For a Noble Estate it reminds the DM of the book's own box on who may hold land.
  `place` is where it stands (else the town the party is in); `scene` ties it to a map that is already there.
- **`income`.** The Income Endeavour, or a week's Earning in an adventure, at the chosen source's Status and skill, with the sums `downtime income` already does. Only a partner, only a source the business has,
  only where it stands (decision 5; `there: true` when the DM knows better). It applies what is in force (half, half as much again, double, none, a step of Standing) and says so. The answer gives the
  `> Do: coin` line; the player rolls.
- **`event`.** The Enterprise Events roll in place of that character's own Event: the player's choice, once a business a downtime, a second refused. 55-60 are read from the business's own sheet. For a Criminal
  Gang the four results the book takes out are answered as the rival gang's move, the DM's to play. The answer gives the result's words, what code has put in force, and what is the DM's.
- **`interest`**, after Events and Endeavours and before Money to Burn. For each business in Debt, one pay card for what is due: the level's rate, doubled while an Interest Inflation holds, three times once
  after a Conversation that ended so, nothing under Unexpected Generosity. With partners the players say who pays (`to`; several share it evenly). It closes that downtime for Events.
- **`missed`.** The DM's call, when a player will not or cannot pay, or the card is still open when the coin is burned. The count goes up by one and the answer names the step that is due and what the book lets
  the Creditor do. Nothing else changes. The DM plays it, then records how it ended with `outcome`: `triple` (the next payment is three times), `favour` (an open account against the Creditor, Minor, Major or
  Significant by the step), `seized` or `burned` (the business closes), or words. The count is never taken down by code (the book's "first time, second time, third time"); `edit` is the DM's.
- **`repay`.** A pay card; the Debt falls. It is an Endeavour unless a Creditor Visits is in force. At nothing owed: interest stops, an inflation ends, what a Looming Bankruptcy took comes back.
- **`expand`.** Refused while in Debt, or above the third; an Endeavour for the one who leads; a tenth or more paid by card, the rest to the Creditor (refused under Conservative Investments); every choice the
  book leaves must be given in `choices`. Then the level, the interest, the sheet's income list and what it owns change. A Merger Opportunity in force lifts the Debt and Endeavour rules for that downtime, as the book says.
- **`owns`.** What it has: added at an Expansion by the data, changed by the DM after an Event (lost, degraded, upgraded, a new hire).

**An Event's sums (decision 3).** Code puts these in force and takes them off at the right moment (the next downtime's end, the next adventure's start or its end, or the Debt paid):
no income (Recession, Closed for Refurbishment, one source under Forced to Diversify, one character under I Need a Holiday); half income and a reminder that one Income Endeavour is owed (New Competition);
interest doubled (Interest Inflation); no interest this once (Unexpected Generosity); no loan for an Expansion (Conservative Investments); a repayment that costs no Endeavour (Creditor Visits); a source's
Standing up by one, for a while or for good (Desperate Customer, Rolling Profits); the next level's benefits for a while (Temporary Expansion); the last Expansion's benefits gone until the Debt is paid
(Looming Bankruptcy on an expanded business); one free Income Endeavour (Taking Care of Itself); a free Expansion allowed (Merger Opportunity); the Auditors' fee worked out and offered as a pay card.
Three are an offer the players answer with `choose`: Breakup Opportunity (the last Expansion gone, the Debt cleared), Co-Ownership (half the Debt cleared, a partner the DM plays), Offer to Buy-Out (the business
gone, the Debt cleared, the book's sum as a `> Do: coin` line). All else is the DM's: which Trapping is stolen, degrades or improves, who quits, who is hired, who buys the Debt, what a new Source of Income is
(logged as a ruling), and whether a business with no Expansion closes under Looming Bankruptcy.

**Marks that end with an adventure** go off on `adventure start` and `adventure finish`, as the prices' marks do (#215).

**The Tavern's own rule.** A character who begins an adventure at their tavern may begin it Stinking Drunk for a point of Fortune. The DM asks, the player answers; `business {op: "choose", what: "drunk", pc}` hands
it to drunk mode (#182), whose 1d10 is the player's own roll. The other kinds' Special Rules are told to the DM in `show` and in the guide part, and stay the DM's and the players' to apply (a Talent or a Career
skill is the player's own change to their sheet).

**Big calls.** Making An Example of a character, and closing a business, go to the vote first where the vote is switched on (`magi {kind: "plot"}`); the `missed` and `event` answers say so.

**The DM's guide:** a new part, `dm-kit/guide/records/business.md` (3 KB at most; when: a PC wants to buy, start, run or expand a business, at downtime when one is owned, when a Creditor is owed), listed in
`guide/parts.json` and brought by the `business` answers. `procedures/between-adventures.md`: the Enterprise roll in step 3, the business Endeavours in step 5, a new step for interest before Money to Burn.
`session-zero.md`: one line, a character may start with one. One line at most in the guide itself: the DM Helper row names `business`.

**The sandbox.** The Old Toll Inn's card says Marta Holz would sell or take a partner; the moneylender gets a name and an NPC card (ours, marked improvised); `sandbox/check.json` knows the folder.

## Build 2: the business's map

- `business {op: "map", name}`: the business's own map. One that is already there is used (the Old Toll Inn's). Otherwise the Scene Maker opens a fitting ready map or makes one by theme (art rule: installed
  maps and props first). The Tavern first; another kind only where the catalogue or a theme fits it, and where none does the answer says so and makes nothing.
- **Each Expansion shows**, by data for each kind and level, with installed props: for the Tavern a stable with its horse, then bars and locks and the gun behind the bar, then the coach. The map's "as it started"
  record is rewritten with them, so `rebuild` keeps them.
- Staff stand on it only once they have a card (no NPC on a map the DM has not established). Square grid, 2 yards a square.
- The build starts with a look at what the catalogue and the themes hold for each of the ten kinds, and brings Dustin the list before it makes anything.

## Out of scope

Inns the party visits and the pub games (the other thread). A home that fills up (#184). Banking. Cargo trading. A business's prices answering to #215's marks. Rival businesses run by code. Staff wages (the business
pays its own). Special Rules written onto a sheet by code. Turf wars by code. A business's customers from day to day. Anything a non-owner can browse.

## What it touches

- **Shared, one build at a time:** `dm-helper.js` (the `business` action, `adventure start` and `finish`), a row of `dm-kit/CLAUDE.md`, `do.json` and `do_lines.py` (the ops that change something are Do lines);
  Build 2 also `scene-maker.js` (a few lines). It comes after #215's Build 1 and meets it in `adventure finish` and `between-adventures.md`.
- Build 1: new `business.js` and `business-engine.js` in the narrator module, `narrator.js`, `dm-kit/foundry/businesses.json`, `tools/deploy-map.json`, `shop.js` (its pay cards, read only unless a hook is
  missing), the new guide part, `guide/parts.json`, `pages.py` if the part comes by an event, `procedures/between-adventures.md`, `session-zero.md`, the sandbox card and NPC card, `sandbox.js` (the reset),
  `check.json`, `project-files/playtest/sandbox-night.md` (his owed look).
- Build 2: `business.js`, the Scene Maker's data, `businesses.json`.
- Rule Zero: every choice is the player's (to buy, to borrow, which source to raise, to take an offer, to pay or not). Coin leaves a sheet only by its player's own Pay. The DM never answers for a character.
- Made up by the DM, and logged: a Creditor the book does not name, a Creditor's manner, staff. Code makes up nothing.

## How to check it worked

Cloud, Build 1 (node tests on the engine, with mocks): all ten kinds have four levels, a cost, a least payment and an interest at each; a tenth paid leaves nine tenths owed; less than a tenth is refused, a Gang at
nothing is not; a second business for one character is refused; the interest at every level; doubled until the Debt is nothing; three times, once; none under Generosity; the count at one, two and three names the
right step and closes nothing; an Expansion refused in Debt and allowed under a Merger; a repayment to nothing ends the interest; every Events result maps to its sums or to "the DM's"; one Event a business a
downtime; the Gang's four; income at each tier, halved, half as much again, doubled and refused; each mark off at its moment.

PC, sandbox, Build 1:
1. The Tavern's pack actor becomes "The Old Toll Inn". Its owner's player opens the sheet and reads the books on the public page, and does not see the GM page. (If the sheet shows a player the GM page, or does
   not open on WFRP4e 10.1.2, stop and say so: the books then go on a journal page.)
2. `start` with 10/- paid: the card is in the player's window, Pay takes 10/-, the Debt is 4 GC 10/-.
3. `event` with a set 9: the interest card then asks 10/-, not 5/-. A second `event` is refused.
4. `income` on a Brass 4 source: the sum is in range, the Do line puts it on the sheet.
5. `interest` left unpaid, then `missed`: the DM is told a Conversation is due; nothing else has changed.
6. `repay` to nothing, then `expand` with its choices: the sheet's source reads Silver 1, the horse is owned, the interest is 2 GC 10/-.
7. One real DM turn: a player says they want to buy the inn. The DM uses `start`, plays the moneylender, and moves no coin itself.
8. The sandbox's reset bins the business and the inn is as it was.

PC, sandbox, Build 2: the Old Toll Inn's own map is used and nothing new is made; a new tavern gets a map; after the first Expansion the stable and the horse are on it, and still there after `rebuild`.

**Watch list** (a real table): by the book's numbers a new Tavern earns about 3/8 from an Income Endeavour and owes 5/- interest every downtime, and a first Expansion on credit owes 2 GC 10/- against about 5/6:
borrowing loses money until the Debt is paid, so watch whether the players find that fair or just a trap. Is the downtime too much book-keeping. Does the DM lean on the Creditor too hard or forget them.
