---
name: moving-prices-build
description: Prices that move #215 Build 1: LIVE, PASSED 1-2; how it works, what is owed
metadata:
  type: project
---
Thread "Build prices that move", `cmsg_01KARzM13gEMfH6PzGapfBBVUvjqkoGawiWAyp8tvtyGvt`. Ran on Opus 5.6, not Fable.

**LIVE, PASSED 1-2 about 9:10 AM ET** (on main as e122d26, third run, 35 of 35; the shop's own test 49 of 49; his card "Yes, at its turn in the line").
#215 stays open for Build 2, the town cards: READY, it can start.

**Owed:** his look at a sandbox night (repo `project-files/playtest/sandbox-night.md`, "Dear food").

**What it does:** `market` marks what makes things dear in a town and 20 miles around it: a failed harvest (food double) and foul weather (food +20%)
set by the Events table itself (49-52, 41-44) until the next adventure ends, a fair (all goods double, 3 days), a shortage the DM calls (never above
double). The shop's `find`, `offer` and inn bill ask the marked price; the card says why. Code adds up an inn's bill, a PC's week in town (half Status
a day less what they paid by our cards for rooms, food and drink) and a journey's tolls. Altdorf has its own stock rules, Middenheim its own gate price.
`pass` names a week in one town by itself (`Keep:`): paid for already, code counts it; something left, it gives the DM the bill to send.

**Settled by Claude, all easy to change** (brief, "Build 1 as built"): a fair covers food too; a place the maps don't know stands where the party is;
a card still unpaid at one count comes off the next; stabling never counts towards the keep; the `Keep:` line.

**Good to know:**
- A rule the DM must think of by itself after a `pass` gets forgotten, even with its page in front of it: have code name it in the answer, with the exact call.
- A PC test of something the DM does must let the DM do it (say "let the week go by"), not move the clock for it.
- A `> Table:` line is never shown to players, yet the DM sometimes explains there; its page now asks for `> (OOC)`. Not tried with a DM turn since.
- `tools/test/fight-area.test.mjs` "a second blow that lands while the first is told" fails when the machine is busy, on main too; run alone as a file it passes.
- `saveStore` in shop.js means to drop offers and bills older than 14 days, but the merge with the journal's own list brings them back: nothing is dropped.

Related: [[economics-survey]], [[shopping-build]], [[build-queue]]
