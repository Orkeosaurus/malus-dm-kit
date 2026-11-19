# Handoff: test sandbox, Build 1 (built and tested in Foundry, 2026-11-19)

From the PC build thread "Build the test sandbox", 2026-11-19 about 01:10 local. Stopped mid-build because Dustin
moved all work to the repo ("move all work to the repo", 2026-11-19 06:01 UTC): a cloud thread takes over the code,
a PC step only pulls, deploys and tests. The brief is `test-sandbox.md` beside this file; every decision there stands.

Status (2026-11-19, cloud thread "Finish the test sandbox in the repo"): **built in Foundry by the first PC step
(09e2a85): check 37 of 38, the reset hung; fixes pushed, waiting on the PC step to run build, check and reset
again.** The fixes: the open call's `with` key (a reserved word as a macro parameter) is now `bring`; the build's
output check counts "failed" lines; a sheet is put back in place and only missing items are made, without their
creation scripts (the hang was a WFRP4e item dialog nobody answers on the hidden Claude login), with a 20 s limit
on each step; the date jump answers the weather module's "Overwrite existing forecasts?" prompt No and holds its
weather cards; the notice board stands against the inn's east wall; the store room's back door is locked. The
first run left the sandbox half reset (its date and two zz test files); the next reset puts that right.

**Second PC step (c2bf20a) deleted real actors.** The build's cleanup also took "actors in the Tutorial folder";
the first build had removed that folder, so `x.folder?.id === tutActorFolder?.id` was `undefined === undefined`
and matched every actor outside a folder: the three real PCs, a campaign NPC and the default item pile (none had
a sandbox flag). They were put back from the world backup with their own ids. Fixed in the commit after c2bf20a:
a build deletes only documents with a sandbox flag (`sandboxLeftovers` in sandbox.js, tested by
`tools/test/sandbox-cleanup.test.mjs`), stops before any change if a flagged actor is a party PC or one a player
owns or plays (a copy, owned by its player, is the exception), names what sits in a sandbox folder unflagged
instead of deleting it, and has a dry run (`build {dry: true}`). The test script's build step does that dry run
first and stops if it would delete an actor from the before record, then checks every such actor is still there.

**PC step passed (abe0604, 2026-11-19 about 09:45 UTC):** build clean (the dry run touched only sandbox
documents, all 160 actors outside the sandbox kept, no warnings); by eye both horses in the pen's open middle, the
party by the inn door, the hireling clear of them, nothing overlapping; check 49 of 50, the one FAIL a test bug
(the board's drawn place read from a v14 Tile placeable's own x,y, which are 0,0; its bounds 4378,2182,128,384 are
2 px from start.json), fixed in 78565a5; reset clean. 78565a5 also moves anyone viewing a sandbox scene to a
campaign scene before a build deletes the old ones (a window looking at a deleted scene went black). Still open:
the crash check (needs the Claude login to be the table GM), Dustin's first sitting (below), and Dustin's GM window
once went black during the check's scene switches (cause not found; F5 brings it back).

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

## Done in the cloud (thread "Finish the test sandbox in the repo", after 8db21cb)

The old "what is left" list, items 1 to 3, all done:

