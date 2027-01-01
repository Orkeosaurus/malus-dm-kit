---
name: rules-slips-build
description: The rules audit's slips #153-#160, LIVE and PC-tested 1-1: Dustin's answers, what it does, test traps
metadata:
  type: project
---

Thread "Fix the rules slips from the audit" (Dustin 12-29 "swarm it"; PC test on his "unpause and swarm it", 1-1 2:52 AM ET).
**LIVE, PASSED 1-1 5:13 AM ET** (main 1fe29f37; only test scripts after it: 9d0b826c, 53ea59bb, 433ddc92). #153 to #160 closed.

**His answers (don't re-ask):**
- 12-29 11:19 PM ET, card: "No, Advantage goes on top": the book's -30/+60 limit (Core p. 162) holds difficulties, range,
  Conditions and the like; each Advantage still adds its +10 (p. 164) past it.
- 12-29 11:19 PM ET, card (#160): "Keep the Foundry copy": the two mount tests stay as code rolls them, Endurance for a
  neglected day and Perception to notice a fallen rider. The Up in Arms PDF (pp. 105, 108) prints Toughness and
  Initiative; not a slip, don't file it again.

**What it does:** a fleer hit, or anyone a blackpowder weapon is aimed at, tests Cool, a PC's own roll (#153, #154,
`fight-nerve.js`, `psych.js nerve`); a Point Blank shot can be dodged or parried (#155); the -30/+60 limit and "different
Conditions do not stack" hold on EVERY roll in every window, not only in fights (#156, #157, `limits.js` and
`limits-engine.js`, wrapping the system's TestWFRP.rollDices); Critical Deflection takes the AP first (#158); a Fumble
counts as an Astounding Failure (#159), so an untrained driver's Fumble is a Vehicle Mishap.
With the builds beside it: every one a Spread shot targets tests their nerve, hit or missed; a Whirlwind of Death offers no
Deflect; an Oops!'s -10 counts inside the -30.

**The PC test:** 14 tests, 900 checks passed and 12 failed, every one a slip in a test script; put right in the cloud, then 7
tests again with 248 passed and none failed, the Sandbox check among them. Cloud: 3,674 node and 2,591 panel tests.

**Traps for the next PC tests (all met here):**
- Advantage won by one check's blow adds +10 to the next roll: take it off first.
- A set die not thrown stays in that window and is thrown first by the next test (`MalusTests.forced`). A roll from the
  sheet throws none.
- `MalusSick.log.lines` keeps its last 40: find new lines by `at`, not by count.
- An NPC's own untrained Drive Test needs its die set, or a Fumble crashes the coach.
- In a player's window `token.x` is the drawn place while it slides; `token._source.x` is the true one. Wait for the slide.
- A melee `> Attack:` out of reach is refused (#197): stand the two side by side first.
- A sandbox copy may wear no armour: give it a Core Mail Coat and take it off after.

**Owed:** his own look, `project-files/playtest/sandbox-night.md`, stop 2. Seen, not looked into: on the hidden login in
test-effects.mjs, seven chat messages "failed to render ... (reading 'actor')" in the console; no check failed for it.

Related: [[rules-audit]], [[build-queue-history]]
