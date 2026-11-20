# Build brief: World CLI for a build's one-off world changes

Design thread: "Design using World CLI for world changes", 2026-11-19 (Fable). Build on Opus, in
the repo, then the PC step (workflow rules 1 and 8).
Status: **READY TO BUILD.** Both rounds are answered by Dustin, 2026-11-19. Nothing is installed.
The build installs a module and a tool on his PC, so it starts only on his word.

## Goal

Give a build one safe, checked way to make a one-off change to the Malus world (make or change
actors, journals, scenes, folders, who can see what, bring something in from a compendium), in
place of a hand-written script that runs page JavaScript through the hidden Claude login.

The tool is World CLI for Foundry VTT (github.com/DroiD16/fvtt-world-cli). It sits **beside**
Ninjo's Foundry MCP and the hidden Claude login. It replaces neither.

Why now: on 2026-11-19 a build deleted the real player characters (a folder test matched them once
the folder was gone; restored from backup). A typed command that can be rehearsed, a tool that
cannot delete, and a bin instead of a delete take that kind of mistake out of one-off changes.

**What it does not fix, said plainly.** World CLI's guards cover only its own commands. Our tools
(DM Helper, Scene Maker, Sandbox setup) are macros, and World CLI cannot see what a macro's code
deletes. The 2026-11-19 accident was inside macro code, so World CLI would not have caught it as
built. Macros keep their own guards (delete only flagged documents, dry run first, backup).

## Decisions (Dustin, 2026-11-19; do not re-ask)

Round 1, "recommended all":

