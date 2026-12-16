---
name: loot-condition-build
description: Looted gear condition #102 as built: LIVE, PC step PASSED 2026-12-16 (main 408ecb9 to 8e21be8); choices, PC facts
metadata:
  type: project
---

Thread "Build looted gear condition" (on Opus 5.5, not Fable: the thread ran on Opus and was not switched).
Design: [[loot-condition-design]], [[loot-owner-rows]], [[money-rewards-design]], [[loot-book-facts]].

**LIVE, PC step PASSED 2026-12-16, run 4 at 8e21be8** (main 408ecb9 build, f1b467c review fixes, f012aad + 8e21be8
PC-step fixes). Dustin's yes: decision card "Yes, run it now", 12-16 18:31Z. World backup
Backups\malus-world-builds\malus-2026-12-16_133440-before-loot102. #102 closed. Brief has "As built".

**What it is:** DM Helper `loot {from, owner?, god?, carried?, damage?, tainted?, coin?, asis?, pile?, check?}`;
`malus-narrator/loot-engine.js` + `loot.js` (`MalusLoot.S.forced` sets dice for tests; BUILD `loot 2026-12-16c`);
rows file `dm-kit/foundry/loot-rows.json` (deployed to the world's dm-helper folder); guide parts `helper/loot.md`,
`records/pay.md`; one guide line; `shop buyer {item, seller: "<PC>"}` reads a PC's piece's Item Qualities/Flaws.

**Choices (mine, told in the brief):** greenskins, beasts and the dead carry no purse even with a Status (rows
`coin: false`); `asis` is gear only; a Bestial creature "carried nothing"; vampires by the Vampiric trait before
Undead; weapon qualities (Impale) don't skip the roll; piles `deleteWhenEmpty: false`; a linked token's own sheet is
changed; hirelings by sheet id or Hirelings folder only; a second search keeps the first search's row.

**PC facts (WFRP4e 10.1.2, keep):** weapon damage `system.damageToItem.value`, armour `system.AP` / `system.APdamage`
by location (proved). A journal's `pages` (any Foundry Collection) has no `flatMap`: spread it first; cloud mocks
must be Collection-shaped (tools/test/dm-helper-loot.test.mjs). A hand-set Status is `value: "Brass 2"` with
standing "" and tier 0. Core bestiary sheets have no Status; the Core Human carries 1 GC 1/1 of its own. Item Piles'
`renderItemPileInterface` promise ends only when its window closes: don't await it. A test's reload of the hidden
login can land on /join (run 1); `node tools/start-foundry.mjs` brings it back.

**PC test:** `node dm-kit/build-test/loot/test-loot.mjs` (headless Edge player on port 9342), then
`node dm-kit/build-test/sandbox/test-check.mjs` (do-options red without a player window is known).

**Owed:** his look at a sandbox night.

Related: [[build-queue]], [[pc-step]], [[shopping-build]]
