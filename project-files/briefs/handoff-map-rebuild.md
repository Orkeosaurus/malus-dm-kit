# Handoff: the DM can rebuild any map

Status: DONE. Code in the cloud (32f1c70, thread "Finish the map rebuild in the repo"); PC step PASSED 2026-11-19 on 96d68b4
Thread: "Fix the DM's tutorial map rebuild" (2026-11-18/19, Opus build). Handed off because Dustin moved
all work to the repo (2026-11-19: "move all work to the repo"); the PC only pulls, deploys and tests.

## What Dustin asked

1. The DM told him it couldn't rebuild the tutorial map. Fix it. Then: "he should be able to rebuild ANY map".
2. "when you start the tutorial have it describe the scene, what we will learn to do, etc"
3. "its hallucinating tokens like a crowd around the ewell", then "i mean it can add in tokens and descriptions
   it wants", "its not black and white", "it should be roleplaying".

## What was found

- **Rebuild.** Nothing was broken in Foundry. The DM (session cf4a9a37, 04:14 to 04:15 UTC on 2026-11-19)
  refused twice because `dm-kit/tutorial/TUTORIAL.md` said "A full rebuild is the 'Tutorial setup' macro,
  which the main Claude runs". The DM has every foundry-mcp tool (bridge.py `--allowedTools mcp__foundry-mcp`),
  so it could have run the macro. And no tool could rebuild any other map: the Scene Maker had no such action.
