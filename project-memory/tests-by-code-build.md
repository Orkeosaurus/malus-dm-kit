---
name: tests-by-code-build
description: Tests by code #90 Build 1 as built and passed 2026-12-14: the engine's seam, what the PC step found, what is owed
metadata:
  type: project
---

Thread "Build tests by code Build 1" (Fable medium). Brief `project-files/briefs/tests-by-code.md`. PASSED 2026-12-14
(11:10 PM ET 12-13), main 08d4ae5 to 051a411, on Dustin's "ok" to go on main. Build 2 (against, extended, notice,
NPC rule windows) not started.

**What is live:** `malus-narrator/tests-engine.js` (pure) and `tests.js` (BUILD "tests-by-code 2026-12-14d",
`globalThis.MalusTests`). Seam for the builds on top (#91, #92, #93, #94): `giveTest(actor, spec)` ->
`{state: rolled|owed|away|refused}`; spec `{skill|characteristic|extended|target, difficulty, modifier, why, asker,
scope, hidden, turn}`; `onResult(asker, fn)` registers a rule's handler BY NAME (survives a reload; runs once in the
table GM's window; a string it returns rides on the DM's line); `owed()`, `owedFor(actor)`, `dropOwed(q)`,
`rollNPC(actor, spec)`, `windowOf`, `playerAway`, `isEngineTest`. Result `{roll, target, sl, ok, outcome, title}`.
Scope `combat:<id>` is dropped at that fight's end. Owed list = world setting `malus-narrator.owedTests`; Fortune
session = `malus-narrator.fortuneSession`. DM Helper `roll`, `> Do: owed drop <PC>[, <test>]`, the `Owed: ...` line
in status, guide part `guide/helper/tests.md` (guide stayed at 148,990 bytes).

**Found in the PC step (five passes; all but one were the test script):**
- Foundry 14 shows ANY whispered roll to every login as a covered "private roll" card (`ChatMessage#visible` is true
  for a roll). A hidden roll therefore flags its card (`flags.malus-narrator.hiddenRoll`) and every other window takes
  the element out of its chat log, also the cards already drawn before "ready" (the chat log renders before the
  module's ready hook). The document itself still reaches every client: numbers are not readable in the UI only.
- Gundrik's sandbox copy counts as played from the Gamemaster window whenever that window is in: it is never "away",
  and an owed test for it opens in Dustin's own window. A test's "away" copy must be another PC's.
- A page reload of the hidden login wipes fight-lib's `window.__ft`: `inPage(install)` again after `reloadClaude()`.
- WFRP4e 10.1.2 keeps no maximum Fortune (`status.fortune.max` absent): maximum = Fate + times Luck was taken.
- The gold button reads "Roll Cool, Average (+20), Fear 2: ..." (difficulty included).
- A Fortune reroll of an already rolled owed test reaches the DM as an ordinary roll turn (Build 1).

**PC step:** `node dm-kit/build-test/tests-by-code/test-tests.mjs` (62 checks; needs the bridge restarted and GM
windows reloaded; logs the copy's player in from a headless Edge), plus round-end test and the Sandbox check (170
green, new lines dh-roll, do-owed-drop).

**Owed:** Dustin's own look at a sandbox night (test card lines owed-tests, npc-roll, fortune-reset); the first real
session-start ready check in the campaign (Fortune reset + the line on the closing prompt was seen only with a check
marked test, where the DM gets no prompt).

Related: [[automation-items-design]], [[build-queue]], [[pc-step]]
