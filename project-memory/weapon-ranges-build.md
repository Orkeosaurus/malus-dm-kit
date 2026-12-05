---
name: weapon-ranges-build
description: Weapon ranges #81 build: LIVE, PASSED 12-05 (Range Finder 1.0.3 on); what was built, quirks, what Dustin still checks
---

Thread "Build weapon ranges" (Opus, 2026-12-05, Dustin "build something"). Code 8d30e4d; test fixes 800146c, a382713, 566c0d7.
**PASSED on the PC 2026-12-05 (run 4 at 566c0d7): checks 5-16 all pass. LIVE.** Range Finder 1.0.3 installed and ON in
Malus (Dustin typed "yes, download Range Finder 1.0.3 and restart Foundry"; the PC refused a card tap for a download).
Backups before: Backups\malus-world-change\malus-20261205-040748. Test pieces binned.

**Built:** `malus-narrator/ranges-engine.js` (pure) + `ranges.js` (init wraps weapon `computeRangeBands` so bands meet, and
`setupWeapon` for the warning past Extreme; adapter on `rangeFinder.registerAdapters`). `MalusRanges.health()`; Check Malus
line "ranges" (`range_finder: "1.0.3"`). Installer `tools/range-finder/install.mjs` (check/files/enable/remove), pin
`tools/range-finder/pin.json`. PC test `dm-kit/build-test/ranges/test-ranges.mjs` (`--keep`, `--cleanup`).

**Quirks:** Core Bow is Range 50 (Extreme 150 yd); test places targets from the bow's own bands. A token placed off the
scene edge gets pulled in. Making an NPC with no items pops WFRP4e "Add Basic Skills?": tests answer "No" with a guard.
Range Finder rebuilds only on item/actor updates, so an Engaged effect change writes `flags.malus-narrator.rangesEngaged`.
Gridless rings sit half a token wider than the band; square maps outline squares. WFRP4e "engaged" is set by nothing until #85.

**Check 17 (fight tests, run 1):** test-fight ALL PASSED. Two test-setup fails outside this build: test-table-rules' range
hits a wall on the square-grid Old Toll Inn hub; probe-away-reload A2 needs Dustin's GM window logged in.

**Owed by Dustin:** pin a range at the next sandbox night and say whether outline-only reads right. Not done: Sniper.
