# PC survey for "the repo becomes the source of truth"

Read-only survey of DESKTOP-OSK6B1M, 2026-11-18 00:35 to 00:50 EST, run on Opus for the design
thread "Set standing workflow rules and skills". Reference for `repo-source-of-truth.md`. Facts
only. Anything marked "at survey time" will have moved on; re-check before relying on it.

## 1. Drives (all fixed, all NTFS)

| Drive | Size | Free | Holds |
| --- | --- | --- | --- |
| C: | 231.8 GB | 14.3 GB (tight) | the repo clone, Foundry user data, user profile |
| G: "Multimedia" | 931.5 GB | 204.2 GB | the Foundry app (`G:\foundry\Foundry Virtual Tabletop`) |
| J: "MSATA" | 1863 GB | 163.3 GB | `J:\warhammer fantasy roleplay` (DM kit, rules clerk, books) |

## 2. The repo clone `C:\Users\daldr\repos\malus-dm-kit`

- Branch main, 206 tracked files, 778 files and 52.5 MB on disk, `.git` 7.7 MB.
- Git 2.55.0.windows.5. `core.autocrlf` false in the repo (true in system config), `core.symlinks`
  false, `core.ignorecase` true, `core.longpaths` unset, no `.gitattributes`.
- Identity set in `C:\Users\daldr\.gitconfig` (user.name Orkeosaurus). Auth: Git Credential Manager.
  Remote `https://github.com/Orkeosaurus/malus-dm-kit.git`.
- Scheduled task `\Malus repo sync`: enabled, runs as the logged-in user (interactive only),
  action `wscript.exe "C:\Users\daldr\repos\malus-dm-kit\tools\sync-hidden.vbs"`, every 15 minutes
  (at :01:44, :16:44, :31:44, :46:44), execution limit 10 minutes, MultipleInstances IgnoreNew.
  It reports Last Result 0 even when the sync fails, because `-Auto` swallows errors. No other
  scheduled task has Malus in its name.
- Log: `%LOCALAPPDATA%\MalusRepoSync\sync.log`.
- At survey time the sync had been failing since 00:31 on one 5.3 MB screenshot
  (`dm-kit\build-test\scene-maker-drop\shots\journey-reikland.png`). A stop-gap fix was ordered
  the same night (ignore `dm-kit/build-test/**/shots/`, scan only files git would commit).

## 3. Drift between live and repo (SHA-256, sync exclusions applied)

