---
name: sandbox-design
description: Test sandbox (designed 2026-11-19, brief READY TO BUILD): it takes over the tutorial; Dustin's 13 answers, the design's key points, what is still to do
metadata:
  type: project
  modified: 2026-11-19T04:56:55.077Z
---

Thread "Build a test sandbox for the game" (design on Fable). Brief, READY TO BUILD (Opus, on the PC, only when no
player is in the game): **`project-files/briefs/test-sandbox.md`** in the repo (main). NOT built yet.

**Dustin (2026-11-19):** "create a vertical slice sandbox that we can play in that contains a little bit of
everything that we can do in the game to test it"; "the tutorial instructions are getting in the way of stress
testing".

**Round 1 (his words; don't re-ask):**
1. NOT a third mode: "it's just an alternate series of maps". So the sandbox TAKES OVER the tutorial mode.
2. "the tutorial versions of our characters. delete the original tutorial map." No spare test characters.
3. No script: a hub plus a "test card" journal; the DM sets up one named test on request.
4. Plain out-of-character test orders from any player ("put six orcs here", "skip to payday", "reset").
5. Nothing reaches the campaign; the sandbox keeps its own state between nights until "reset".
6. A bug command saved to a findings file; "add instructions that clearly show in game this command" (Bug button
   on the panel, `/bug` in chat, first line of the test card, the DM says it once per sitting).
7. Yes to an automatic run-through of every tool, as a second, smaller build.

**Round 2 ("recommended" to all six):** delete both tutorial scenes with their NPCs and horses after a backup,
keep the lesson journal as a cheat sheet; the DM teaches only when asked; add a Lambert (Tutorial) copy and let
test orders change a copy's sheet (reset matches the real sheets again); six fixed maps; the test card list; a
stocked start (a hireling near payday, two offstage clocks, a debt, a promise, three NPC cards, a handout).

**Design points (Claude's, in the brief):** one "space" rule (scene flag `world.tutorial` = sandbox) shared by
the DM Helper, Scene Maker, module and bridge; internal names stay `tutorial`, people read "Sandbox"; sandbox
twins for every world-wide store ("DM Helper (Sandbox)" journal, `dm-kit\sandbox\` for SANDBOX.md, tests.md,
sandbox-log.md, npcs, handouts, findings); the campaign's date is parked and restored when the active scene
changes space; same model as the campaign DM. Hub = ready map `seven-rays-inn` (there is NO ready village map,
so the village street is a made map; Dustin was told).

**Neighbour:** thread "Fix DM rebuilding the tutorial map" changes map rebuilds and how the DM improvises tokens;
it was told to leave the tutorial map alone. The build must pull and re-read the DM guide first.

PR #1 (opened from the Claude Code UI for the draft) was merged by Dustin; later commits went straight to main.
Design thread RESOLVED 2026-11-19 with his OK ("ok" to resolving, and to the inn hub); a build thread on Opus was
asked for through the coordinator, to start once nobody is playing.

Related: [[workflow-rules-and-skills]], [[github-repo]], [[table-extras-design]], [[map-maker-design]]
