---
name: boxed-in-build
description: Fix #134 (a token boxed in by painted furniture, "walled off"): LIVE, causes, change, traps
metadata:
  type: project
---

Thread "Fix map props boxing tokens into corners" (Opus 5.6, 12-25), from Dustin's "work on something". Issue #134.

**State: LIVE, PASSED 12-25 ET (main 27d1ad4b, test clean-up fix 4ed09929 + 9adc48dc, tested at b11e5f4c; his card "Yes, in its
turn" 00:37Z 12-26).** In Foundry: boxed-in test 14/14, placement test 29/29 with the sandbox rebuilt, pictures looked at.
#134 CLOSED. Nothing owed.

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
`test-placement.mjs` (rebuilds the sandbox; `--cleanup` before and after). Needs no Gamemaster window.

**Traps:**
- The engine's cells are a quarter square. A clearance under about 0.18 of a square lets a slanted wall slip between two
  cells, so a tight search must test the line against the wall (`inTheWay`).
- "Sandbox setup" build counts a piece as binned only IN the "Build bin" folder. The disease tests (#94) only renamed and
  flagged theirs; 13 stopped the rebuild. Fixed: `dm-kit/build-test/disease-and-healing/bin-sick.mjs` bins what a run left.
- On the PC dm-kit is a link to J:, so a script that asks "was I run alone?" must compare real paths (`fs.realpathSync`
  on both sides), else it ends without a word. The cloud does not show it.

Related: [[token-stacking-build]], [[turn-sheet-engaged-build]], [[build-queue]], [[pc-step]]
