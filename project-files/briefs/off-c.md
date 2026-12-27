# Build brief: nothing of the project on C:

Thread "Move the live Foundry world off C:" (Opus 5.6, 2026-12-25 ET). Dustin: "move the live world then" (8:44 PM ET), "in
fact dont put anything on C" (8:44 PM). His card, 8:50 PM: **"Foundry data on B:, the rest on J:"** (Foundry closed for up to
an hour; the old copies on C: are deleted once Foundry is tested). Don't re-ask.

**Status: see "As run" at the end.**

## Why

C: had 1.68 GB free on 2026-12-25 and the live world was on it. A drive that fills while Foundry saves can damage the world.

## Read on the PC, 2026-12-25 8:47 PM ET

| Drive | Free | What it is |
| --- | --- | --- |
| B: | 55 of 466 GB | Samsung 860 EVO, SATA SSD |
| C: | 1.7 of 232 GB | WDC SATA SSD, Windows |
| G: | 86 of 931 GB | My Passport, a USB hard disk; Foundry's program |
| I: | 26 of 954 GB | BIWIN NV7400, NVMe SSD |
| J: | 95 of 1863 GB | Samsung 970 EVO Plus, NVMe SSD; the DM kit and the world backups |

## Decisions

1. **The live data goes to B:, the backups stay on J:**, so one dead disk never takes both. B: has twice I:'s room.
2. **The whole data folder moves**, not only the world: modules and assets are 4.2 of its 4.5 GB.
3. **A link (NTFS junction) stays at every old path.** Every program, script and note that names the C: path keeps working,
   Foundry's own icon too (it reads `options.json` at the usual place, and the data folder from its `dataPath`).
4. **The live code names the new places directly** (a second push, after the first test): a link that is ever lost must not
   make a program start afresh on C: without a word.
5. **Copy, compare every file by SHA-256, step the original aside, link, test, and only then delete the original**, which
   must still be exactly what was copied.
6. **The work runs outside the Claude app** (`Win32_Process.Create`): inside it, a new link under AppData would land in the
   app's private copy (`docs/agents/pc-step.md`).

## What moves

