---
name: advantage-tokens-build
description: Advantage tokens #86 build: LIVE, PASSED 2026-12-14; what was built, checked, and still owed
metadata:
  type: project
---

Thread "Build advantage tokens" (Fable medium). Brief briefs/advantage-tokens.md, design [[advantage-tokens-design]].
**PASSED in Foundry 2026-12-14 (third PC run, 56 PASS, 0 FAIL), main fa4171c to 98e4aa0.** Dustin's "yes" to
push to main and test came on a card 12-13 8:15 PM ET.

**What is live:** blue chips over each token for each Advantage point (six or more: one chip with the number),
same size on big tokens, for everyone who can see the token; the count on the turn-order banner; a number a
player types (sheet, token HUD, roll dialog) is not written and they see one notice; rule code (the system's
setAdvantage/modifyAdvantage) and a GM's own hand edit stand; new DM line `> Do: advantage <token>, +1 | -1 | N`
(only in a fight, only a token in it; a first gain by the line is kept at that Round's end); world setting
"Advantage chips on the map" (off hides chips and banner counts; the stop and the line still work).
Files: malus-narrator advantage.js, advantage-engine.js; combat.js, do.js, fight.js; panel do_lines.py; PC test
dm-kit/build-test/advantage/test-advantage.mjs (own sandbox scene, bins what it makes).

**Found on the way (for other builds):**
- The DM guide sits at 148,995 of 149,000 bytes: the Advantage text was cut to the line and when to use it, and
  the Do-line table has NO advantage row. The next build that needs guide text must move text to a guide part.
- A page call over the debug port that returns a Foundry document dies with "Object reference chain is too
  long": end effect-only calls with `.then(() => null)`.
- `restart-bridge.mjs --check` now compares every panel .py (before, a changed do_lines.py with an unchanged
  bridge.py read as fresh and the bridge ran old Do lines).
- "updateSetting" did not reach a player's window for a world setting; use the setting's onChange.
- Seen in the PC runs, not this build's: each window reload posted a new "Today's Weather" chat card with
  different weather (five in 8 minutes). Told to Dustin; not triaged.

**Owed:** his own look at the chips at a sandbox night (picture from the test stayed on the PC:
%TEMP%\malus-advantage-test\advantage-chips.png); the future fight test #79 should add an "Advantage chips" look.

Related: [[build-queue]], [[engaged-status-build]], [[pc-step]]
