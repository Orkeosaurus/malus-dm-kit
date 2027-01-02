---
name: town-cards-build
description: Town cards #215 Build 2: cloud-done 1-2, what waits on the PC, how it works, traps
metadata:
  type: project
---
Thread "Build town cards", `cmsg_01KARzM13gEMfH6PzGapfBBV5r3Tohq5W78FQF3rVRsZym`. On Fable. Started 1-2 by the coordinator under the auto-chain rule (Dustin away).

**State: CLOUD-DONE 1-2, branch `claude/project-thread-ap4guw`, reviewed, NOT on main.** PC test `dm-kit/build-test/moving-prices/test-town-cards.mjs`, about 25 minutes (a guess), silent,
sandbox only, one DM turn: HIS YES NOT IN YET. Its turn is the LAST of the PC line. It must take main in again first (hops #214 Build 2 and the fifth night's fixes touch travel-adjacent and helper files).
After the pass: merge to main, deploy (towns.json is new in the deploy map), bridge restart (a new guide part), close #215, add to live-builds, tell him his look (sandbox-night.md, "A town's money card").

**What it does:** `dm-kit/foundry/towns.json`, 86 places of the three gazetteers, each with book and page. The DM alone gets a card of 400 characters at most: by itself when a token is dropped at a town on a travel
map (once a stay, kept per PC), with the `place` answer, and on `market {op: "town", name?}`. A town no book lists is asked about once and made up once (`market {op: "town", name, size, wealth, makes, ruler?}`),
kept on the DM Helper journal's `malusMarket.towns`. The shop takes its size from the town. Sea ports come at run time from `game.wfrp4e.trade.gazetteers.maritime`.
What I settled where the brief was open is in the brief, "Build 2 as built" (wealth words, the order of a card, once a stay, where a made-up town is kept).

**Traps:**
- The sea data's shape was read from the system's code only; the PC test's step 2 prints what it really holds. Read that line before trusting a sea card.
- The PC test drops a sandbox PC on a sandbox travel map with `onDrag(..., {malusTravelTest: true})`; never tried on the PC. If no sandbox travel map shows Kemperbad it makes the Reikland one.
- A guide part in `guide/records/` must be named in the guide's Records row (`test_pages.py`): that was this build's one guide line (guide now 123,630 of 128,000).
- A check.json row that expects `^Refused` needs its own `bad` (sandbox-check.test.mjs).
- Known gap, not mended: a split party's `stock` with no place asks where most of the party is.

Related: [[moving-prices-build]], [[economics-survey]], [[build-queue]]
