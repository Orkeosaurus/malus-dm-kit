---
name: sailing-build
description: Sailing #132 (Sea of Claws): both builds LIVE, PASSED 12-24; what the PC taught, what waits for boat.js
metadata:
  type: project
---

Thread "Build sailing on the Sea of Claws" (Dustin 2026-12-23 2:34 PM ET: "Start the ship build"). Brief:
`project-files/briefs/sailing.md` ("Build 1 as built", "Build 2 as built" have files, readings, review outcome, PC lessons).
Decisions: [[vehicles-design]].

**Both builds LIVE, PASSED 12-24** in one PC step of five runs (main 3cea954e to 698a3652; his card "Yes, in their turn"
05:32Z). Small boats 58/58, big ships 65/65; also green: vehicles 94, skycraft 77, sandbox check 210 lines. #132 stays OPEN for
the map half. PC free from ~06:40Z 12-24.

**#131 Build 3 (boat.js) is live since 12-25 ([[vehicles-b3-build]]), so the map half is no longer blocked. Still to write:** small
boats on a battle map (speed in yards, a Manoeuvre test when something is in the way, a collision there) and the deck map of a
boarding for big ships. Already there: a sea boat's hits, Criticals, holes and fire run through `MalusBoat` (small boats 58/0, big ships
65/0 on 12-25), `cast` finds the river boats, and a boat whose sheet gives no Move is refused with what broke and her oars.

**Tests:** `node dm-kit/build-test/sailing/test-sailing.mjs`, then `test-big-ship.mjs` (~10 min, three player windows).

**Worth knowing:**
- The DM Helper's `sail` runs in the hidden Claude login, a player's roll lands in the table GM's window: a rolled test waits up
  to 4 seconds for its record (`recordFor` in sail-table.js). Any new owed-test engine needs the same.
- An NPC navigator's roll goes to the hidden login alone, or the players read the failure off the table.
- A Crew Test's sum is held for Fortune: 20 seconds after a failure, 10 when all went well, 0 when nobody has a point.
- A sheet's Move: `system.details.move.sail|oars|custom.crew` (not `minCrew`); an engine is `custom`.
- Dwarf ships' sheets leave out crew and ram: `DWARF_STEAM` in sail-table.js has them from the Dwarfs book.
- No Sailor or Officer of the book can serve a gun or sing: a ship that fires needs the party's Gunner, or hands signed on with
  the skill.
- Foundry calls every whispered roll `visible` in every window; tests.js hides the card. A PC test looks at what is drawn.
- `dm-kit/build-test/player-window.mjs` is a shared player's window for PC tests; `build-test/sailing/sea-lib.mjs` the sea's.
- A Sandbox check line that expects "Refused" needs its own `bad` in check.json.
- The book's item is "Sea Sickness"; "Seasickness" is a miracle. Guns' Qualities are in Up in Arms' tables.

**Fight fault found on the way (1ed3ca15, fight-settle.js):** a missed attack was settled and told twice (table rules 1d, failed
on two runs of two), since a miss is never `applied`. `settle()` now does each result once (`r.settled`); table rules 38/38. A
late "take it now" reproduces it in the cloud, but the PC run after the fix saw none, so what set it off there is NOT proved, nor
whether it ever reached a real table. If it matters: log when the guard stops a settling, and what called it.

Related: [[vehicles-b1-build]], [[token-update-traps]], [[build-queue]]