| Name | From (under `C:\Users\daldr`) | To | GB |
| --- | --- | --- | --- |
| foundry | `AppData\Local\FoundryVTT` | `B:\Malus\FoundryVTT` | 4.48 |
| window | `AppData\Roaming\Foundry Virtual Tabletop` (Foundry's own window: its log-in and settings) | `J:\Malus\Foundry window` | 0.37 |
| login | `AppData\Local\MalusClaudeLogin` | `J:\Malus\MalusClaudeLogin` | about 0.4 |
| player | `AppData\Local\MalusPlayerChrome` | `J:\Malus\MalusPlayerChrome` | about 0.4 |
| sync | `AppData\Local\MalusRepoSync` | `J:\Malus\MalusRepoSync` | 0.02 |
| practice | `MalusPractice` | `J:\Malus\MalusPractice` | 0 |
| updater | `AppData\Local\foundryvtt-updater` | `J:\Malus\foundryvtt-updater` | 0.24 |
| old-login, old-player | the Claude app's private copies of the two browser profiles, unused since 12-19; no link stays | `J:\Malus\old\` | 0.61 |
| mcp | `FoundryMCP` | `J:\Malus\FoundryMCP` | 0.54 |
| repos | `repos` (the clone and `_malus-pre-link-copies`) | `J:\Malus\repos` | 0.05 |
| chats | `.claude\projects` (Claude Code's session records; 1.49 of the 1.96 GB are this project's) | `J:\Malus\claude-projects` | 1.96 |

The last three are held by running Claude sessions, so they move in a second run that waits until the Claude app is closed.
Leftover test folders in `AppData\Local\Temp` (`fa-fetch`, `malus-*-test-*`) are deleted at the end.

## Stays on C:

Python 3.10 and Ollama (programs the rest of the PC may use), pip's and npm's caches, the Claude app itself with a few
kilobytes of ours in its private copy (World CLI's pairing list), and the weekly zip in `OneDrive\Malus Backups` (0.1 GB):
OneDrive's folder is on C:, and it empties the zip once it is online.

## What it touches

New: `dm-kit/build-test/off-c/` (`relocate.mjs`, `off-c.mjs`), `tools/test/off-c.test.mjs`. Second push: the paths in
`start-malus.ps1`, `play-malus-player.ps1`, `check-config.json`, `bridge.py`, `voice.py`, `claude-login.mjs`,
`practice/windows.mjs`, the art fetchers, `tools/deploy-map.json`, `deploy.ps1`, `sync-to-repo.ps1`, `weekly-copy.mjs`,
`practice-logins.mjs`, `world-cli/pc.mjs`, `check_malus.py`, the docs; and a temp folder on J: for what the bridge starts.

## How to check it worked (the PC step)

1. `node dm-kit/build-test/off-c/off-c.mjs`: every folder "on its old drive"; then, before anything closes,
   `node dm-kit/build-test/off-c/check-world.mjs --save` (counts of the world's documents).
2. `node dm-kit/build-test/off-c/off-c.mjs --move` (then `--watch` if it is still running): `END PASS`; it names the world
   backup it made with Foundry closed.
3. `node tools/start-foundry.mjs`: `PASS`, then `node dm-kit/build-test/off-c/check-world.mjs`: all PASS. Foundry's log and `options.json` name `B:/Malus/FoundryVTT`; the world opens with
   the same number of actors, items, journals and scenes as before; a file written by the game (action log, a DM Helper
   save) lands on B:; a premium module's picture and a sound load; World CLI reads the world.
4. `tools/deploy.ps1 -Check`: clean. The sync's next run: green.
5. After the second push: steps 1 to 3 of `docs/agents/pc-step.md`, the panel tests, a bridge restart, one DM line in the
   sandbox, Check Malus with no new red row.
6. `--claude`, with the Claude app closed by Dustin (`--stop` ends a run that still waits); then the clone, the MCP and a resumed DM conversation work.
7. `--clear`: `END PASS`, and C: has about 9 GB more than before.

**Going back:** `--undo <name>` puts a folder back on C: while its original is still there. After `--clear`, the way back is
the same move the other way, or the world backup.

## As run

**`--move`, 2026-12-25 9:03 to 9:06 PM ET: END PASS.** Main cf3212c. World backup, made with Foundry closed:
`J:\Malus Backups\malus-world-builds\malus-2026-12-25_210351-before-off-c` (1,094 files). Every file of every folder compared:

| Name | GB | Name | GB | Name | GB |
| --- | --- | --- | --- | --- | --- |
| foundry (21,315 files) | 4.77 | window | 0.39 | login | 0.88 |
| player | 0.54 | sync | 0.03 | updater | 0.25 |
| old-login | 0.63 | old-player | 0.03 | practice | 0 |

**Foundry from B:, tested twice** (through the links, then after main 31d62035 with the code naming the new places):
`start-foundry` PASS; `check-world` all PASS with the counts from before (550 actors, 389 scenes, 192 journals, 226 roll
tables, 11 macros, 59 modules on, 66 packs) and a new file landing on B:; deploy check clean; World CLI still paired; the
sync green; Start Malus's own backup on J:; a sandbox DM answer told and spoken, its clips on B:; Check Malus 27 ok,
nothing red.

**What the new drives broke, fixed in main 96ebb34b:** two unit tests, and with them two lines of live code, took a path
relative to the kit across two drives (`os.path.relpath` refuses that on Windows). And one test script used the PC's plain
`python`, which is 3.12 since 11-24 and lacks the voice's packages.

**Free, 9:26 PM ET:** B: 54, C: 17, J: 104 GB. C: had already gained room before the move, from a clean-up outside this
build; the originals of the nine folders (7.5 GB) were still on it as `<name>.old`.

**`--clear`, 9:40 PM ET: END PASS**, on Dustin's "Yes, delete them for good" (his card, 9:39 PM). The nine originals (7.5 GB)
and 31 old test folders in C:'s Temp are gone; the narrator module, linked from inside the old Foundry folder, kept all its
212 files; Foundry stayed up. Free: B: 54.3, C: 24.8, J: 104.2 GB.

**`--claude`, 11:53 PM ET, the app quit by Dustin: END CHECK, two of three.** FoundryMCP (31,835 files, 0.58 GB, 3 links) and
Claude Code's records (1,095 files, 2.12 GB) are on J: with links at the old places. `repos` was refused ("a program still
holds it"): the app was open again three seconds after it closed. What the run taught:

- The Foundry MCP backend (`backend-main.js`) outlives the app while a Foundry window is connected to it, so it is no sign of
  the app; the run ends the MCP servers itself.
- A clone needs no closed app, only a moment with no program in it. **`--wait`** copies it beforehand and tries the rename
  every two seconds for a day; Windows refuses it while any program stands in the folder, and then nothing has changed.

**Checked from J:, 12-26 midnight ET:** the Foundry MCP and World CLI answer, a real sandbox line was told and spoken, the
world check passed, all 271 earlier DM conversation files are there. Then `--clear` on Dustin's card "Yes, delete all three
for good" (12:06 AM): the originals of FoundryMCP and the records are gone. Free: B: 69, C: 27.8, J: 38 GB (J: lost about
60 GB that evening to something outside this project).

**`--wait`, 12-26 1:53 PM ET: END PASS.** The clone moved by itself when the last PC session standing in it closed. Its link,
the two game links, the shortcuts and the tests were checked from there. **What it taught:** the Claude app stops offering a
folder for PC sessions once a link stands in its place, and the session that was pinned to it ends without a word. PC sessions
ask for `J:\Malus\repos\malus-dm-kit`. The two scheduled tasks keep naming the old path, which works through the link.

**First PC step from the clone's J: folder, 12-26 7:10 PM ET:** the hidden login back, sync green (19 waiting commits, main
7cc49a74), deploy clean with macros, the DM bridge restarted, the world check passed (3 actors and 4 scenes more than at
midnight, from other threads).

**Done, 12-26 8:10 PM ET:** `--clear` took `repos.old` on Dustin's typed "delete repos.old for good" (the PC session does not take
a card's answer passed on for a delete that can't be undone). File counts of the clone and both kits were the same before and
after. All twelve folders are off C:, no old copy left.
