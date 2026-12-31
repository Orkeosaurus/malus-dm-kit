# Malus DM kit

Dustin's AI Dungeon Master setup for Warhammer Fantasy Roleplay 4e in Foundry VTT (v14, WFRP4e system),
run for the "Malus" campaign. Since 2026-11-18 this repo is the **source of truth** for Dustin's own
files: on the PC the DM kit and the rules clerk are this repo's working tree (through links), and
everything Foundry loads from elsewhere is deployed from here. Since 2026-11-19 the files are changed
here, in the repo, and the PC only pulls, deploys and tests. Agents: read `CLAUDE.md` first.

## What's here

| Folder | What it is | On the PC |
| --- | --- | --- |
| `dm-kit/` | The DM's instructions (`CLAUDE.md`), campaign log and arc, session zero, the test sandbox (`sandbox/`), handouts, NPC cards, procedures, book digests and novel index, and the helper code: `foundry/` (DM Helper, Scene Maker, build scripts), `panel/` (bridge, table watch, Start/Check Malus), `voice/` (narrator voice and the `malus-narrator` Foundry module) | `J:\warhammer fantasy roleplay\Malus DM`, through a link |
| `rules-clerk/` | The players' rules clerk: its instructions, manifest, library builder, table rules and sandbox settings | `J:\warhammer fantasy roleplay\Malus Rules`, through a link |
| `dm-kit/voice/foundry-module/malus-narrator/` | The custom Foundry module (voice feed, DM panel, combat, whispers, handouts, action log, party, table watch) | Foundry loads it through a link in `Data\modules`; an edit is live after F5 |
| `foundry-macros/` | Every script macro in the Malus world: `macros.json` (id, name, folder, file) and one `.js` per macro with its exact command | loaded into the world by `tools\deploy.ps1` |
| `foundry-assets/` | Small hand-made files Foundry reads from its data folder: Suno mood prompts, ambience credits, map wall data (`world-maps/`) | deployed to `B:\Malus\FoundryVTT\Data` |
| `project-files/` | Design briefs, workflow rules, build notes and playtest notes | the clone only |
| `project-memory/` | A copy of the Claude project's memory (decisions and facts), mirrored by `tools/mirror-memory.sh` from cloud threads. The project's memory is the master. `pc/` holds a separate copy of the PC sessions' own Claude Code notes (`tools/mirror-memory.sh --pc`); the top level wins where they disagree. | the clone only |
| `tools/` | The sync job, the deploy step, the commit check and git hook, the macro import/check, `switch-foundry-mcp.mjs`, `pc-setup/` (the scheduled task), and the World CLI runner `world-change.mjs` with `world-cli/` (pin, policy, install) | the clone; `switch-foundry-mcp.mjs` is deployed to `C:\Users\daldr\FoundryMCP` |
| `world-changes/` | One file per one-off change a build made to the world's data, run through World CLI (`docs/agents/world-change.md`) | the clone only; each run's records and backups in `C:\Users\daldr\FoundryMCP\world-change-runs` |

## How changes flow

- **Work happens in the repo** (Dustin, 2026-11-19). A Claude thread in the cloud edits the files,
  game files included, commits and pushes to `main`. The PC only pulls, deploys and runs the real test in
  Foundry: a short Remote Control step, described in `docs/agents/pc-step.md`. A failed test is fixed in
  the cloud and pushed again; no repo file is edited on the PC.
- **A push reaches the PC** on the next run of the scheduled task **Malus repo sync**
  (`tools\sync-hidden.vbs` -> `tools\sync-to-repo.ps1 -Auto`, every 15 minutes), or at once when the PC
  step runs the same script by hand, but only when no player is in the Malus world (`tools\game-on.mjs`;
  unknown counts as a game on). The run checks the incoming files with `tools/check-commit.sh --range`,
  merges, runs `tools\deploy.ps1`, and pushes. A conflict is aborted and reported; nothing is half-merged.
- **The weekly copy off the PC**: the same task starts `tools\weekly-copy.mjs`, which once a week zips the newest world
  backup from `J:\Malus Backups\malus-world` into `OneDrive\Malus Backups` and keeps two. Its log is `weekly-copy.log`
  beside `sync.log`; Check Malus's World backup row says when the copy is from. OneDrive must be running on the PC.
