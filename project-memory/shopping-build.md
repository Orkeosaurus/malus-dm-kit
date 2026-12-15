---
name: shopping-build
description: Shopping and coin #95 as built and PASSED (12-15): commits, choices, what the PC step found and settled
metadata:
  type: project
---

Thread "Build shopping by code" (Opus 5.5, the model it started on), 2026-12-15. Brief
`project-files/briefs/shopping.md` has an "As built" section. Spec #95 (closed as completed when it passed).

**State: LIVE, PASSED on the PC 12-15** (run 4 at d33b017, all checks 0 to 10; on Dustin's "Yes to all four" and
"Yes, run them now", on Claude's own GM login). Main 1a02029 build, d49b62d review fixes, 1084870 + 0c2d80c PC-step
fixes, d33b017 test fix, 2ac60da brief. PC freed ~22:00Z 12-15; thread "Build tests by code Build 2" told.
World backup: Backups\malus-world-builds\malus-2026-12-15_160716-before-shopping95.

**What it is:** `malus-narrator/shop-engine.js` (pure) + `shop.js`; DM Helper `shop {op: find|stock|offer|bill|buyer|
sale|haggle}`; `> Do: coin <PC>[ and <PC>], +<amount>, <reason>` (never a minus); guide part `guide/helper/shop.md`;
one new guide line.

**Choices (mine, in the brief):** haggle is a `shop haggle {pc, sl, vs}` stand-in until tests by code #90 B2 reads the
opposed line; availability rolled with Foundry dice against the system's table (forceable, one roll stands); Pay on
our cards only in the buyer's own player's window, the buyer's token selected first; a part-way credit is taken back.

**Found in the PC step (WFRP4e 10.1.2):** `Item#postItem(qty, mergeData)` puts its 2nd argument into the ITEM; the
item model's `create` makes a public card and does NOT await its ChatMessage.create, so a preCreateChatMessage hook
must stay on until the card is in the chat. A public offer card is deleted and the offer refused (safety). Bump
`BUILD` in shop-engine.js with every push: the test reloads the Claude login only when it differs. createPayMessage
keeps our flags; a bundle's Pay adds the whole quantity; buying a held item makes a 2nd row; the system posts its own
"Payment complete" card PUBLIC as the PC (left as it is). Sandbox copies start nearly broke: the test credits coin.

**Left for Dustin:** two public test Zweihander cards in the world chat (7il61kkTeo3y5ls0, gffY6oQUeSkyKrG0), left
for his word; the sandbox pedlar Wilma is still an Item Piles shop (skips book Availability): his call.

**Later swap:** once tests by code B2 is on main, the haggle stand-in can move onto its opposed line ("against
<seller>'s Haggle"; tests-engine.js opposedOutcome/opposedText).

**PC step:** restart-bridge (do_lines.py), reload-gm --if-stale, `node dm-kit/build-test/shopping/test-shop.mjs`
(logs the copy's player in from a headless Edge, port 9341), `node dm-kit/build-test/sandbox/test-check.mjs`
(do-options red without a player window is known).

Related: [[build-queue]], [[automation-items-design]], [[pc-step]]
