---
name: difficulty-opposed-size
description: Test difficulty (Core p. 153), Combat Difficulty (p. 161), Opposed Tests, Size (pp. 162, 341) and doubles on every test (p. 152, ON 11-28) in the DM's rules; found, changed, tested
metadata:
  type: project
  modified: 2026-12-02T00:05:05.956Z
---

Dustin 2026-11-28 pasted the Difficulty Table, then asked about size, the combat table, the gatekeeper's
difficulty, opposed tests, criticals and fumbles. Thread "Check the DM picks test difficulty right".

**Found:** gold buttons use the system's difficulty keys; `testDefaultDifficulty` off, so a sheet roll
defaults to Challenging. The gatekeeper never sets difficulty; the roll desk only tells. The book has no
non-combat default (p. 153 example: normal tracking Average); Challenging is the fight default (p. 158) and
for an unmarked Opposed Test. The digest's Combat Difficulty rows were wrong (cover, groups); fight code
and foundry-auto-modifiers.md were right. Size: the system adds every to-hit and defence modifier when the
target is targeted (fight lines always target); NOT automated: Opposed Strength by Size. System opposed
tie: higher target number, full tie to the defender.

**Changed and PASSED on the PC 2026-11-28** (c11226f, 6a1ce12, cf7339c): "You set the difficulty" (judge
by the task, never Challenging by habit, the reason said in the story, never as a part of the test line,
since panel.js reads "hard ..." as the difficulty); an "Opposed Tests" bullet (both failed still has a
winner, tie to the higher skill, Size in Opposed Strength); no roll brief for an Opposed Test; digest and
Foundry digest fixed; sandbox card "size" line.

**Doubles on every test ON** (Dustin's card pick, 2026-11-28, "Yes, the book's optional rule"; don't
re-ask): table-rules.md, CLAUDE.md Core loop; world setting `wfrp4e.criticalsFumblesOnAllTests` switched
ON by `dm-kit/build-test/difficulty/crits-all-tests.mjs` (backup malus-20261128-103100; `--undo` off);
offers.js doubleOf + panel.js describe add "Critical!"/"Fumble!" (154631c). PASSED except the live
describe line on the hidden login (ran old module files): owed, `crits-all-tests.mjs --check` after its
next reload.

**Rolls the DM did not call (Dustin 11-28: "gatekeeper is probably going to have to help set difficulty or ask
the dm"; answered: the gatekeeper already sends every in-character line to the DM, Haiku never sees the scene).**
Gap: a sheet roll before the DM asks (Foundry sets Challenging) or a difficulty changed in the roll window. Pushed
9961693 (12-02): DM rule "A roll you did not call" (judge it; same die read at the DM's difficulty on a `> Read at
<difficulty>: ...` line, target and SL move by the difference; never a reroll; nothing fits: unused, ask what the PC
does); offers.js READ_AT + panel.js guessTests make no button from such a reply; players' guide line. Sandbox
roll desk already answers unasked rolls with Table help. PC step 12-02: file checks and DM turns h, i, j PASSED
(Foundry was shut). OWED at the next Start Malus (no player in): sync's macro deploy was "Deploy owed", then
`reload-gm.mjs --if-stale`, `crits-all-tests.mjs --check`, `players-guide/test-guide.mjs`.

**Build test:** `node dm-kit/build-test/difficulty/test-difficulty.mjs` (`--no-turn` cloud; DM turns a-j,
`--only <letter>`); all ten passed. Don't rerun needlessly.

Related: [[assistance-rule]], [[failed-tests-no-prone]], [[deathblow-shooting-into-melee]], [[pc-step]]