1. **Its job.** One job only. A build's one-off world change is a list of World CLI commands in
   the repo; the PC step rehearses it, runs it and checks it. The live DM keeps the tools it has
   (Ninjo's MCP and the world macros). Deploy and build tests stay as they are.
2. **Deletes.** A build never deletes from the world. It moves the thing into a "Build bin" folder
   in Foundry, and the bin is emptied only on Dustin's word.
3. **Code and settings.** World CLI never runs macros and never changes settings. Both stay
   switched off. What needs code keeps going through the hidden Claude login.
4. **Which login.** The hidden Claude login, with the PC step giving the one-time pairing yes
   itself. Dustin's own screen is never touched.
5. **Allow-list.** One new rule in `.claude/settings.json`, for the runner
   `tools/world-change.mjs` only. This is his word for that change and for no other.
6. **Trial first.** After a world backup, a PC step installs the pinned version and runs a trial
   on sandbox things only. It stays only if the trial passes, and comes out if WFRP4e trips it.

Round 2, "recommended":

7. **Things inside other things** (a token, wall, door or light on a map, an item on a sheet, a
   page in a journal) have no folder, so no bin. A build may remove those through World CLI, after
   the runner saves a copy of the whole map, sheet or journal so it can be put back. Whole actors,
   scenes, journals and items only ever go to the bin.
8. **Player characters.** A world change touches Gundrik, Miri, Lambert or any sheet a player owns
   only when Dustin asked for that exact change. Otherwise the runner stops before it does
   anything. Sandbox copies are not covered.
9. **Map pictures and spoilers.** Dustin plays Gundrik, and a World CLI picture shows hidden tokens
   and secret doors. He is sent pictures of sandbox and test maps only. For campaign maps the PC
   step looks at the picture and reports in words, with no secrets.
10. **When it runs.** The runner starts World CLI's helper program for a change and shuts it
    afterwards, and refuses while a player is in. Nothing new runs during a game. The module stays
    enabled in the world.

How decision 2 is read (Dustin was told 2026-11-19 and did not widen it): it covers one-off world changes and new build code that removes
documents which were there before the run. A test script still cleans up what it made itself in
the same run, and the running tools keep their own rules (the sandbox deletes only what carries a
sandbox flag).

## What World CLI is (read from the published package 1.4.0 and its docs, 2026-11-19)

- **Parts.** A Node command line tool (`fvtt-world-cli`, short name `worldctl`, Node 20 or later),
  a local helper it calls the daemon (`fvtt-world-cli bridge serve`, listens on
  `ws://127.0.0.1:47833`, refuses anything but loopback, does not put itself in the background),
  and a Foundry module that holds "the bridge" in one paired GM browser. One browser holds the
  bridge at a time; a second gets `BRIDGE_BUSY`.
- **Versions.** npm `fvtt-world-cli` 1.4.0, published 2026-11-13, eight releases since 1.0.0 on
  2026-08-18, MIT, one author, 243 commits, 1 star. npm integrity
  `sha512-+ICcqu2ClDwrGRbGDI48CaDlEpNIsC8WpC74cNDIuaAfxpv4sgBPGoHwBiyKm2uwZuYcfIiKkJLgpbn8rVHqnQ==`.
  The tool and the module must be the same release or they refuse to connect.
- **Foundry.** The docs say v13 and v14, and v14 is written in (scene levels, placeable levels,
  no measured templates). The manifest's exact `compatibility` could not be read from the cloud.
  **The install reads it first and stops if it does not cover 14.370.**
- **WFRP4e.** Not named anywhere. It works on any system: `system` and `flags` data pass through
  and the system's own data model checks them. Untested on WFRP4e as far as we know. The trial is
  the proof.
- **Commands.** 356, of which 249 change something and 57 delete. Families: actor, item, journal,
  scene (139, down to tokens, walls, lights, regions, levels), folder, table, playlist, cards,
  combat, chat, macro, file, compendium (read and import only), user, setting, world (search,
  references, audit-files), canvas, system. `fvtt-world-cli commands --json` and
  `fvtt-world-cli schema <command> --json` work with nothing running, so the cloud can check a
  change against the real command shapes.
- **No code.** There is no way to run JavaScript. `macro.execute`, setting writes, user role and
  permission changes and macro-running region behaviours ship refused.
- **Permissions.** Every command is allow, approve or deny, set in the Command permissions window
  of the browser that holds the bridge, and kept in that browser's profile. The tool cannot write
  the module's own settings, so it cannot loosen itself. Approve puts a window in that GM browser
  and waits; no click by the deadline means the command does not run. Deny refuses even a dry run.
- **Rehearsal.** The global `--dry-run` runs the same checks and stops before writing. It cannot
  foresee what a system hook will do, and it reserves nothing.
- **Batches.** `fvtt-world-cli exec --stdin` takes one JSON request per line, runs them in order,
  `--stop-on-error` stops at the first failure. A batch is not a transaction.
- **Results.** JSON, `ok: true` with a result or `ok: false` with an error code. A write is read
  back and compared: when the stored value differs from the request (a system or hook changed it)
  the answer is `INTERNAL_ERROR` with the differing paths. Addresses are ids, never names.
- **Pictures.** `scene snapshot --out file.png` draws a scene from its documents (map, tiles,
  walls, lights, tokens, hidden ones too), no screen needed, changes nothing. On v14 it draws one
  level. `canvas capture` is the GM's own screen and is not used here.
- **Missing.** No undo, no backup, no log of what was done, no limit by folder or flag.
- **Its agent skill** (`foundry-world-editor`): `skill install` puts it at user level, where the
  DM and the rules clerk would load it, and the daemon rewrites unchanged copies at start.
  **Not installed.** `docs/agents/world-change.md` (below) is our own, shorter text.
- **Package check.** No install scripts, no outbound addresses in the bundle. `npm audit` names
  one advisory in its `zod` dependency (memory use on oversized input); the tool only listens to
  this PC, so it is noted and left.

## How the world is changed today (read from the repo, main e38df28)

| Route | What it is | Who uses it |
| --- | --- | --- |
| Ninjo's Foundry MCP (port 31415) | MCP tools, among them `execute-macro` | The live DM: reads, doors, lights, tokens, and every DM Helper and Scene Maker call |
| Hidden Claude login (headless Edge, debug port 9333, `tools/claude-login.mjs`) | Any JavaScript in a GM page | `tools/deploy.ps1` (loads macros), `tools/game-on.mjs`, `tools/premium-module.mjs`, the build tests in `dm-kit/build-test/` |
| World macros (DM Helper, Scene Maker, Sandbox setup, DM Tools, YouTube Music) | Our own code inside Foundry | Run through either route above |

A build's one-off world change is today a hand-written script on the second route. That is the
part World CLI takes over.

## Design

### Who uses which route, after this build

| Work | Route |
| --- | --- |
| The DM at the table | Ninjo's MCP and the world macros. Unchanged. |
| Loading macros, the game check, premium module import | Hidden Claude login. Unchanged. |
| Testing our own tools in Foundry | Build test scripts on the hidden Claude login. Unchanged. |
| **A build's one-off change to world data** | **A world change file, run by `tools/world-change.mjs` through World CLI.** |
| A one-off change that needs code (a setting, a macro run, a module switch) | A script on the hidden login, with a header line saying why World CLI could not do it. |
| Reading the world for a cloud thread (ids, what is there) | `tools/world-change.mjs read`, read-only. |

### The world change file

One JSON file per change, in `world-changes/` at the top of the repo (clone only, not a game
folder), named `<yyyy-mm-dd>-<build>-<what>.json`. The folder is the record World CLI lacks: every
one-off change to the world, dated, in git.

    {
      "build": "token-placement",
      "thread": "Fix where tokens land",
      "why": "Give the Seven Rays Inn its two missing door walls",
      "worldCli": "1.4.0",
      "pcs": [],
      "steps": [
        { "id": "inn", "read": "scene.get", "params": { "sceneId": { "$id": { "scene": "The Old Toll Inn" } } } },
        { "id": "door-a", "command": "scene.wall.create",
          "params": { "sceneId": { "$from": "inn.scene.id" }, "data": { "c": [1200, 800, 1300, 800], "door": 1 } } },
        { "id": "old-npc", "bin": { "actor": "Marthe Kolb (old)", "in": "Tutorial" } }
      ],
      "check": [
        { "read": "scene.wall.list", "params": { "sceneId": { "$from": "inn.scene.id" } }, "expect": { "count": 14 } }
      ]
    }

- `command` and `params` are a World CLI request as its schema gives it.
- `{"$id": {"<family>": "Exact name", "in": "Folder name"}}` is looked up by the runner and must
  match exactly one document. None or several stops the run before any write.
- `{"$from": "<step id>.<path>"}` takes a value from an earlier step's result.
- `bin`, `unbin` and `remove` are the runner's own verbs (below). There is no delete.
- `pcs` names the player-owned sheets the change may touch. A thread fills it only on Dustin's
  word for that change, and adds `"pcsWord"` with his words and the date (decision 8).
- A step that makes a document names it. If a document of that family with that exact name is
  already in that folder, the step counts as done and is skipped, so a second run after a fix
  makes nothing twice.

The exact field names are the build's to settle. What the brief fixes is: ids are never typed by
guesswork, a lookup must hit exactly one, nothing is made twice, and no delete exists.

### The runner, `tools/world-change.mjs`

One script, plain Node, the only thing that calls World CLI. Modes:

- `lint <file>`: needs no Foundry. Checks every step against the pinned command list and schemas
  and against the runner's own rules. Runs in the cloud before the push and in the unit tests.
- `read <command> <params-json>`: one read-only command. Refuses any command that changes things.
- `look <file>`: resolves every lookup, runs the file's reads, prints what the change would touch
  by name and id. Writes nothing.
- `rehearse <file>`: `look`, then each step as a World CLI dry run. A step that depends on a
  document an earlier step has yet to make is listed as "rehearsed when its turn comes".
- `run <file>`: the whole thing, in this order, stopping at the first thing that is not right:
  1. `lint`.
  2. Game check, the same answer as `tools/game-on.mjs`. Only `off` passes.
  3. Start the daemon, wait for the bridge. Then `system info`: the world is `malus`, the GM is
     `Claude`, the tool, daemon and module are all the pinned version.
  4. Policy check: the permissions the bridge reports equal `tools/world-cli/policy.json`.
  5. `rehearse`. The player character check (decision 8) is part of it.
  6. Backup: a dated copy of the world folder, and a "before" copy of every document the file
     touches (below).
  7. The steps, one at a time, each rehearsed again and then done, stop on error.
  8. The file's `check` reads.
  9. Stop the daemon. Print one report: each step, done, skipped or failed, with the exact error.
- `picture <scene name>`: a `scene snapshot` into the run folder, and the path.
- `bin-list`: what is in the Build bin, by type, with the build and date that put it there.
- `restore <run folder> [<step id>]`: puts back what a run changed, from its "before" copies.

The runner's own rules, checked in `lint` and again before each step:

- Allowed: reads, and create, update, clone, import-from-compendium and ownership.set for actors,
  items, journals, scenes and what sits on a scene, folders, tables, playlists and cards.
- Refused always: every delete command, `macro.*` writes (macros come from `macros.json` through
  deploy), `macro.execute`, `setting.set*`, every `user.*` write, `system.reload`, `canvas.*`,
  `file.*` writes, `chat.*`, `combat.*`, `game.pause`, `image.show`, `journal.show`,
  `scene.pull-users`, executable region behaviours.
- `remove` is the one way to an embedded delete, and only for the list in decision 7.

### The two locks

1. **The runner's list**, in the repo, where a change to it shows in a commit.
2. **The browser's policy**, in the hidden login's Edge profile, outside the repo. Set once at
   install to match `tools/world-cli/policy.json`: allow for what the runner allows plus the
   embedded deletes of decision 7, **deny for everything else**, top-level deletes included.
   Nothing is left on approve, because nobody sits at the hidden window to click. The runner
   compares the live policy with the file at every run and stops on any difference.

Said plainly: the hidden login still has its debug port, so a script could change the policy.
The locks stop mistakes. They are not a wall against someone who can push to the repo.

### The Build bin (decision 2)

`bin` on an actor, item, journal, scene, table, playlist or cards stack does this:

1. Save the "before" copy.
2. Make sure a folder "Build bin" of that type exists (Foundry folders are per type), flagged
   `flags.world.buildBin: true`.
3. One update: move it into that folder, rename it `(bin) <name>`, and write
   `flags.world.buildBin = { name, folder, by: <build>, at: <date> }`. A scene also gets
   `navigation: false`. The active scene is never binned: the run stops.

The rename keeps name lookups (the DM's, the tools') from finding a binned thing.
`rehearse` lists the stored references to it (`world.references`) and the tokens of a binned actor
that stand on scenes; the change file must say what happens to those tokens.

`unbin` puts the name, folder and navigation back from the flag.

Emptying the bin: not built. A thread sends Dustin `bin-list`; he deletes the folder's contents
himself in Foundry, or says to leave them.

### Removing embedded things (decision 7)

`remove` covers: tokens, walls, lights, sounds, notes, drawings, tiles and regions on a scene;
items and effects on an actor; pages of a journal; results of a table; sounds of a playlist.
Before it, the runner saves the whole parent (the scene with every placeable, the actor with its
items and effects, the journal with its pages). `restore` makes the removed things again from that
copy. They come back with **new ids**, and the report says so.

`rehearse` searches `dm-kit/` for each id a `remove` would take away. `dm-kit/foundry/
doors-and-lights.md` names doors and lights by id, so a hit there is printed as a warning and the
change must update that file in the same build.

### Player characters (decision 8)

Before any write, the runner reads each actor the file touches. A player character is what
`party.js` in the narrator module calls one: a character a player login owns, or one named in its
"PC played from the GM login" setting (read with `setting.get`). Ownership alone is not enough:
Lambert has no owner yet. If the actor is a player character, is not a sandbox copy
(`flags.world.tutorialCopy`), and its name is not in the file's `pcs`, the run stops before the
backup, having changed nothing. The same check covers a write on a linked token, since that
changes the actor. If the party cannot be read, the run stops.

### Backups and "before" copies

- Run folder: `C:\Users\daldr\FoundryMCP\world-change-runs\<file name>\<time>\`. Outside the repo
  (it can hold premium text), inside a folder threads may read.
- `before\`: one JSON per touched document, as `get` returns it with every include. This is the
  exact undo: `restore` patches back the fields a step changed, unbins, bins what a step made, and
  re-makes what a `remove` took.
- A dated copy of `Data\worlds\malus` into `Backups\malus-world-change\`, the way
  `start-malus.ps1` copies it (LOCK files skipped), newest five kept. It is taken while Foundry
  runs, so it is the belt, and the report calls it a live copy. Start Malus's own backups are
  left alone.
- `report.json`: the report, kept.

### The daemon (decision 10)

The runner starts `bridge serve` hidden, waits up to 60 seconds for the bridge, and ends it when
the run ends, pass or fail. If the hidden login does not connect by itself, the runner reloads the
hidden login's page (as the build tests already do) and waits again. No listener is left running,
and nothing is added to Start Malus.

### Install, pairing, pin (decisions 4 and 6)

`tools/world-cli/pin.json` holds the version, the npm integrity above, the module id, the manifest
and zip addresses and the zip's hash. An install script, run in the install PC step:

1. Reads the manifest. Stops unless its version is the pinned one and its compatibility covers
   Foundry 14.370.
2. Puts the tool in `C:\Users\daldr\FoundryMCP\world-cli\` (`npm install fvtt-world-cli@1.4.0
   --ignore-scripts`, a local install: nothing goes on the PATH, so the DM and the rules clerk
   never see it). This command is outside the allow-list and asks Dustin once.
3. Unpacks the module zip into Foundry's `Data\modules\`. Foundry has to be restarted to see a new
   module, so this step ends by asking Dustin to close Foundry and press Start Malus.
4. After the restart: world backup, then the module is enabled in Malus the way
   `premium-module.mjs` enables one (hidden login, reload).
5. Pairing: the script presses Pair in the hidden login with the label "Malus hidden Claude
   login", reads `auth pending`, checks origin `http://localhost:30000`, world `malus`, GM
   `Claude` and that label, then `auth approve <code> --yes`. Any other pending request is denied.
6. Sets the hidden login's policy from `policy.json` and reads it back.

Dustin's own Gamemaster window is never paired. He will see a small "World CLI" group in the left
tools; it does nothing unpaired.

Updates: none by themselves. A newer version is a small build on Dustin's word: new pin, both
halves, the trial again. If the module is updated from Foundry's own Update button, the two halves
stop matching, the runner stops at step 3 and says so, and nothing in the game is affected.

### Pictures (decision 9)

`picture` saves into the run folder. The PC step session opens the image and judges it. Only when
the scene carries the sandbox flag (`flags.world.tutorial`) or was made by the test itself does
the cloud thread fetch the file and attach it for Dustin. For any other scene the report is words:
what was checked and whether it passed, with no hidden thing named.

### Documents the build changes

- `CLAUDE.md`: the routes table above in short, the rule "a one-off world change is a world change
  file; a build never deletes from the world, it bins", `world-changes/` in the file table.
- `docs/agents/pc-step.md`: step 4 gains "run the build's world change files with
  `node tools/world-change.mjs run <file>`" and the picture rule.
- `docs/agents/world-change.md`: new. How to write a change file, the verbs, the rules, how to
  read ids with `read`. Written for a cloud thread that has never seen World CLI.
- `.claude/settings.json`: two lines, `PowerShell(node tools/world-change.mjs *)` and
  `Bash(node tools/world-change.mjs *)` (decision 5). Nothing else in that file changes.
- `README.md`, "Setting up the PC again": the install, the pairing, the policy.
- `CONTEXT.md`: "world change file", "Build bin", "the runner".

## Out of scope

- Moving the live DM, deploy, the game check, the premium module import or any build test onto
  World CLI.
- Running macros or changing settings through it, ever (decision 3).
- Emptying the Build bin by script.
- Uploading files through it (art and audio stay out of the repo and go the ways they go now).
- Pairing Dustin's own Gamemaster window, and anything that needs a click in Foundry.
- World CLI's own agent skill.
- Teaching the running tools to skip binned documents. If the trial shows one listing a binned
  thing, that is a finding for its own small fix.
- A Check Malus line for World CLI. Later, if wanted.
- A line in the project instructions. After the trial passes, the design thread proposes the
  wording to Dustin.

## What it touches

New: `tools/world-change.mjs`, `tools/world-cli/` (`pin.json`, `policy.json`, the pinned command
list and schemas dumped from 1.4.0, the install script), `tools/test/world-change.test.mjs`,
`world-changes/` (with the trial's files), `docs/agents/world-change.md`,
`dm-kit/build-test/world-cli/` (the trial script).
Changed: `CLAUDE.md`, `docs/agents/pc-step.md`, `.claude/settings.json`, `README.md`, `CONTEXT.md`.
On the PC, outside the repo: `C:\Users\daldr\FoundryMCP\world-cli\`, the module folder in
`Data\modules\`, `%APPDATA%\fvtt-world-cli\` (its credentials), the run and backup folders.
In the world: the module enabled, "Build bin" folders when first used, and what the trial makes,
all of it sandbox-flagged or binned.

It stays out of every file another running build is changing. `tools/` is a game folder, so the
push goes live within 15 minutes: push when the PC step can follow.

## Builds

One build, two PC steps.

1. **In the cloud:** the runner with `lint`, the unit tests against a fake daemon, the pin and
   policy files, the install and trial scripts, the documents. The allow-list lines go in with
   this push.
2. **PC step A, install:** steps 1 to 3 above. Ends waiting for Dustin to restart Foundry.
3. **PC step B, trial:** steps 4 to 6, then the trial below.

If the trial fails on something a cloud fix can mend, it goes back to the cloud. If it fails on
World CLI itself or on WFRP4e, the build takes it out: module disabled, pairing revoked, the
module and tool folders moved aside to `C:\Users\daldr\FoundryMCP\removed\` (moved, not deleted),
the allow-list lines and the documents reverted, and the finding written to project memory.

## How to check it worked

In the cloud, before the push:

- `node --test tools/test/*.test.mjs`. The new tests, with a fake daemon: `lint` refuses every
  delete, `macro.execute`, a setting write and an unknown command; a lookup with no hit and with
  two hits stops before any write; `$from` carries an id; a step whose document exists is skipped;
  a player-owned actor not in `pcs` stops the run and a sandbox copy does not; `bin` and `unbin`
  expand to the right updates; a `remove` saves the parent first; a failing step stops the run
  and the report names what ran; `read` refuses a changing command; game `on` and `unknown` stop
  the run.
- Every trial change file passes `lint`. `node --check` on each script, a parse of each JSON file.

On the PC, no player in, the world backed up. Everything the trial makes goes in a folder
"World CLI trial" and carries the sandbox's own flag (`flags.world.sandbox` on actors and
journals, `flags.world.tutorial` on scenes), so a sandbox build may clear it. Each check gets a
written pass or fail.

1. **Fit.** The manifest covers Foundry 14.370 and is the pinned version.
2. **Connect.** The headless hidden login pairs and holds the bridge. `system info` shows world
   `malus`, Foundry 14, system `wfrp4e` 10.1.2, GM `Claude`. The daemon started by the runner is
   found without a click, twice in a row.
3. **Locks.** The live policy equals `policy.json`. `actor.delete`, `macro.execute` and
   `setting.set` are refused, as dry runs too.
4. **Dustin's window.** His Gamemaster window loads with no new error, is not paired, and plays
   as before.
5. **WFRP4e reads.** A sandbox copy with its items; a journal with its pages; the index of a
   `wfrp4e-core` pack.
6. **WFRP4e writes,** each one recorded as clean, false alarm (`INTERNAL_ERROR` although the
   read-back is right) or hung:
   - make an NPC with characteristics;
   - give it a plain trapping, a weapon, an armour piece, a skill and a talent, both from data and
     with `actor.item.import-from-compendium` from `wfrp4e-core`. This is where the sandbox build
     hung on 2026-11-19 (item creation scripts open a dialog nobody answers on the hidden login);
   - change a number on its sheet (wounds) and a text field;
   - make a journal with a page whose text holds an `&`;
   - clone a sandbox scene, then put a token of the NPC, a wall and a light on the clone;
   - set a journal's default ownership to Observer.
7. **Bin.** Bin the NPC, see it renamed in "Build bin", check the DM Helper's `status` does not
   list it, unbin it.
8. **Remove and restore.** Remove the token and the wall, then `restore`; they are back, with new
   ids, and the report says so.
9. **Picture.** `picture` of the clone gives an image the PC step session can open, with the token,
   wall and light on it.
10. **Stopping.** A change file with a wrong step in the middle stops there and names what ran.
    The mended file, run again, makes nothing twice.
11. **Player guard.** A change file that would rename Gundrik stops before the backup, and so
    does one for Lambert (no owner, in the party). Nothing about either has changed. The same
    edit on a "(Tutorial)" copy goes through.
12. **Nothing else moved.** The ids of every actor, item, journal and scene outside "World CLI
    trial" and "Build bin" are the same set after the trial as before it, and none was modified
    since the trial began.
13. **The five allow-listed commands and the new one** ran without an approval prompt.

**Pass** means all thirteen. Item 6 passes with false alarms and with hangs on items that carry
creation scripts, provided the plain makes and edits are clean: the rule then written into
`docs/agents/world-change.md` is which item kinds a change file may not make, and those stay on
the hidden login route. It fails if a plain actor, journal or scene write hangs or errs, if the
headless login cannot pair or reconnect, if merely enabling the module changes the world or
breaks Dustin's window, or if item 12 fails.

After the pass: the lasting facts go into project memory (`world-cli-design.md`), the design
thread proposes the project-instruction line to Dustin, and the trial's own things are binned.
