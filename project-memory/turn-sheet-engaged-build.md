---
name: turn-sheet-engaged-build
description: Fix #133 ("Engaged with: nobody" on turn sheets): causes, what changed, PC test owed
metadata:
  type: project
---

Thread "Fix "Engaged with: nobody" on turn sheets" (Opus 5.6, 12-25), from Dustin's "Swarm it" 12-25. Issue #133.

**State: LIVE 12-25 (main 05308be8; his card "Yes, in its turn" 21:34Z). PC run with NO Gamemaster window PASSED: turn sheet
19/19, engaged 104/104, table rules 38/38. Run WITH his Gamemaster window PASSED too, 19/19 (at 1e924593, river boats in it).
#133 CLOSED 12-25.** Nothing owed. Foundry's one-way wall test showed at 26 of the hub's 27 shut doors.

**Four causes, each reproduced by a cloud test before the fix:**
1. The sheet under a result was made before the blow was on the Engaged record (`settle` told a hook nobody waited for).
2. "In reach" on the sheet and Engaged were two measures (one empty square: "in reach" on one, not on the other).
3. A covered window reads a token's old, drawn place (`td.x`; the stored one is `td._source`).
4. Foundry's wall test answers one way: a wall on whose line the walk STARTS is left out, one it touches at its END counts.
   A fighter in a doorway was walled off from the foe beside it, or not, by who was asked (the 12-23 bandit fights).

**What changed:** `fight-settle.js`: the hook `malusMeleeResolved` carries `waits` (a listener pushes its promise), waited for
2 s at most, before the sheets are made; a Fortune reroll landing in that wait is settled after it (`r.asked`).
`npc-rules.js`: `yardsToReach` is the one measure (`inReach` is built on it; a token under one square counts as its square).
`npc.js`: places from `_source`; the wall test asks from each fighter to just past the middle.

**Tests:** cloud `tools/test/turn-sheet.test.mjs` on `tools/test/small-fight.mjs` (a small Foundry for a whole blow through
the real engine; reuse it for fight builds). PC: `node dm-kit/build-test/engaged/test-turn-sheet.mjs`, run TWICE, with a
Gamemaster window and without; first `node dm-kit/panel/claude-login.mjs` and `reload-gm.mjs --if-stale`; then
`test-engaged.mjs` and `fight-engine/test-table-rules.mjs`.

**Merge note:** the MAGI vote branch (vt5xi6) also changes the BUILD lines of `npc.js` and `fight.js`: a small conflict for
whoever merges second.

**The "walled off from there" bandit is another matter, NOT fixed, not filed:** the hub's west bedroom has a painted bed that
closes in one corner. The bandit stood in it and `placement.js` found no way out; the words blame a wall. Dustin to be asked.

Related: [[engaged-status-build]], [[token-update-traps]], [[fight-desk-start-build]], [[build-queue]], [[pc-step]]
