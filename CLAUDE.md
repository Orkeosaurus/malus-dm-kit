# malus-dm-kit: working in this repo

This private repo is the source of truth for Dustin's own Malus files: the DM kit, the rules
clerk, the narrator module, the world macros, the tools, the briefs and the workflow rules.
Book text, premium content, the world database, logs, keys and audio never come in here.

## One set of files

On the PC the clone is `J:\Malus\repos\malus-dm-kit`, always on `main`. Its two game
folders are NTFS junctions to the live folders, so a commit merged there is live in the game, and
a file the DM saves in its kit is already a change here.

Nothing of the project is kept on C: (Dustin, 2026-12-25; brief `project-files/briefs/off-c.md`): Foundry's data is
`B:\Malus\FoundryVTT`, the rest `J:\Malus\` and `J:\Malus Backups`. Links (junctions) stand at the old C: places, this
clone's too (`C:\Users\daldr\repos`), so an old path still works in a command; a Remote Control session asks for the J: folder,
since the Claude app does not offer a link. A new thing goes on B: or J:, and code names it there.

| Repo path | On the PC | How it stays one set |
| --- | --- | --- |
| `dm-kit/` | `J:\warhammer fantasy roleplay\Malus DM` | link in the clone |
| `rules-clerk/` | `J:\warhammer fantasy roleplay\Malus Rules` | link in the clone |
| `dm-kit/voice/foundry-module/malus-narrator/` | `B:\Malus\FoundryVTT\Data\modules\malus-narrator` | link in Foundry's modules folder; an edit is live after F5 |
| files in `tools/deploy-map.json` | copies in Foundry's `Data` and `C:\Users\daldr\FoundryMCP` | `tools\deploy.ps1` copies, `-Check` reports drift |
| macros in `foundry-macros/macros.json` | script macros in the Malus world | `tools\deploy.ps1` loads, `-Check` reports drift |
| `project-files/`, `project-memory/`, `docs/`, `.claude/`, `CONTEXT.md`, `tools/`, `README.md`, this file | the clone only | ordinary files |
| `world-changes/` | the clone only | one file per one-off world change, run in the PC step (below) |

## How work flows (Dustin, 2026-11-19: "change rule 8 to the github repo, its the source of truth")

All work on these files happens in the GitHub repo. The PC pulls, deploys and tests; a repo file
is written and edited in the cloud, never on the PC.

1. **A cloud thread makes the change**, in any folder, game files included:
   `git pull --rebase origin main`, edit, check what runs without Foundry (below), commit, push to `main`.
2. **The PC step proves it.** A short Remote Control session in the clone takes the push in,
   deploys it and runs the real test in Foundry. Its steps are in `docs/agents/pc-step.md`: read
   that before starting one, and spell its commands as written so they run without a prompt.
3. **A failed test goes back to step 1.** The fix is a new cloud commit (`git revert` is the fast
   way back), then the PC step again. Nothing is patched on the PC.

A build is finished when its PC step has passed (workflow rule 5). A push to a game file
(`dm-kit/`, `rules-clerk/`, `foundry-macros/`, `foundry-assets/`, `tools/`) goes live by itself
within 15 minutes when no player is in the game, so push a build when its PC step can follow at
once. If the PC cannot be reached, tell Dustin plainly that `main` holds an untested build.

Check in the cloud before the push, so the PC step is one pass:
`python3 -m unittest discover -s dm-kit/panel -p "test_*.py"` (needs no Foundry),
`python3 -m unittest discover -s tools/timeline -p "test_*.py"` (the world timeline's finder and build),
`python3 -m unittest discover -s tools/adventure -p "test_*.py"` (the adventure loader's book finder),
`npm ci --prefix tools/lint` once per clone (the code checker, ESLint: the node tests then read every script for slips;
`node tools/lint/lint.mjs [file ...]` names each one, and a new Foundry name goes in `tools/lint/eslint.config.mjs`),
`node --test tools/test/*.test.mjs` (Foundry mocks, e.g. the narrator module's soundscape.js),
`node --check <file>` on each changed script, and a parse of each changed JSON file (the node tests
also lint every file in `world-changes/`).
The DM's guide (`dm-kit/CLAUDE.md`) has a cap of 128,000 bytes (`test_pages.py`; guide room #108: its size plus
8 KB). A build adds at most one line to the guide and never trims other text to fit: how-to goes in a part under
`dm-kit/guide/`, listed in `dm-kit/guide/parts.json`. When one line will not fit, the next section on "Next to move"
in `project-files/briefs/guide-room.md` moves first.
A sound file is judged before it is picked (Dustin, 2026-12-30: Claude cannot hear): `python3 tools/judge-sounds.py <files>`
runs a listening model over it in the cloud; a file it does not hear as what its name says is replaced or told to him.
PowerShell scripts and anything that touches Foundry are proved only in the PC step.

What is still made on the PC:

- What the DM and the rules clerk write as they run (campaign log, NPC cards, notes), and the PC
  sessions' own notes in `project-memory/pc/`. The sync job commits them. For a cloud edit to a
  file the DM writes, pull, keep the edit small and push at once. If the sync job then reports a
  merge conflict, `git revert` the cloud commit and push, let the PC sync, and make the edit
  again on top of what the DM wrote.
- What stays out of the repo: books, premium content, the world database, logs, keys, audio,
  models, installed modules.
- Changes inside the Foundry world (scenes, actors, journals, settings). The PC step makes them
  by running a script or macro that came from the repo, after a world backup.

A build stays out of the files another running build is changing. A build taken over part-way
starts from its handoff, `project-files/briefs/handoff-<build>.md`: the three builds that were
running on the PC on 2026-11-19 (test sandbox, map rebuild, Gundrik's theme) pushed one each and
carry on in cloud threads.

The DM and the rules clerk never see git: their folders have no `.git` above them. Don't give
them one, and don't send them here.

The sync job (scheduled task "Malus repo sync", every 15 minutes, `tools\sync-to-repo.ps1 -Auto`)
commits what the DM writes, takes in outside commits only when no player is in the game, deploys
what they bring, pushes, and writes `J:\Malus\MalusRepoSync\status.json` (green, yellow,
red; Check Malus shows it). Log: `sync.log` beside it. A `PAUSE` file beside them holds it off.
The same task starts `tools/weekly-copy.mjs`: once a week a zip of the newest world backup goes into OneDrive.
It also starts `tools/nightly-tests.mjs`: the nightly run of the Foundry tests (`project-files/briefs/nightly-tests.md`), which gives way to a game,
a PC step and Dustin at the PC; its switch is `"on"` in `tools/nightly/nightly.json`, changed only on his word.
It also starts `tools/play-copy.mjs`: while the world changes, a copy of its database every 30 minutes, opened before it counts
(`J:\Malus Backups\malus-world-play`); putting one back is `docs/agents/world-put-back.md`, only on Dustin's typed word.

## Committing

- Straight to `main`, no pull requests (Dustin's decision). A cloud thread that starts on its
  own `claude/...` branch commits there, then `git pull --rebase origin main` and
  `git push origin HEAD:main`.
- The message says what changed and names the build or thread.
- Pull before you edit, so the build starts from what the PC last pushed: git is the backup
  (workflow rule 4). The PC step's sync run commits what is on the PC before it merges.
- A fresh clone, a cloud one too, needs `git config core.hooksPath tools/git-hooks` once. The
  pre-commit hook runs `tools/check-commit.sh`: it refuses files over 5 MB, book text, models,
  logs, keys, runtime state, audio and `.bak` files, and refuses everything if it has not finished
  in 2 minutes. Keep git's output in it going through files, not pipes. If it refuses something that must stay out,
  add a line to `.gitignore` (and a pattern in `check-commit.sh` if it is a new kind); never
  `--no-verify`.
- Line endings: git stores LF (`.gitattributes`); `.cmd`, `.bat`, `.vbs` are CRLF on disk.
- The PC clone stays on `main`. The sync job is what commits there (`Auto: ...`) and merges.

## Deploying (on the PC, in the PC step)

    powershell -NoProfile -ExecutionPolicy Bypass -File tools\deploy.ps1 -Check   # drift only
    powershell -NoProfile -ExecutionPolicy Bypass -File tools\deploy.ps1          # copy and load

Change the repo file in the cloud; the deploy carries it to Foundry. A copy in Foundry's folders
or a macro inside Foundry is never edited: `-Check` reports it and the next deploy undoes it.
Macros load through the hidden Claude login (Foundry running). To retire a macro, remove it from
`macros.json` and its file, push, deploy, then delete it in Foundry.

## Changing the world (World CLI build, 2026-11-20)

**A build's one-off change to world data is a world change file; a build never deletes from the
world, it bins.** The file goes in `world-changes/`, passes `node tools/world-change.mjs lint` in
the cloud, and the PC step runs it with `node tools/world-change.mjs run <file>` (allow-listed). How
to write one: `docs/agents/world-change.md`.

| Work | Route |
| --- | --- |
| The DM at the table | Ninjo's Foundry MCP and the world macros |
| Macros, the game check, premium imports, build tests | The hidden Claude login (`tools/claude-login.mjs`) |
| A build's one-off change to actors, items, journals, scenes, folders, ownership | A world change file, through World CLI |
| A one-off change that needs code (a setting, a macro run, a module switch) | A script on the hidden login, its header saying why World CLI could not |
| Loading an adventure Dustin owns (its sheets, its prepared maps) | A pack in `dm-kit/adventures/`, its change files and a map script: `docs/agents/load-adventure.md` |
| A character's picture after a lost part or a mutation (#181) | `scar-pictures.mjs` in the PC step: `docs/agents/scar-pictures.md` |
| Reading the world for a cloud thread | `node tools/world-change.mjs read <command> key=value ...` in the PC step |

## Never, in the PC clone (through the links each acts on the live game files)

1. No mirror copy (`robocopy /MIR`) onto the clone or its game folders.
2. No recursive delete of a link (`Remove-Item -Recurse`, `rmdir /s`, `rm -rf`): it empties the
   live folder. Remove a link only with `cmd /c rmdir <link>`. Move folders aside; delete nothing.
   No link inside `Data\worlds\malus` (Start Malus backs that folder up and prunes old backups).
3. No `git clean`, `git stash -u`, `git reset --hard`, `git checkout <branch>`, `git switch` or
   `git checkout -- <file>`. A branch or an experiment belongs in a cloud clone.

## Where things live

- Decisions: `project-memory/MEMORY.md` and the files it points to. Read them before asking
  Dustin anything; a decision he made stays made. It is a copy: the project's memory is the master.
  `project-memory/pc/` is a separate copy of the PC sessions' own Claude Code notes; the top level
  wins where they disagree. Cloud threads mirror the top level (`tools/mirror-memory.sh <dir>`);
  PC sessions mirror only `pc/` (`tools/mirror-memory.sh --pc <their memory folder>`).
- Workflow rules: `project-files/workflow-rules/project-instructions.md`. Build briefs:
  `project-files/briefs/`. This setup's brief: `project-files/briefs/repo-source-of-truth.md`.
- The PC step: `docs/agents/pc-step.md`. Its allow-list: `.claude/settings.json`, which decides what
  runs on the PC without asking Dustin; change it only on his word.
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
