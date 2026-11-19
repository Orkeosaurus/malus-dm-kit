# malus-dm-kit: working in this repo

This private repo is the source of truth for Dustin's own Malus files: the DM kit, the rules
clerk, the narrator module, the world macros, the tools, the briefs and the workflow rules.
Book text, premium content, the world database, logs, keys and audio never come in here.

## One set of files

On the PC the clone is `C:\Users\daldr\repos\malus-dm-kit`, always on `main`. Its two game
folders are NTFS junctions to the live folders, so a file saved in the DM kit is already a change here.

| Repo path | On the PC | How it stays one set |
| --- | --- | --- |
| `dm-kit/` | `J:\warhammer fantasy roleplay\Malus DM` | link in the clone |
| `rules-clerk/` | `J:\warhammer fantasy roleplay\Malus Rules` | link in the clone |
| `dm-kit/voice/foundry-module/malus-narrator/` | `%LOCALAPPDATA%\FoundryVTT\Data\modules\malus-narrator` | link in Foundry's modules folder; an edit is live after F5 |
| files in `tools/deploy-map.json` | copies in Foundry's `Data` and `C:\Users\daldr\FoundryMCP` | `tools\deploy.ps1` copies, `-Check` reports drift |
| macros in `foundry-macros/macros.json` | script macros in the Malus world | `tools\deploy.ps1` loads, `-Check` reports drift |
| `project-files/`, `project-memory/`, `docs/`, `CONTEXT.md`, `tools/`, `README.md`, this file | the clone only | ordinary files |

## Who changes what

- Files the game runs (`dm-kit/`, `rules-clerk/`, `foundry-macros/`, `foundry-assets/`, `tools/`)
  are changed and tested on the PC by a build, then committed with a message naming the build.
- Threads in the cloud push documents only (`project-files/`, `project-memory/`, `docs/`,
  `CONTEXT.md`, `README.md`, `CLAUDE.md`), after `git pull --rebase`. Anything else pushed would
  go live untested.
- The DM and the rules clerk never see git: their folders have no `.git` above them. Don't
  give them one, and don't send them here.
- The sync job (scheduled task "Malus repo sync", every 15 minutes, `tools\sync-to-repo.ps1 -Auto`)
  commits what the DM writes, takes in outside commits only when no player is in the game,
  deploys what they bring, pushes, and writes `%LOCALAPPDATA%\MalusRepoSync\status.json`
  (green, yellow, red; Check Malus shows it). Log: `sync.log` beside it. To hold it off during
  a build, create `%LOCALAPPDATA%\MalusRepoSync\PAUSE`; delete it when done.

## Committing

- Start from a clean tree (`git status`), so your commit holds only your build. Commit what is
  there before you change it: git is the backup.
- The message says what changed and names the build or thread. Commit straight to `main`; no
  pull requests, no branches in this clone.
- A fresh clone needs `git config core.hooksPath tools/git-hooks` once. The pre-commit hook runs
  `tools/check-commit.sh`: it refuses files over 5 MB, book text, models, logs, keys, runtime
  state, audio and `.bak` files. If it refuses something that must stay out, add a line to
  `.gitignore` (and a pattern in `check-commit.sh` if it is a new kind); never `--no-verify`.
- Line endings: git stores LF (`.gitattributes`); `.cmd`, `.bat`, `.vbs` are CRLF on disk.

## Deploying

    powershell -NoProfile -ExecutionPolicy Bypass -File tools\deploy.ps1 -Check   # drift only
    powershell -NoProfile -ExecutionPolicy Bypass -File tools\deploy.ps1          # copy and load

Edit the repo file, then deploy. Never edit a copy in Foundry's folders or a macro inside
Foundry: `-Check` reports it and the next deploy undoes it. Macros load through the hidden
Claude login (Foundry running). To retire a macro, remove it from `macros.json` and its file,
deploy, then delete it in Foundry.

## Never, through the links (each acts on the live game files)

1. No mirror copy (`robocopy /MIR`) onto the clone or its game folders. Copy single files, or
   better, edit in place: the clone already is the live folder.
2. No recursive delete of a link (`Remove-Item -Recurse`, `rmdir /s`, `rm -rf`): it empties the
   live folder. Remove a link only with `cmd /c rmdir <link>`. Move folders aside; delete nothing.
   No link inside `Data\worlds\malus` (Start Malus backs that folder up and prunes old backups).
3. No `git clean`, `git stash -u`, `git reset --hard`, `git checkout <branch>`, `git switch` or
   `git checkout -- <file>` in this clone. For a branch or an experiment, make a second clone elsewhere.

## Where things live

- Decisions: `project-memory/MEMORY.md` and the files it points to. Read them before asking
  Dustin anything; a decision he made stays made. It is a copy: the project's memory is the master.
  `project-memory/pc/` is a separate copy of the PC sessions' own Claude Code notes; the top level
  wins where they disagree. Cloud threads mirror the top level (`tools/mirror-memory.sh <dir>`);
  PC sessions mirror only `pc/` (`tools/mirror-memory.sh --pc <their memory folder>`).
- Workflow rules: `project-files/workflow-rules/project-instructions.md`. Build briefs:
  `project-files/briefs/`. This setup's brief: `project-files/briefs/repo-source-of-truth.md`.
- Setting up the PC again (links, task, shortcuts): `README.md`.

## Agent skills

### Issue tracker

GitHub Issues on `Orkeosaurus/malus-dm-kit` (`gh` on the PC, the GitHub MCP tools in cloud
threads); build briefs stay files in `project-files/briefs/` and the spec issue links them. See
`docs/agents/issue-tracker.md`.

### Triage labels

The five default roles as GitHub labels (`needs-triage`, `needs-info`, `ready-for-agent`,
`ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `CONTEXT.md` and `docs/adr/` at the repo root, made when first needed. See
`docs/agents/domain.md`.
