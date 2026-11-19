---
name: sandbox-design
description: Test sandbox (designed 2026-11-19; Build 1 BUILT in Foundry; PASSED its PC step at abe0604): it takes over the tutorial; Dustin's 13 answers, key points, status
metadata:
  type: project
  modified: 2026-11-19T04:56:55.077Z
---

Thread "Build a test sandbox for the game" (design on Fable). Brief: **`project-files/briefs/test-sandbox.md`**.
**Build 1 (2026-11-19):** started on the PC (8db21cb), finished in the cloud (thread "Finish the test sandbox in
the repo"): code, SANDBOX.md, tests.md, macro "Sandbox setup" (old "Tutorial setup" retired), old tutorial files
removed. PC step: `project-files/briefs/handoff-test-sandbox.md` (test script `dm-kit/build-test/sandbox/test-sandbox.mjs` before/build/check; build with `also: ["Lambert Georgroch"]`,
he has no owner). Hub "The Old Toll Inn" (seven-rays-inn); start date first Marktag of Pflugzeit 2512, 09:00.

**Dustin (2026-11-19):** "create a vertical slice sandbox that we can play in that contains a little bit of
everything that we can do in the game to test it".

**Round 1 (his words; don't re-ask):**
1. NOT a third mode: "it's just an alternate series of maps". So the sandbox TAKES OVER the tutorial mode.
2. "the tutorial versions of our characters. delete the original tutorial map." No spare test characters.
3. No script: a hub plus a "test card" journal; the DM sets up one named test on request.
4. Plain out-of-character test orders from any player ("put six orcs here", "skip to payday", "reset").
5. Nothing reaches the campaign; the sandbox keeps its own state between nights until "reset".
6. A bug command saved to a findings file; "add instructions that clearly show in game this command" (Bug button
   on the panel, `/bug` in chat, first line of the test card, the DM says it once per sitting).
7. Yes to an automatic run-through of every tool, as a second, smaller build.

**Round 2 ("recommended" to all six):** delete both tutorial scenes, NPCs and horses after a backup,
keep the lesson journal as a cheat sheet; the DM teaches only when asked; add a Lambert (Tutorial) copy and let
test orders change a copy's sheet (reset matches the real sheets again); six fixed maps; the test card list; a
stocked start (a hireling near payday, two offstage clocks, a debt, a promise, three NPC cards, a handout).

**Design points (Claude's, in the brief):** one "space" rule (scene flag `world.tutorial` = sandbox) shared by
the DM Helper, Scene Maker, module and bridge; internal names stay `tutorial`, people read "Sandbox"; sandbox
twins for every world-wide store ("DM Helper (Sandbox)" journal, `dm-kit\sandbox\` for SANDBOX.md, tests.md,
sandbox-log.md, npcs, handouts, findings); the campaign's date is parked and restored when the active scene
changes space; same model as the campaign DM. Hub = ready map `seven-rays-inn` (there is NO ready village map,
so the village street is a made map; Dustin was told).

Design thread RESOLVED 2026-11-19 with his OK ("ok" to resolving, and to the inn hub).

**PC step 1 (09e2a85):** built, check 37/38, reset HUNG. Fixes c2bf20a: a macro args key that is a JS reserved word
(`with`) is a SyntaxError in Macro.execute (now `bring`); re-made items ran WFRP4e "immediate" scripts awaiting an
ItemDialog nobody answers on the hidden login (reset now edits sheets in place, makes missing items without creation
scripts, 20 s limit); date jumps answer Simple Weather's forecast prompt No. Horses stay at the rails. Open finding: DM Helper `hire` template
trappings likely never added when the hidden login makes a hireling (unanswered "Choices" dialogs).
**PC step 2 (c2bf20a) deleted real actors** (the PCs, an NPC, the item pile: all outside a folder, matched by a
"Tutorial folder" test after that folder was gone); restored from backup. Fix af43db2: a build deletes ONLY
sandbox-flagged documents, stops if one is a party PC or player-owned; the test script dry-runs first.
**PC step PASSED at abe0604** (check 49/50, test bug fixed 78565a5). v14: a Tile's x/y is its centre (confirmed).

Related: [[workflow-rules-and-skills]], [[github-repo]], [[table-extras-design]], [[map-maker-design]]
