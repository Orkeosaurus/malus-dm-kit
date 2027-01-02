---
name: moving-prices-build
description: Prices that move #215 Build 1: cloud-done 1-2, PC test owed; how it works
metadata:
  type: project
---
Thread "Build prices that move", `cmsg_01KARzM13gEMfH6PzGapfBBVUvjqkoGawiWAyp8tvtyGvt`. Ran on Opus 5.6, not Fable.

**CLOUD-DONE 1-2, reviewed, NOT on main** (branch claude/project-thread-rre9uh). PC test owed: `dm-kit/build-test/moving-prices/test-market.mjs`, silent,
sandbox only, with two real DM turns on the cost of living. Merge main in first: it meets #177 and flying mounts in guide/parts.json, dm-helper.js,
do.js, do_lines.py's tests, the guide and both table-rules.md. Build 2 (town cards) follows once this is on main.

**What it does:** `market` marks what makes things dear in a town and 20 miles around it: a failed harvest (food double) and foul weather (food +20%)
set by the Events table itself (49-52, 41-44) until the next adventure ends, a fair (all goods double, 3 days), a shortage the DM calls (never above
double). The shop's `find`, `offer` and inn bill ask the marked price; the card says why. Code adds up an inn's bill, a PC's week in town (half Status
a day less what they paid by our cards for rooms, food and drink) and a journey's tolls. Altdorf has its own stock rules, Middenheim its own gate price.

**Settled by Claude, all easy to change** (brief, "Build 1 as built"): a fair covers food too; a place the maps don't know stands where the party is;
a card still unpaid at one count comes off the next; stabling never counts towards the keep.

**Good to know:**
- `tools/test/fight-area.test.mjs` "a second blow that lands while the first is told" fails when the machine is busy, on main too; run alone as a file it passes.
- `saveStore` in shop.js means to drop offers and bills older than 14 days, but the merge with the journal's own list brings them back: nothing is dropped.

Related: [[economics-survey]], [[shopping-build]], [[build-queue]]