- `Malus DM` vs `dm-kit`: identical outside `build-test\` (a Scene Maker session was writing
  there). Live `CLAUDE.md` and `campaign-log.md` had flipped from LF to CRLF: a plain diff showed
  2266 and 200 changed lines, the real change was 41 insertions and 5 deletions.
- `Malus Rules` vs `rules-clerk`: 5 files each, identical.
- Installed module `%LOCALAPPDATA%\FoundryVTT\Data\modules\malus-narrator` vs
  `dm-kit\voice\foundry-module\malus-narrator`: identical (26 files; live has 27 extra `.bak`
  files, the installed copy 10 of its own). **Updated by hand today**: a build edits the kit
  file, copies it into `Data\modules\malus-narrator`, then F5 in Foundry.
- Second hand-copied outpost: `Data\worlds\malus\dm-helper\` holds `dm-helper.js`,
  `scene-maker.js`, `scene-maker-macro.js`, `map-catalogue.json`, `prop-library.json`,
  `soundscape-moods.json`, identical to `Malus DM\foundry\`, plus 3 `.bak` files. The world
  macros "DM Helper" and "Scene Maker" only load these copies.

## 4. Sizes

- `Malus DM`: 794 files, 7,860 MB. Of that: `local-model\` 7,620 MB (two `.gguf` files),
  `lore\text\` 174.9 MB (417 files), `books\` 14.3 MB (26 files), `build-test\` 45.6 MB (77 files,
  screenshots and test output), `.bak` 120 files 2.6 MB, `panel\logs\` 0.2 MB.
- `Malus Rules`: 653 files, 2.9 MB, of which `books\` is 648 files (rulebook text).
- Files the old robocopy step left out by name: `.claude\settings.local.json`;
  `lore\tools\analysis.json`, `catalog.json`, `places.json`, `harvest.txt`, `extract.log`;
  `panel\rules.json`, `state.json`, `state-tutorial.json`, `whispers.json`; `voice\sample-*.mp3`.

## 5. The ignore list has gaps

`.gitignore` did not cover `rules-clerk/books/` (648 files of rulebook text) or
`dm-kit/panel/rules.json`. Only the robocopy exclusions kept them out. With the live folders as
the working tree, a plain `git add -A` would have committed rulebook text. (Both lines were added
by the stop-gap fix; verify.)

## 6. Hard-coded paths that would break if a live folder moved

| File | What it pins |
| --- | --- |
| `Malus DM\.claude\settings.json` | Stop hook: `python.exe` and `J:/warhammer fantasy roleplay/Malus DM/voice/voice.py` |
| `Malus DM\panel\rules_clerk.py`, `panel\check-config.json` | `J:\warhammer fantasy roleplay\Malus Rules` |
| `Malus DM\panel\local-config.json` | `...\Malus DM\local-model\gemma-...gguf`, `J:\Claude Projects\ERP\koboldcpp\koboldcpp.exe` |
| `Malus DM\voice\connect-suno.cmd` | `cd /d "J:\warhammer fantasy roleplay\Malus DM"` |
| `Malus Rules\.claude\settings.json` | the clerk's sandbox, see section 7 |
| `Malus Rules\rules-manifest.json` | `"source_dir"`: `...\Malus DM\books` |
| Desktop shortcuts | Start Malus, Play Malus (Player), Check Malus (PowerShell on `Malus DM\panel\*.ps1`, start in `panel`); Connect Suno, Set ElevenLabs Key (`Malus DM\voice\*.cmd`) |
| `~/.claude/projects\J--warhammer-fantasy-roleplay-Malus-DM` | the DM's Claude Code history and memory, keyed by the working folder's path; `panel\state.json` holds the session id the bridge resumes |
| `tools\sync-to-repo.ps1`, the scheduled task | `$kit`, `$rules`, `$fdata`, `$mcpDir`; the clone path |
| `~/.claude.json`, both Claude Desktop configs | `C:\Users\daldr\FoundryMCP\ninjos-foundry-mcp\build\server\wrapper.js` |

Not pinned (they find their own folder): `panel\bridge.py`, `check_malus.py`, `scribe.py`,
`local_model.py`, `npc_cards.py`, the three `panel\*.ps1` launchers (which do pin Python 3.10,
the Foundry exe on G:, Chrome and Edge), the module's JS (Foundry-relative URLs).

## 7. The rules clerk's sandbox

`Malus Rules\.claude\settings.json` allows `Read(./**)`, Grep, Glob and denies
`Read(~/**)`, `Read(//C:/Users/daldr/AppData/**)` and the DM kit by its J: path in three forms
(including `Read(../Malus DM/**)`). A deny wins over an allow. So the clerk's folder must not
sit under `C:\Users\daldr`, and the DM kit must keep its J: path, or the sandbox breaks.

## 8. Link test (throwaway folders, all removed afterwards)

- `cmd /c mklink /J <link on J:> <target on C:>` works without admin, across drives. Reading,
  writing, renaming and deleting through the link works. `Get-Item` shows `LinkType Junction`.
- Entered through a link that points INTO a repo, `git rev-parse --show-toplevel` finds the repo
  and reports the real (target) path. Python `os.path.abspath` keeps the link's path; Python
  `os.path.realpath` and Node `fs.realpathSync` resolve to the target.
- **A junction INSIDE a working tree is walked by git like a normal folder.** `git status` shows
  it as `?? name/`, `git add -A` stages the files behind it as regular files (mode 100644), with
  `core.symlinks` true or false. No link is recorded in the repo.
- NOT tested: checkout, merge, reset or clean through such a junction.
- Remove a junction with `cmd /c rmdir <link>` (no `/s`). That removes the link and leaves the
  target intact.

## 9. Our files that live outside the repo

Code or settings we wrote:
- `Data\worlds\malus\maps\night-of-blood\walls-cellar.json`, `walls-grounds.json`,
  `walls-upstairs.json` and `maps\tutorial-v3\walls.json` (3 to 7 KB each): not in the kit or repo.
- `Data\assets\malus-youtube\youtube-music-macro.js` (6.1 KB): not in the repo, and it differs
  from the exported world macro `foundry-macros\youtube-music.js`.
- `Data\assets\malus-ambient\build-ambience.js`: a stale copy (equals the kit's
  `foundry\build-ambience.js.pre-suno.bak`).
- `Data\worlds\malus\maps\tutorial\build-tutorial.js`: the old v1 script.
- The five Desktop shortcuts and the scheduled task definition.
- Sibling folders `J:\warhammer fantasy roleplay\build-test\` (466 files, 7.8 MB, harnesses,
  logs and backups mixed) and `gmcraft-test\` (193 files, rehearsal harness).

Runtime data (stays out): `Data\malus-narrator` (voice clips), `Data\malus-log`,
`Data\malus-combat`, the world database and `worlds\malus\assets`, world backups under
`%LOCALAPPDATA%\FoundryVTT\Backups\malus-world`, `%LOCALAPPDATA%\MalusClaudeLogin` (769 MB Edge
profile of the hidden Claude login), `%LOCALAPPDATA%\MalusPlayerChrome`, `~/.claude/projects`.

Third-party (stays out): ambience audio, `assets\fa-free`, both Foundry MCP servers under
`C:\Users\daldr\FoundryMCP` (Ninjo's is proprietary), `FoundryMCP\wfrp4e-core-text` (book text),
`koboldcpp.exe`, Python, Foundry.

## 10. What runs, and what the DM writes

- Foundry on port 30000 (`--world=malus`); the panel bridge `pythonw ...\Malus DM\panel\bridge.py`
  on port 30777 with working directory `Malus DM\panel`; the hidden Claude login (headless Edge,
  `--remote-debugging-port=9333`); KoboldCpp on 5002 when the local model is in use.
- At survey time: two GM users logged in (Gamemaster and the hidden Claude login), no players,
  several build and rehearsal sessions writing to the kit.
- Windows will not rename or move a folder that is a running process's working directory. The
  bridge and the DM turns it spawns hold `Malus DM\panel` and `Malus DM`.
- The DM writes during play: `campaign-log.md`, `campaign-arc.md` (rarely), `npcs\<slug>.md`,
  `handouts\<id>.json`, `table-rules.md` (rarely). The bridge writes `handouts\status.md` and, on
  every turn, runtime state (`panel\state*.json`, `whispers.json`, `rules.json`, `panel\logs\*`).
- Line endings in the live kit: 158 LF files, 25 CRLF, 0 mixed. Editing tools write both styles,
  so files flip and produce whole-file diffs.
- Longest path in the kit outside excluded folders: 67 characters relative to the kit. No
  case-only name clashes.
