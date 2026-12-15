---
name: corruption-build
description: Corruption #92 as built and PASSED 2026-12-15: how it works, the seams, what its PC step found, what is owed
metadata:
  type: project
---

Thread "Build the Corruption rules" (Opus 5.5; Fable could not be switched to from the thread). Brief
`project-files/briefs/corruption.md`. LIVE, PASSED 2026-12-15 (main 8d2436b + test fix 772d447), on Dustin's
"Yes to all four" and "Yes, run them now" (Claude's own Gamemaster login, his window closed). PC step run 2: every
check passed (checks 0-9 of the brief), campaign untouched. Issue #92 closed as completed.

**How it works (don't re-derive):**
- `corruption-engine.js` (pure) + `corruption.js` (BUILD "corruption 2026-12-15", `globalThis.MalusCorruption`).
- `> Do: corruption <minor|moderate|major>, <endurance|cool>, <PC and PC|everyone>, <source>` (do.js, do_lines.py):
  giveTest per PC with `options: {corruption}` (asker `corruption`); the SYSTEM writes the points (its own
  handleCorruptionResult). Groups = world setting `malus-narrator.corruptionGroups` (last 12), written one at a
  time (a promise chain). One grouped line when the last lands (handler answers `{quiet: true}`); "so far" after
  60 s; a test dropped unrolled is seen through the `malusOwed` hook. `everyone` skips hidden tokens.
- Private whisper (alias "Corruption") on every count change, table window. Over the limit: `giveTest` Endurance
  with `options: {mutate: true}` (asker `corruption-mutate`); flags `world.corruptionTested` (count after the last
  mutate test) and `world.corruptionDue` (player away; opens on userConnected). The system's own `checkCorruption`
  is patched (`.malusGuard`) for PCs while a table window is in.
- Sheet line updates with `{skipCorruption, malusCorruption}` and answers through `afterSheet`.
- Fight's end: `preCreateChatMessage` drops "End Combat - Corruption" (seen dropped on the PC); blows touching a
  tainted token are kept on the combat's flag `world.malusContact`; the line `[Fight's end, ... Tainted:` (pages
  event `tainted`, part `guide/rules/tainted-fight.md`) suggests one Do line per strength. Nothing starts by code.
- tests.js gained: `options` in the context, a handler's `{quiet: true}`, the forced die in `openOwed`.

**Found on the PC (WFRP4e 10.1.2, Foundry v14):**
- A roll window submitted by script (`constructor.submit.call(app, null)`) can stay listed in
  `foundry.applications.instances` until the actor next changes: a test that rolls windows must roll the newest by
  its title and close it after (test-corruption.mjs `rollDialog(words)`); run 1 failed 13 checks on this alone.
- The gold button leaves "Challenging (+0)" out: "Roll Cool, Corruption (Moderate): the PC step".
- The Core Corruption trait's specification is the word "Corruption Strength" until set; the strength goes there.
- A failed test for mutation: the system posts its "Dissolution of Body and Mind" text with no speaker; #82's card
  line reads "Mutation: Gundrik: Gundrik: a mutation" (the name twice): cosmetic, not fixed.

**PC step:** `node dm-kit/build-test/corruption/test-corruption.mjs [--keep]` (port 9343). Stops before any test if
the copy's tests would open in a Gamemaster window. Sandbox check: the new line do-corruption green; its one red,
do-options, needs a Gamemaster window (not this build). Guide 128,205 of 136,000 bytes after the merge with magic.

**Owed (his eyes):** a real player's window with the test and the private line; a Dark Deal pressed at the limit;
his look at a sandbox night.