- **What the DM writes** during play (campaign log, NPC cards, notes) lands in this working tree at once,
  through the links, and the same task commits it (`Auto: ...`).
- **Status**: every run writes `J:\Malus\MalusRepoSync\status.json` (green, yellow or red with a
  message; `stuckChecks` counts Git Bash processes of `check-commit.sh` over 10 minutes old, which
  should be 0) and appends to `sync.log` beside it. Check Malus and Start Malus show it. To hold the job off,
  create `J:\Malus\MalusRepoSync\PAUSE`; delete it to resume.
- **Deploy**: `powershell -NoProfile -ExecutionPolicy Bypass -File tools\deploy.ps1` copies each file in
  `tools/deploy-map.json` whose hash differs (keeping the replaced copy in
  `J:\Malus\MalusRepoSync\deploy-backup\`) and loads the macros in `foundry-macros/macros.json`;
  `-Check` changes nothing and lists drift. Deploy never deletes.

## Left out on purpose

- Book PDFs and the extracted text of the rulebooks, adventures, premium modules and novels
  (`dm-kit/books/`, `dm-kit/lore/text/`, `rules-clerk/books/`). These are copyrighted and stay on the PC.
  The digests here are summaries for the DM, not the books.
- Premium Cubicle 7 module content, third-party modules (including Ninjo's Foundry MCP, which is
  proprietary), and the Foundry world database and its backups (Start Malus backs the world up).
- Local models (`dm-kit/local-model/`), runtime state, logs, the scribe's notes, DM chat history, Python
  caches, audio and video, test screenshots, and the old `.bak` copies (git history replaces them).
- Keys. The ElevenLabs key lives only in `voice\elevenlabs.json` on the PC.

`.gitignore` keeps these out of `git add -A`, and the pre-commit hook (`tools/check-commit.sh`) refuses them
again, along with any file over 5 MB or anything that looks like a key.

## Setting up the PC

Git 2.55 for Windows (Git Credential Manager), Node 22 or later, Python 3.10, Foundry on `G:`. Then:

1. Clone: `git clone https://github.com/Orkeosaurus/malus-dm-kit.git J:\Malus\repos\malus-dm-kit`,
   then in it `git config core.hooksPath tools/git-hooks`. The scheduled tasks name the old place, so link it:
   `cmd /c mklink /J "C:\Users\daldr\repos" "J:\Malus\repos"`.
2. Link the game folders. The clone's own `dm-kit` and `rules-clerk` folders are moved aside first (they
   hold what git checked out); the live folders on `J:` are the real ones and never move:
   ```
   cmd /c mklink /J "J:\Malus\repos\malus-dm-kit\dm-kit" "J:\warhammer fantasy roleplay\Malus DM"
   cmd /c mklink /J "J:\Malus\repos\malus-dm-kit\rules-clerk" "J:\warhammer fantasy roleplay\Malus Rules"
   ```
   On a new PC with empty `J:` folders, copy the checked-out folders there first, then link.
