# Handoff: test sandbox, Build 1 (work in progress)

From the PC build thread "Build the test sandbox", 2026-11-19 about 01:10 local. Stopped mid-build because Dustin
moved all work to the repo ("move all work to the repo", 2026-11-19 06:01 UTC): a cloud thread takes over the code,
a PC step only pulls, deploys and tests. The brief is `test-sandbox.md` beside this file; every decision there stands.

Status: **code half written, nothing built in Foundry yet, no sandbox scene or copy exists.** The old tutorial
(two scenes, NPCs, horses, "Tutorial setup" macro, `dm-kit/tutorial/TUTORIAL.md`) is still in place and untouched.

## What is in this commit

All of it untested in Foundry unless the line says otherwise. The panel tests pass (157, incl. the new
`dm-kit/panel/test_sandbox.py`).

- **Bridge** (`dm-kit/panel/bridge.py`): `SANDBOX_PROMPT` (points at `sandbox/SANDBOX.md`, keeps Rule Zero, tells
  the DM to pass `space: "sandbox"` on every DM Helper, Scene Maker and DM Tools call); `TUTORIAL_MODEL` gone, one
  `DM_MODEL`; the clock line in both modes; the sandbox's own NPC cards (`NPCS_SANDBOX` over `sandbox\npcs`,
  `/people?mode=tutorial`); handouts from `sandbox\handouts` served at `/handouts` with ids `sandbox-<id>` and
  folders "Sandbox handouts" / "Sandbox recaps" (status split per mode); scribe notes on for the sandbox
  (`scribe_modes` in `local-config.json` and `local_model.py` defaults); `POST /bug` (finding with time, reporter,
  mode, scene, the newest action log's name, line count and last 10 fact lines, never chat or whispers; numbered
  across files in `sandbox\findings\<date>.md`; no DM turn); tool errors in sandbox mode saved as findings by
  code (`_tool_errors`); `POST /sandbox-reset` (cards, handouts, `sandbox-log.md` back to `sandbox\start`,
  keeping its "Tests tried" section). `observe` keeps the active scene for findings.
- **Narrator module** (live on the PC through the link after F5):
  - new `space.js`: the space rule, and the date parking (campaign time parked on "DM Helper" as
    `dmHelperParked {t, at, weather}`, the sandbox's on "DM Helper (Sandbox)" as `sandboxTime`; state-based
    `reconcile()` on active-scene change and 4 s after load; `MalusSpace.jumping` keeps upkeep silent).
    Weather: saves and restores the `calendaria.currentWeather` setting (null in Malus today).
  - new `bug.js`: `/bug <text>` (core chat hook and Chat Commander), `MalusBug.report`, private "Bug saved (#n)".
  - `panel.js`: "Talk to the DM: Sandbox", "Let's begin the sandbox.", Bug button (hover "Report something that
    went wrong") next to Rules, Private works in the sandbox, relay allows `/bug` (reporter from the socket),
    OOC alias "The DM (Sandbox)".
  - `watch.js` reads watches from both helper journals and marks each fired on its own; `say(line, mode)`;
    heartbeat sends the active scene. `upkeep.js` runs the day engine for the active scene's space only, passes
    `space`, never during a date jump. `whispers.js` sends whispers to the DM of the writer's scene.
    `options.js` works in the sandbox. `people.js` keeps "People you've met (Sandbox)" too. `health.js` reports
    the parking; `check_malus.py` has a "Campaign date" row (red when parked with a campaign scene active).
  - NOT done: making "Sandbox: ..." threat clocks (Global Progress Clocks) private while a campaign scene is
    active (in `space.js` reconcile, via `globalThis.clockDatabase.update({id, private})`).
- **DM Helper** (`dm-kit/foundry/dm-helper.js`; this copy IS deployed to the world folder already, by hand):
  `space` arg, else the active scene's; journal "DM Helper (Sandbox)"; "Party ledger (Sandbox)", "Places you
  know (Sandbox)", "Party notes (Sandbox)" in journal folder "Sandbox"; the PCs are the copies in the sandbox;
  hirelings built in the sandbox go in Actors > Sandbox flagged `world.sandbox`; scenes found only in the
  space (`notHere` says why); `pass` and `tick` refuse when the world clock belongs to the other space.
  **Tested live** from the Claude login: `status`, `who-has` in both spaces, `pass` refused in the wrong space.
- **Scene Maker** (`dm-kit/foundry/scene-maker.js`, NOT deployed yet): `space` arg; folders "Sandbox places",
  "Sandbox cast", journey/town maps in scene folder "Sandbox", journal "Places you've been (Sandbox)"; every
  scene it makes in the sandbox gets `flags.world.tutorial` (`marked()` on all four `Scene.create`); `party()`
  maps to the copies; place/scene lookups, `places`, journeys and towns only in the space; `cast` never reuses a
  campaign NPC in the sandbox and flags its imports `world.sandbox`; it passes `space` on to the DM Helper.
- **Sandbox setup engine** (`dm-kit/foundry/sandbox.js`, never run): actions build, reset (`only` for "Restore
  <PC>"), mark, status. Build deletes everything flagged as the sandbox's plus the old tutorial (keeps the lesson
  journal, moved to Journal > Sandbox), makes the copies (party.js, plus `also: [...]` remembered on the
  helper journal), the six maps through the Scene Maker, the hub's people (linked actors from Core "Human",
  unchanged), horses and a hidden Giant Rat (unlinked), the locked store room door, a darkness source in the
  store room, the notice board prop and its pin, the stocked start through the DM Helper, the threat clock,
  the test card; then snapshots everything reset needs (scene flag `sandboxStart`, actor flag
  `sandboxStartSheet`, helper flag `sandboxStart`, `sandboxStartTime`).