- **Wiring.** Macro "Sandbox setup" (`foundry-macros/sandbox-setup.js`, id `9C6S9bYC6WBuAxS0`, folder "Sandbox")
  in `macros.json`; "Tutorial setup" (`rRNP3wD8JEiPzuGq`) out of the list and its file gone. `deploy-map.json`:
  `sandbox.js` with the DM Helper files; `dm-kit/sandbox/start/start.json` and `dm-kit/sandbox/test-card.json` to
  `Data\worlds\malus\dm-helper\sandbox\` (the paths `sandbox.js` reads); the `tutorial-v3` entry gone.
  `tools/deploy.ps1` makes a missing destination folder for an entry marked `"make": true` (here `dm-helper\sandbox`).
- **Engine fixes** (`dm-kit/foundry/sandbox.js`): the start date walks the calendar day by day with
  `timestampToDate`, so Calendaria's own month and day numbering cannot shift it (checked against a mock Imperial
  calendar with three numbering conventions: always "Marktag, 8 Pflugzeit 2512, 09:00", the first Marktag);
  the start date is on "DM Helper (Sandbox)" before the hub goes active, so the table GM's window (which may not
  be the one running the macro) can park the campaign date; the old helper journal cannot come back after the
  deletes; the helper reset drops every record and puts the start's back (two updates, no unset loop); the dark
  store room is `config: {negative: true, dim, bright}` (no luminosity), guarded, with a warning if this Foundry
  has no darkness sources; every fixed map's start is kept for the Scene Maker's `rebuild` after the hub is
  dressed; a build makes the campaign scene that was active before the active scene again (the campaign date
  comes back with it); `withNames` is every copy (the Scene Maker skips doubles).
- **Threat clocks** (`space.js`): "Sandbox: ..." clocks are made private while a campaign scene is active and
  shown again in the sandbox (only the ones it hid; ids on the sandbox helper as `sandboxHidClocks`).
- **DM instructions:** `dm-kit/sandbox/SANDBOX.md` (7.7 KB), `dm-kit/sandbox/tests.md` (one entry per test card
  id), the DM guide's "The sandbox is separate"; `dm-kit/tutorial/`, `build-tutorial.js`, `draw-tutorial-*.py`,
  `tutorial-dress.js`, `foundry-macros/tutorial-setup.js` and `foundry-assets/world-maps/tutorial-v3/` removed.
  Kept on purpose: `fa-fetch-tutorial.py` (the fetch list for the Forgotten Adventures art the Scene Maker's props
  use). README, `handouts/README.md`, `npcs/README.md` say sandbox.
- **Tests:** the 157 panel tests pass, plus three on the kit files (`test_sandbox.py` `KitFiles`). The Foundry test
  for the PC step: `dm-kit/build-test/sandbox/test-sandbox.mjs` (before, build, check).

## PC step for this build (docs/agents/pc-step.md, with these as step 4)

Nobody playing. Best with Dustin's own Gamemaster window logged out (or reloaded with F5 after step 2): the
date switch runs in the table GM's window, and the crash check needs the hidden Claude login to be that window.

1. `node tools/game-on.mjs` prints `off`.
2. `powershell -NoProfile -ExecutionPolicy Bypass -File tools/sync-to-repo.ps1 -Commit -Push` ends `Status green`
   and `git log --oneline -8` shows this build's commits ("Sandbox build 1: ..."). `Paused`: another build holds
   the sync; report and stop.
3. `powershell -NoProfile -ExecutionPolicy Bypass -File tools/deploy.ps1` (Foundry up, the hidden Claude login on),
   then `... deploy.ps1 -Check`. Expect `made folder ...\dm-helper\sandbox`, `sandbox.js`, `start.json` and
   `test-card.json` copied, and "Sandbox setup" created. Until step 6 the check also names "Tutorial setup" as a
   world macro in neither list: expected.
4. Restart the DM bridge so it runs the current `bridge.py` (sandbox prompt, `/bug`, `/sandbox-reset`): stop the
   python process listening on port 30777, then `powershell -NoProfile -ExecutionPolicy Bypass -File
   dm-kit/panel/start-malus.ps1`, which also makes the dated world backup (workflow rule 4). Check that
   `http://127.0.0.1:30777/` answers.
5. `node dm-kit/build-test/sandbox/test-sandbox.mjs before` (reloads the Claude login, records the campaign and
   every actor outside the sandbox). Run it again after any restore from a backup, so the record is current.
6. `node dm-kit/build-test/sandbox/test-sandbox.mjs build --also "Lambert Georgroch"` (Lambert has no owner, so
   the party is not found without it; the build remembers him). It deletes the retired "Tutorial setup" macro
   first, then does a dry run (`STOPPED before the build` if it would delete any actor from the before record:
   report it, change nothing), then builds: the old tutorial scenes, NPCs and horses out, the lesson journal kept, the copies, six maps,
   the hub's people, the stocked start, the test card. Report its whole output; any `WARNING` is a FAIL.
7. Look at each fixed map with foundry-mcp `get-scene-image` (the hub "The Old Toll Inn", "Kettleford",
   "The Drip Cave", "The Old Hold", "The High Road", the Journey map). On the hub: the innkeeper, smith and pedlar
   standing where those trades would be, two horses in the stalls, the hidden rat and the darkness inside the store
   room, the locked door being the store room's, the notice board by the taproom, the two hirelings. A position
   that is off is a fix to `start.json` in the cloud (pixels on the map's picture: 6144x3456, scene offset 1536,
   896), then a rebuild. A made map that came out poor: say which and why.
8. `node dm-kit/build-test/sandbox/test-sandbox.mjs check` ends `all checks passed`. It covers brief checks 1
   (nothing leaks, against the before record), 2 (the crash heal, when the Claude login is the table GM), 3 and 4
   (sandbox scenes and places, blind both ways), part of 8 (`POST /bug` to the findings file) and 9, and a reset.
   It makes one sandbox place, "zz Sandbox test place"; `--cleanup` deletes it (it is the sandbox's own).
9. Move `%LOCALAPPDATA%\FoundryVTT\Data\worlds\malus\maps\tutorial-v3` into `%LOCALAPPDATA%\FoundryVTT\Backups\pre-sandbox-2026-11-19`
   (move, never delete). Then `deploy.ps1 -Check` is clean.
10. Report to the cloud thread: the commit tested, the build output, every line of step 8, and what step 7 showed.

Left for Dustin's first sitting (brief checks 5, 6, 7, 8 by hand, 10): a player login beside the GM window; test
orders ("put six goblins by the gate", "set my Wounds to 2", "skip to payday", "make it night and raining",
"reset"), "run the chase test", a private whisper both ways, the options note, an NPC card, scribe notes, a recap
in "Sandbox recaps", a handout to one copy's player, the Bug button and `/bug` from a player login, and ten minutes
on the hub with the voice on. Build 2 (the "Sandbox check" run-through) comes after that sitting.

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
