---
name: sandbox-design
description: Test sandbox (Build 1 PASSED at abe0604, 2026-11-19): takes over the tutorial; Dustin's 13 answers, key points, status, copy-owner gap
metadata:
  type: project
  modified: 2026-11-19T04:56:55.077Z
---

Thread "Build a test sandbox for the game". Brief: **`project-files/briefs/test-sandbox.md`**.
**Build 1 (2026-11-19):** started on the PC (8db21cb), finished in the cloud (thread "Finish the test sandbox in
the repo"): code, SANDBOX.md, tests.md, macro "Sandbox setup" (old "Tutorial setup" retired), old tutorial files
removed. PC step: `project-files/briefs/handoff-test-sandbox.md` (`dm-kit/build-test/sandbox/test-sandbox.mjs`
before/build/check; build with `also: ["Lambert Georgroch"]`, he had no owner then). Hub "The Old Toll Inn" (seven-rays-inn); start date first Marktag of Pflugzeit 2512, 09:00.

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
7. Yes to an automatic run-through of every tool (Build 2).

**Round 2 ("recommended" to all six):** delete tutorial scenes, NPCs, horses after a backup, keep the
lesson journal; the DM teaches only when asked; add a Lambert (Tutorial) copy and let
test orders change a copy's sheet (reset matches the real sheets again); six fixed maps; the test card list; a
stocked start (a hireling near payday, two offstage clocks, a debt, a promise, three NPC cards, a handout).

**Design points (Claude's, in the brief):** one "space" rule (scene flag `world.tutorial` = sandbox) shared by
the DM Helper, Scene Maker, module and bridge; internal names stay `tutorial`, people read "Sandbox"; sandbox
twins for each world-wide store ("DM Helper (Sandbox)" journal, `dm-kit\sandbox\`); the campaign's date is parked and restored when the active scene
changes space; Hub = ready map `seven-rays-inn` (no ready village map: the street is made; Dustin told).

Design thread RESOLVED 2026-11-19 (his "ok", inn hub too).

**PC step 1 (09e2a85):** built, check 37/38, reset HUNG. Fixes c2bf20a: a macro args key that is a JS reserved word
(`with`) is a SyntaxError in Macro.execute (now `bring`); re-made items ran WFRP4e "immediate" scripts awaiting an
ItemDialog nobody answers on the hidden login (reset now edits sheets in place, makes missing items without creation
scripts, 20 s limit); date jumps answer Simple Weather No. Horses stay. Open finding: DM Helper `hire` template
trappings likely never added when the hidden login makes a hireling (unanswered "Choices" dialogs).
**PC step 2 (c2bf20a) deleted real actors** (a folder test matched undefined===undefined); restored from backup. Fix af43db2: a build deletes ONLY
sandbox-flagged documents, stops if one is a party PC or player-owned; the test script dry-runs first.
**PC step PASSED at abe0604** (check 49/50; test bug fixed 78565a5). v14 Tile x/y = centre (confirmed).
**Gaps (2026-11-20, thread "Fix Lambert seeing nothing"):** makeCopy() copies owners only at build/reset, so Lambert (Tutorial) missed Riki (Dustin set Owner by hand); map-catalogue.json has seven-rays-inn `indoor: true` despite its yard, so no daylight (daylight set on, limit 0.25). Repo fixes owed.

Related: [[workflow-rules-and-skills]], [[github-repo]], [[table-extras-design]], [[map-maker-design]]

**Issues (2026-11-21, thread "Open issues for the queued builds"):** Build 2, the "Sandbox check" run-through, is #36 (its "after build 1 has been played once" was met by the sandbox night of 2026-11-20); the three gaps (copies' owners, the inn's daylight, the hire template's trappings) are #37. Neither is in the build queue: Dustin places them. Still open from the old index line: a crash check (no detail recorded).

**Lambert blind again (2026-11-27, thread "Fix Lambert going blind again"):** cause was NOT Blinded or token sight: the rebuilt sandbox inn had no global light (indoor ready maps got none), and Lambert is the only PC without Night Vision (basic sight range 0; Gundrik and Miri darkvision 20). Fix 8c573ca: scene-maker.js `daylit(rec)` gives every ready map above ground daylight (max 0.25 darkness); crypt, sewers, cult-temple marked `underground`. Read-only diagnostic `dm-kit/build-test/pc-sight/look.mjs`; PC check `dm-kit/build-test/pc-sight/daylight.mjs` (reopens the hub quietly). PC step owed: a game was on at 00:31Z 11-27. This closes the inn-daylight gap of #37. NIGHT SIGHT HOUSE RULING (Dustin 11-27, "yes" via coordinator, replacing his card pick "a few yards"; "not just humans"): without Night Vision, any species or NPC, you see as far as the land allows by moon or stars, dimly, with the book's darkness costs (p. 161); Night Vision clear to 20 yd a level and +20 yd a level to lights (DM in words); total darkness needs a light. Built a88e69e (DAYLIGHT_MAX 0.9, global light above ground at every hour; darkness 1 only lamps), in dm-kit/CLAUDE.md Lights section and table-rules.md. Night Vision needs faint light (Dustin "yes" 11-27): total-dark.js sets token sight 0 on darkness-1 maps with no global light (fb692b3). Moonlit openings in the map builder (rare cave holes, windows; "most of them probably wouldnt") filed as #78, not queued.

#78 MOONLIT OPENINGS (Dustin 11-27 "start it"): BUILT and pushed 5f28a6f; rare openings to the sky in made underground maps (mouth of a natural cave always), Night Vision gets its sight back inside any light's reach on a total-dark map. PC step owed after the four-small-fixes thread: dm-kit/build-test/pc-sight/daylight.mjs, look.mjs, then reload the GM windows and openings.mjs (--cleanup bins its test cave after Dustin looks).
#78 + daylight + total dark PC step PASSED 11-27 at 8fbbf82 (daylight.mjs, openings.mjs all PASS; look.mjs only SUSPECT on test scene "zz Travel test inn"). Test cave "zz Moonlit cave test" left for Dustin to look at; bin it with openings.mjs --cleanup on his OK.