3. Link the narrator module (Foundry closed or the module's folder moved aside first):
   ```
   cmd /c mklink /J "B:\Malus\FoundryVTT\Data\modules\malus-narrator" "J:\warhammer fantasy roleplay\Malus DM\voice\foundry-module\malus-narrator"
   ```
4. The two scheduled tasks, both as the logged-on user:
   - `schtasks /create /tn "Malus repo sync" /xml tools\pc-setup\malus-repo-sync.xml` (runs
     `wscript.exe "C:\Users\daldr\repos\malus-dm-kit\tools\sync-hidden.vbs"` every 15 minutes);
   - `schtasks /create /tn "Malus start at sign-in" /xml tools\pc-setup\malus-sign-in-start.xml` (runs
     `tools\sign-in-start.vbs` 20 seconds after each sign-in: Start Malus without its check page, then the hidden Claude
     login). Off: `schtasks /change /tn "Malus start at sign-in" /disable`.
5. With Foundry running and the hidden Claude login up: `tools\deploy.ps1`, then `tools\deploy.ps1 -Check`.
6. The five Desktop shortcuts:

| Shortcut | Target | Arguments | Start in |
| --- | --- | --- | --- |
| Start Malus | `C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe` | `-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "J:\warhammer fantasy roleplay\Malus DM\panel\start-malus.ps1"` | `J:\warhammer fantasy roleplay\Malus DM\panel` |
| Play Malus (Player) | same | `... -File "J:\warhammer fantasy roleplay\Malus DM\panel\play-malus-player.ps1"` | same |
| Check Malus | same | `... -File "J:\warhammer fantasy roleplay\Malus DM\panel\check-malus.ps1"` | same |
| Connect Suno | `J:\warhammer fantasy roleplay\Malus DM\voice\connect-suno.cmd` | | `J:\warhammer fantasy roleplay\Malus DM` |
| Set ElevenLabs Key | `J:\warhammer fantasy roleplay\Malus DM\voice\set-elevenlabs-key.cmd` | | `J:\warhammer fantasy roleplay\Malus DM\voice` |

The icons are the Foundry exe (Start, Check), Chrome (Play) and the default (the two `.cmd` ones).
Start Malus is all an evening needs: Dustin logs in as "Dustin (Player)" in the Foundry window it opens, the owner's
seat, and the hidden Claude login runs the table. Gamemaster, in that same window, is for setting up. Play Malus
(Player) is the spare: a player's window in Chrome beside the Foundry one.

7. World CLI (for world change files, `docs/agents/world-change.md`), pinned to 1.4.0 in
   `tools/world-cli/pin.json`, nobody playing. Each command asks once; the order and what each
   prints: `project-files/briefs/world-cli-pc-steps.md`.
   - `node tools/world-cli/install.mjs files`: the tool into `C:\Users\daldr\FoundryMCP\world-cli\`
     (a local npm install, no install scripts, nothing on the PATH) and the module into
     `Data\modules\fvtt-world-cli\`, both checked against the pin. Then close Foundry and press
     Start Malus.
   - `node tools/world-cli/install.mjs enable`: a world backup, the module on in Malus, and in the
     hidden Claude login only: the command policy from `tools/world-cli/policy.json` (allow what
     the runner allows, deny the rest, nothing on approve), "Connect automatically" on, and the
     pairing (label "Malus hidden Claude login", approved after the origin, world, user and label
     are checked; any other request is denied). World CLI keeps the pairing in
     `%APPDATA%\fvtt-world-cli\`. Dustin's own Gamemaster window is never paired; Malus Narrator
     turns "Connect automatically" off there (`worldcli-quiet.js`).
   - Nothing runs in the background: `tools/world-change.mjs` starts World CLI's helper for one
     change and stops it after.
   - To take it out: `node tools/world-cli/install.mjs remove` (pairings revoked, module off,
     folders moved to `C:\Users\daldr\FoundryMCP\removed\`, nothing deleted).

## Known strays (our files outside the repo, left where they are)

- `Data\assets\malus-youtube\youtube-music-macro.js`: an older copy that differs from the world macro
  `foundry-macros/youtube-music.js` (the world macro is the master).
- `Data\assets\malus-ambient\build-ambience.js`: a stale copy (it equals the kit's
  `foundry\build-ambience.js.pre-suno.bak`).
- `Data\worlds\malus\maps\tutorial\build-tutorial.js`: the old v1 tutorial script.
- `Data\worlds\malus\maps\tutorial-v3\`: the old tutorial's map art; the sandbox build moves it into its
  world backup (`pre-sandbox-<date>`, now under `J:\Malus Backups\older`), since the test sandbox replaced the tutorial (2026-11-19).
- `J:\warhammer fantasy roleplay\build-test\` and `gmcraft-test\`: harnesses, logs and backups mixed;
  sorting the code from the logs is its own job.
- The old installed module copy is kept at `B:\Malus\FoundryVTT\Backups\malus-narrator-installed-2026-11-18`,
  and the clone's pre-link folders at `J:\Malus\repos\_malus-pre-link-copies\`.

## Undo

The live folders never move, so the game keeps running through an undo: remove the three links with
`cmd /c rmdir <link>`, move `_malus-pre-link-copies\dm-kit` and `rules-clerk` back into the clone and the
installed module copy back into `Data\modules`, and restore the old sync script from git history
(`git checkout 7455ead -- tools/sync-to-repo.ps1 tools/export-macros.mjs`) and commit.