- **Crowd.** Session ad4484b8, 04:27 to 04:32 UTC. The DM read TUTORIAL.md's "a crowd round the well" and
  lesson 2's farmer, and described both, but the map has no crowd or farmer tokens; Nils's token stands by the
  stalls east of the well (about [33, 19] yards), and the "1. The crowd" map note sits by the watch house in the
  west (about [9, 9] yards). When Dustin said he saw no crowd, the DM said the crowd was "only in my description"
  and that tokens "would just clutter the square", then said Nils was at the crowd marker (he isn't). Dustin's
  clarification: the DM may add tokens and descriptions as it roleplays; the trouble is words and map disagreeing.

## Done and pushed

- `7090154` TUTORIAL.md: a new **Opening** (narrated scene of the market, what the tutorial is, the eleven
  lessons as a `> ` list, how to play, the Rules button, then lesson 1) and **Reset and rebuild** (the DM resets,
  rebuilds a map with the Scene Maker, and may run "Tutorial setup" itself after a yes, since it replaces the
  practice copies). The sandbox build is folding TUTORIAL.md into `dm-kit/sandbox/SANDBOX.md`; carry the Opening
  over there in spirit (scene, what they'll learn, how to play), not word for word.
- `47c5d53` `dm-kit/foundry/scene-maker.js`: action `rebuild {scene?, party?: "start", keep?, undo?, full?}`.
  Parses (checked with Node as an async function body). Not deployed and not tested in Foundry: Foundry was closed.
- World backup before any change: `%LOCALAPPDATA%\FoundryVTT\Backups\malus-world\malus-2026-11-18_232513-before-map-rebuild`.
  Nothing in the world was changed by this thread.

## Decisions made in the code (keep unless Dustin says otherwise)

- A map's **start** is a JSON copy of the scene at `Data/worlds/<world>/scene-starts/<scene id>.json` (in the world
  folder, so Start Malus backs it up; never in the repo). Order of sources: kept start, else the compendium the
  scene came from (`_stats.compendiumSource` or `core.sourceId`, keeping the scene's own grid), else its builder
  macro (`flags.world.builder {macro, rebuilds}`, or the old tutorial's `world.tutorial` flag) only with
  `full: true` after a yes, since a builder may rebuild more than the map. With none, it says how to `keep`.
- A rebuild **saves the map as it is** to `<id>.before.json` first (if that save fails, nothing is deleted), then
  deletes the scene and creates it again from the start with `keepId`, so the id, journal links and DM Helper
  records still match. Foundry's server deletes the scene's fog and combats with it (checked in
  `dist/database/documents/scene.mjs`: `Combat._onDeleteScenes`, `FogExploration._onDeleteScenes`), so the fog starts
  fresh and a rebuild is **refused while a fight runs** on the map. If the create fails it puts the old map back.
- **Stays as it is now:** players' tokens (actor type character or player-owned) stay where they are, unless
  `party: "start"` (players asked to start the map over) puts those that were on the start back; the scene's name,
  folder, owners and flags; a Scene Maker place's lighting for the hour; a journey or town map's pins and party marker.
- Non-player tokens go back to their start; ones added since are taken off (listed); start tokens whose actor was
  deleted are left out (listed). Linked NPCs keep their sheets; the answer lists hurt ones so the DM can heal them.
- `undo: true` swaps the map back to the before copy (and again to redo). `keep: true` saves the map now as its start.
- `findScene` respects the sandbox build's spaces (`inSpace`, guarded with `typeof` so the file runs without it).

## Left to do

1. **Auto-keep starts when the Scene Maker makes a map.** `keepQuiet(scene, why)` exists but is not called yet,
   because those lines were being edited by the sandbox build. Call it: in `open` right after `made = true`
   (before the party is placed), in `make` after `makePlace` makes a new place, in `build` after `buildPlace` makes
   a new place (only when no place of that name existed before the call), and in `journey` and `town` after
   `makeMapScene` (`made = true`). Builders such as the sandbox's setup should also keep starts for every scene they
   make (`execute-macro Scene Maker {action: "rebuild", op: "keep", scene, space}`) and flag their scenes
   `world.builder {macro, rebuilds}`.
2. **Seed starts for scenes that exist now** (PC step, Foundry open, no players on): every campaign scene not yet
   played on: Night of Blood 1 to 4 (unchanged since the book restore at 2026-11-17 10:50 by the action log) and
   the Enemy in Shadows, fan-map, Core and Middenheim scenes (0 tokens each). `rebuild {scene, keep: true,
   space: "campaign"}` for each, or one loop in a throwaway macro. The sandbox's scenes are the sandbox build's.
3. **Test in Foundry** (no players on): make a throwaway copy of a fan map; keep its start; move and delete walls,
   open a door, add a light, cast a hidden NPC and move a PC token; rebuild: map back, cast NPC gone, PC token where
   it was, same scene id, fog reset, active scene re-activated. Then `party: "start"`, `undo: true` twice, a fight
   running (refused), a scene with no start and no source (refused with the keep hint), a journey map (pins and
   marker survive). Delete the throwaway scene afterwards with Dustin's OK. Then deploy (`tools\deploy.ps1`).
4. **DM kit CLAUDE.md** (Scene Maker section): add the row and the rules below, and change "It never deletes
   anything" to "It never deletes anything except what `rebuild` replaces (kept for `undo`)".
   - Row: `rebuild {scene?, party?, keep?, undo?, full?}` | Puts any map back as it started (walls, doors, lights,
     props, NPC tokens; fresh fog), in play, when a player or Dustin asks. Players' tokens stay where they are;
     `party: "start"` only when they asked to start the map over. `undo: true` brings back the map as it was.
     A map with no kept start answers how to keep one; `full: true` (a builder macro) only after a yes, as it can
     rebuild more than the map.
5. **Words and map agree** (DM kit CLAUDE.md, beside "Nobody goes on a map unless the story has already put them
   there", and in SANDBOX.md). Suggested text: "Roleplay freely: describing people is how you establish them
   (Dustin, 2026-11-18: 'it can add in tokens and descriptions it wants... it should be roleplaying'). When your
   words put people where the players could point at them (a crowd round the well, a farmer haggling, a guard at
   the gate), `cast` them in the same reply at that spot, visible (`hidden: false`, `side: "neutral"`), with a
   `label` (a crowd is three to six Core "Human" tokens labelled "Market crowd"; `at: {near: "Nils"}` puts them
   round someone). Before you say where someone stands, read `where` and describe the spot their token is on.
   Never tell players that people are 'only in the description': add the tokens or change the words."
   The sandbox's own market setup should agree with its text (either crowd tokens round Nils, or no crowd in the
   wording), and the "1. The crowd" note should sit where Nils is.
6. **Project memory**: one line in MEMORY.md and a section in `map-maker-design.md`: rebuild exists, where starts
   live, the decisions above, and Dustin's "words and map agree" clarification.

## Done in the cloud (2026-11-19, thread "Finish the map rebuild in the repo")

Commit `32f1c70` does steps 1, 4 and 5 above, plus:
- `rebuild {op: "list"}` says how each scene of the space would be rebuilt (kept start, compendium, builder only,
  cannot yet); `keep: true, scenes: [names or ids]` keeps several at once.
- A rebuild keeps the DM Helper's watch areas (Regions flagged `dmHelperWatchRegion`) as they are now.
- A Scene Maker copy (flag `sceneMaker.place`) is never rebuilt from its raw pack: that would bring back the module's
  pins and tokens and drop the copy's fixes. Old places with no kept start answer with the keep hint.
- TUTORIAL.md: the opening's crowd and lesson 2's farmer are cast round Nils. SANDBOX.md (sandbox thread) already
  carries "Words and map agree" and points at CLAUDE.md "Rebuild a map", which now exists.
- Checked in the cloud only: the file parses as the loader runs it, and a Node stand-in for Foundry ran keep,
  rebuild, `party: "start"`, undo twice, a fight refused, a failed create put back, a scene with no start refused,
  journey pins and marker kept, the compendium guard, list and multi-keep. Not yet run in Foundry.

## PC step for this build (docs/agents/pc-step.md, with these as step 4)

No player logged in, Foundry up with Malus, the hidden Claude login up.
1. `node tools/game-on.mjs` prints `off`.
2. `powershell -NoProfile -ExecutionPolicy Bypass -File tools/sync-to-repo.ps1 -Commit -Push` ends `Status green`
   and `git log --oneline -5` shows `32f1c70` (or later). If it says `Paused`, the sandbox build holds the sync:
   report it and stop.
3. `powershell -NoProfile -ExecutionPolicy Bypass -File tools/deploy.ps1 -Check` prints `clean` (else deploy, then
   check again). `scene-maker.js` must be the new one in `Data\worlds\malus\dm-helper`.
4. Back up the world (a dated copy as Start Malus makes, workflow rule 4).
5. `node dm-kit/build-test/map-rebuild/test-rebuild.mjs` ends `ALL CHECKS PASSED`. It makes throwaway scenes named
   "zz Rebuild test ..." in the campaign space (a fan-map copy, a town map, a cave, a room, a bare scene), activates
   the test map for a moment (Dustin's Gamemaster window follows it) and puts the active scene back. It tests open,
   town, make and build keeping starts; rebuild putting walls, the door, lights and NPC tokens back; a cast NPC
   taken off; the PC token left where it was; the same id; the scene active again; fresh fog; `party: "start"`;
   undo twice; a fight refusing; a scene with no start refusing; a town map's pin and marker kept; `op: "list"`.
   Report every FAIL line with its text. The journey action is not run (it would reuse the campaign's own Journey
   scene); it shares the town's code path.
6. With Dustin's OK only (given 2026-11-19): `node dm-kit/build-test/map-rebuild/test-rebuild.mjs --cleanup` deletes
   the scenes the test made (flag `world.rebuildTest`) after running again, then removes their start files.
   `node dm-kit/build-test/map-rebuild/test-rebuild.mjs --sweep` runs no checks and only removes start files of
   "zz Rebuild test" scenes that no longer exist (Foundry cannot delete a file, so Node does it on the PC).
7. Seed the starts (step 2 above): `node dm-kit/build-test/map-rebuild/seed-starts.mjs` lists the campaign scenes
   with no kept start that the Scene Maker did not make, with their token count and last change. If none was played
   on since it was set up (Night of Blood unchanged since the book restore, 2026-11-17 10:50; the module scenes
   with 0 tokens), `node dm-kit/build-test/map-rebuild/seed-starts.mjs --keep`. A scene that was played on stays
   out: report it, and the DM keeps it when it is as it should begin. The tutorial's two scenes are left alone
   (the sandbox replaces them; their rebuild is "Tutorial setup" after a yes).
8. Report to the thread: the commit tested and each line of steps 5 and 7.

## PC step result (2026-11-19, thread "Test the map rebuild on the PC")

PASSED on commit 96d68b4: test-rebuild.mjs 24 pass, 0 fail, on the crypt map. Sync green, deploy clean (9 macros,
0 drift). World backed up first: `Backups\malus-world\malus-2026-11-19_012051-before-rebuild-test`. seed-starts.mjs
kept 99 campaign scenes (Night of Blood checked against the backups first: not played on). It also kept the default
"Foundry Virtual Tabletop" landing scene (harmless). Dustin chose "Yes, delete them" (06:21 UTC) for the five
"zz Rebuild test" scenes; they were still in place after the test, so `test-rebuild.mjs --cleanup` deletes them.
Cleanup (06:33): all ten "zz Rebuild test" scenes deleted over two runs, 101 scenes left; the rerun had one false
FAIL (`op: "list"` shows at most 40 kept names, so the test map was in "+63 more") and 12 start files were left behind.
Fixed in the test script (no game file changed): the list check reads the kept count instead, and `--cleanup` and
`--sweep` remove the test scenes' start files. Left for the PC: `test-rebuild.mjs --sweep` once.
Later, when scene-maker.js's rebuild section is next touched: drop builderOf's `world.tutorial` fallback to
"Tutorial setup" (the sandbox build retires that macro; the fallback is guarded and harmless meanwhile).

## Out of scope

Deleting the old tutorial scenes (the sandbox thread plans it; never while players are on). The DM's other
tutorial behaviour that night (roleplaying a joke, calling a test without saying what it was for).

## Note for the PC

The sync job is paused by `%LOCALAPPDATA%\MalusRepoSync\PAUSE` (this thread made one at 23:25; it was removed and
made again by 00:16, so the sandbox build holds it now). Whoever finishes last on the PC deletes it.
