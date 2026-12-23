---
name: engaged-status-build
description: Engaged status #85 Build 1: PASSED 12-14, how it is built, what the PC runs taught, what is still owed
metadata:
  type: project
---

Thread "Build engaged status Build 1" (Fable medium, swarm mode). Design and Dustin's answers: [[engaged-status-design]].
Brief `project-files/briefs/engaged-status.md` has "Choices made in the build (Build 1)" and what the PC runs showed.

**State: Build 1 LIVE, PASSED in Foundry 2026-12-14** (main 292b595 to fcd471a, brief marked 09871d4; Dustin's card
"Push to main and test now" 12-13 7:20 PM ET; fifth PC run: `test-engaged.mjs` 77 of 77, `test-table-rules.mjs` 37 of
37, sandbox copies, campaign PCs untouched). Build 2 (outnumbering, Swarm, Unstable) NOT started. An Engaged group is
in the future fight test #79.

**PC test:** `node dm-kit/build-test/engaged/test-engaged.mjs` (`--probe`, `--keep`, `--no-player`), then
`node dm-kit/build-test/fight-engine/test-table-rules.mjs`. Needs the GM windows reloaded, the hidden Claude login,
no player in, no music; opens a headless Edge player window on port 9342.

**How it is built (don't re-derive):**
- `malus-narrator/engaged.js` + pure helpers in `npc-rules.js`; record = Combat flag `world.malusEngaged`; the table
  GM's window puts the system's `engaged` status on and off from the record; setting `malus-narrator.engagedStatus`.
- Do lines `> Do: engaged <A> with <B>`, `> Do: not engaged <A>[ with <B>]`.
- fight.js: `shotBlocked` (no bow from a melee, Pistols fire), `closeShot` (a Pistol at its own opponent is opposed
  with a Melee skill), `afterSetup` (takes the system's -20 back for a lone opponent and a group shot, and
  `unsayEngaged` takes its line off the card's list).

**What the PC runs taught (Foundry v14 / WFRP4e 10.1.2, applies to other builds):**
- Foundry 14: a plain `token.update({x,y})` is a move that walls stop. Fight tests place tokens with `ft.place`
  (a move that ignores walls) and pick ground with `freeBlock(cols, rows)`, both in `build-test/fight-engine/fight-lib.mjs`.
- The stacking watcher (#106) steps a test NPC off a taken square: tests need free squares.
- The system's `engaged` status is `isCondition: true`, not numbered, posts no card. Its -20 for a ranged shot at a
  target with the status lands in `preData.options.engagedModifier`, `testModifier`, and the card's
  `context.breakdown.modifiersBreakdown` ("Target engaged in melee").
- A line's own options (e.g. `malusGroup`) are already in the test's options when the system makes the test.
- A bow rolled from an Engaged fighter's sheet with the dialog skipped: the system's error notification, an unrolled
  test handed back, no card, no throw.
- The bridge started from a PC step session kept running across five runs.

**Owed:** Dustin's own look at the icon and a refused bow shot at a sandbox night (#79 group).

**Build 2 (thread "Build engaged status Build 2"): LIVE, PASSED in Foundry 2026-12-18 ET (main 71c5db3 + b657bd7;
Dustin's card "Push to main and test now" 12-18 9:32 PM ET; first PC run: `test-engaged.mjs --b2` 44 of 44, the full
run 104 of 104, `test-table-rules.mjs` 37 of 37; sandbox copies, campaign PCs untouched). #85 closed.**
PC run showed: the card's list reads "Outnumbering 2 to 1 (+20 Modifier)"; Core's Swarm trait has scripts
woundCalc + dialog and Unstable only "Dead at 0 Wounds" (update): neither acts at a Round's end, so code does both.
Owed: Dustin's look at a sandbox night.
- Outnumbering by code from the Engaged pairs (`npc-rules.js outnumbering`, `engaged.js outnumberFor/outnumberedOf/
  roundEndMelee`): +20 / +40 on a melee test in `fight.js afterSetup` (mark `malusOutnumber`, a line on the card's
  list); the DM's `outnumbering 2 to 1` / `3 to 1` / `not outnumbered` (or old `+20 outnumbering ...`) replaces the
  count; no fight-line note (would break routine blows #88). Round end: -1 Advantage once, flag
  `world.malusOutnumbered` on the Combat for round-end.js's line. Reads the record, works with the icon setting off.
- Swarm 1 Wound per Swarm Engaged with, Unstable the Advantage difference, taken in `round-end.js meleeEnd`; code
  stands back when the creature's own trait item has an endRound script (check 25 prints what Core's carry).
- Guide: the fight-start parts have an 8,192-byte cap (8,186 now): only one short bullet fits; no Swarm line.
- PC test: `node dm-kit/build-test/engaged/test-engaged.mjs --b2` (checks 19 to 25 only), full run includes them.
  Unknown until the PC run: the exact format of the card's modifier list, and whether Core's traits act themselves.
