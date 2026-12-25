---
name: boxed-in-build
description: Fix #134 (a token boxed in by painted furniture, "walled off"): causes, change, PC test owed
metadata:
  type: project
---

Thread "Fix map props boxing tokens into corners" (Opus 5.6, 12-25), from Dustin's "work on something". Issue #134.

**State: CODED 12-25 on branch claude/project-thread-h2ksup, NOT on main.** Cloud checks passed (2,631 script tests), two code
reviews done and their findings fixed. PC test on his yes, in its turn after river boats #131 B3.

**Causes (proved on the real inn, the hub's map seven-rays-inn):**
1. Wrong marks: the west bedroom's bed took in the bearskin rug, the smithy's ramp was marked as furniture (all 40
   squares of the smithy had no way out).
2. `route` in placement.js wanted 0.2 of a square clear of furniture and 0.3 of walls everywhere, so a gap a person fits was shut.
3. Placing people never asked whether the square had a way out.
4. The refusal said "walled off" whatever was in the way.

**What changed:** `route` tries the roomy way, then a squeezing one (a gap of 0.45 of a square is always enough); it is
checked against the walls and furniture themselves, not only cells. `inNook`: nobody is put in ground under 10 squares
that furniture closes off while the room has open floor, unless that spot was named or is where the role works. A
refusal names the door, person, furniture or water, or says "too narrow for it". Marks put right on the inn, the river
barge (day and night) and the keep. `tools/marks/try-marks.mjs` prints CUT lines for ground the marks close off.

**Judged right, leave alone:** cut-off ground on rapids-wreck, stream-crossing, river-ambush (banks), docks (the ship has no
gangplank drawn), big-inn's strip behind the gate roof, the keep behind its shut gates, the barge's deckhouse (no door drawn).

**PC test:** `node dm-kit/build-test/token-placement/test-boxed-in.mjs` (sandbox only, bins its own scene), then
`test-placement.mjs` once more. Needs no Gamemaster window. The brief's section: "Boxed in (#134)" in token-placement.md.

**Trap:** the engine's cells are a quarter square. A clearance under about 0.18 of a square lets a slanted wall slip
between two cells, so a tight search must test the line against the wall (`inTheWay`).

Related: [[token-stacking-build]], [[turn-sheet-engaged-build]], [[build-queue]], [[pc-step]]