- **Data**: `dm-kit/sandbox/start/start.json` (names, maps, hub positions, hireling, two offstage clocks, debt and
  promise, threat clock, watches), `start/npcs/*.md` (3 cards: two met, one not), `start/handouts/notice.json`,
  `start/sandbox-log.md`; working copies in `dm-kit/sandbox/{npcs,handouts,sandbox-log.md}`;
  `dm-kit/sandbox/test-card.json` (the R2-5 list with ids).

## What is left, in order

1. **Wiring** (repo only): a loader macro `foundry-macros/sandbox-setup.js` like `foundry-macros/dm-helper.js`
   (loads `worlds/<world>/dm-helper/sandbox.js`), a `macros.json` entry "Sandbox setup" (folder "Sandbox"), and
   "Tutorial setup" retired (out of `macros.json`, file removed; delete it in Foundry after the deploy).
   `tools/deploy-map.json`: add `sandbox.js` to the dm-kit/foundry copy list, and a new copy entry
   `dm-kit/sandbox` -> `...\worlds\malus\dm-helper\sandbox` with `start/start.json` and `test-card.json` (the
   engine reads `dm-helper/sandbox/start.json` and `dm-helper/sandbox/test-card.json`; flatten the start file
   or change the path in `sandbox.js`). Remove the `tutorial-v3` entry. (Another thread has an uncommitted change
   in `deploy-map.json` on the PC: pull first.)
2. **Fix before the first run** (known rough spots in `sandbox.js`):
   - `startTime()`: the "back to the 1st of the month" loop is wrong; Calendaria's `dateToTimestamp` here took
     `{year: 2512, month: 1, day: 3, hour: 9}` and gave "2 Nachhexen" (month 0-based, day off by one). Find the
     first Marktag of Pflugzeit with `CALENDARIA.api.dayOfWeek` / `timestampToDate`, and check the result.
   - `restoreHelper()` unsets then updates the same flags; simplify to one `update` with `-=` keys.
   - The darkness light: check the v14 field for a darkness source (`config.negative` or the newer one).
   - Item Piles on a linked actor's token: check the shop opens and the stock is on the actor.
   - Hub positions in `start.json` are read off the picture (6144x3456, grid 128, padding 0.25, so scene
     offset 1536, 896): look with `get-scene-image` and move what is off. Store room doors: walls
     `MiFph5Vh84DFph4g` (west) and `nNQaqNpVFMqSJ4PF` (south) on the pack scene.
   - The hidden rat's watch is `near` by token name "Giant Rat".
3. **DM instructions**: `dm-kit/sandbox/SANDBOX.md` (under 8 KB, brief section 7; until it exists, a bridge
   restart sends the tutorial conversation to a missing file), `dm-kit/sandbox/tests.md` (one entry per
   test-card id: set-up, calls, what to check), the CLAUDE.md section "The tutorial is separate" -> "The sandbox
   is separate" (the map-rebuild thread also edits that guide), then `git rm` `dm-kit/tutorial/`,
   `dm-kit/foundry/build-tutorial.js`, `draw-tutorial-*.py`, `fa-fetch-tutorial.py`, `tutorial-dress.js`,
   `foundry-assets/world-maps/tutorial-v3/`; "tutorial" -> "sandbox" in README.md and the repo CLAUDE.md;
   `dm-kit/handouts/README.md` and `npcs/README.md` a line each on the sandbox's own folders.
4. **PC step** (pull, deploy, test; nobody playing): run `Sandbox setup {action: "build", also: ["Lambert
   Georgroch"]}` (Lambert has no owner, so party.js does not find him), look at every map, then the brief's
   checks 1 to 10. Move `Data\worlds\malus\maps\tutorial-v3` into the backup folder after the build.

## PC state when this thread stopped

- World backup before any change: `%LOCALAPPDATA%\FoundryVTT\Backups\pre-sandbox-2026-11-19` (Foundry closed when
  it was taken). Nothing in the world was changed by this thread.
- Foundry was started by this thread (00:28 local) on Malus and is still running, with the hidden Claude login.
- The sync job's PAUSE file was removed when this thread stopped.
- Live through the links (after F5 / a bridge restart): the narrator module and bridge changes above.
  `dm-helper.js` copy deployed: while a tutorial scene is ACTIVE, DM Helper calls default to the sandbox space.
- World facts found: users Gamemaster (Dustin's GM), Dustin (Player) (Gundrik), Sable (Miri), Claude;
  "PC played from the GM login" = Gundrik Gimlisnev; Lambert Georgroch has no owner; campaign world time
  -321552000 (12 Brauzeit 2512, 08:00); Calendaria weekdays Wellentag..Festag, payday Bezahltag; `game.time.set`
  exists (v14.370).
