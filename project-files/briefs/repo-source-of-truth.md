# Build brief: the repo becomes the source of truth

Design thread: "Set standing workflow rules and skills", 2026-11-18 (Fable). Build on Opus.
Status: **READY TO BUILD.** Facts about the PC are in `repo-source-of-truth-survey.md` beside
this file; read it before step 1.

> **Changed 2026-11-19 (Dustin: "change rule 8 to the github repo, its the source of truth").** The
> links, the sync job, the deploy step and the commit check stand as built. What changed is who edits:
> all work now happens in the GitHub repo, in cloud threads, game files included, and the PC only
> pulls, deploys and tests. "Who changes what" and the rule 8 text further down are the 2026-11-18
> record, no longer the rule. The current flow is in the repo `CLAUDE.md` and `docs/agents/pc-step.md`.

## Goal

Dustin, 2026-11-18: "make the repo the source of truth."

Today `github.com/Orkeosaurus/malus-dm-kit` is a filtered copy: every 15 minutes a robocopy
mirror copies the live folders into the clone, then commits and pushes. Edits happen in the live
folders, and hand-made copies of kit files sit in Foundry's folders.

After this build there is one set of Dustin's own project files and it is the repo's:

- a file saved in the DM kit is a change in the repo's working tree, with no copy step;
- a commit pushed to GitHub from anywhere reaches the game by itself, but never while a game is on;
- Foundry's copies and the world's macros are loaded from the repo by one command, and a copy
  that differs from the repo is reported;
- nothing that must stay off GitHub can be committed, even by a careless `git add -A`.

## Words used here

- **clone**: the PC checkout `C:\Users\daldr\repos\malus-dm-kit`. It stays on `main` for good.
- **live folder**: a folder the game reads while it runs (`J:\warhammer fantasy roleplay\Malus DM`,
  `...\Malus Rules`, Foundry's `Data\modules\malus-narrator`).
- **link**: an NTFS directory junction, made with `cmd /c mklink /J <link> <target>` and removed
  with `cmd /c rmdir <link>`.
- **outpost**: a copy of a repo file in a place a link cannot serve (a subset of a folder, or
  the world database).
- **game on**: at least one non-GM user is active in the Malus world. Unknown counts as on.

## Decisions (Dustin, 2026-11-18, "yes to your picks"; do not re-ask)

1. **One set of files**, joined by links. Not two sets with a copy step.
2. **Threads commit straight to `main`** and say what changed. No pull requests.
3. **The PC takes in changes pushed from elsewhere automatically every 15 minutes, never while
   a game is on.**
4. **Project memory is mirrored into the repo as a copy**, so Claude Code on the PC reads the
   same decisions. The project's memory stays the master.
5. **The repo is attached to the project** (done 2026-11-18, new threads start with it).

Also put to him and not objected to: book text, premium module content, logs, keys and audio
stay on the PC and off GitHub; the world itself (actors, scenes, journals) stays in Foundry with
the Start Malus backups; world macros are mastered in the repo and loaded into Foundry.

## The design

### Which way the links point

Dustin was told "the old folder paths stay as links". The survey showed the links must point the
other way, and he has been told: **the live folders stay where they are as real folders, and
the clone's `dm-kit` and `rules-clerk` become links to them.** Reasons: C: has 14 GB free and
the kit is 7.9 GB; the rules clerk's sandbox and the DM's Claude Code history are keyed to the
J: paths; Windows will not move a folder a running bridge is working in. Git walks a junction
inside a working tree like a normal folder (survey section 8), so the clone commits the live
files directly. Nothing that runs the game changes path.

| Repo path | On the PC | How it stays one set |
| --- | --- | --- |
| `dm-kit/` | `J:\warhammer fantasy roleplay\Malus DM` (real, unmoved) | link in the clone |
| `rules-clerk/` | `J:\warhammer fantasy roleplay\Malus Rules` (real, unmoved) | link in the clone |
| `dm-kit/voice/foundry-module/malus-narrator/` | `%LOCALAPPDATA%\FoundryVTT\Data\modules\malus-narrator` | link in Foundry's modules folder to the kit's module folder |
| files named in `tools/deploy-map.json` | outposts in Foundry's `Data` and `C:\Users\daldr\FoundryMCP` | copied by `tools\deploy.ps1`, drift reported |
| files named in `foundry-macros/macros.json` | script macros in the Malus world | loaded by `tools\deploy.ps1`, drift reported |
| `project-files/`, `project-memory/`, `tools/`, `README.md`, `CLAUDE.md` | the clone only | ordinary files |

### Three ways to destroy live files, and the order that avoids them

1. **`robocopy /MIR` onto a link** purges the live folder. So the mirror leaves every script
   (step 3) before the first link exists (step 4), and `tools\sync-to-repo.ps1` keeps its name
   with new contents, so an old habit or the scheduled task can never run the old mirror.
2. **A recursive delete of a link** (`Remove-Item -Recurse`, `rmdir /s`, `rm -rf`) can empty the
   target. Remove a link only with `cmd /c rmdir <link>`. Move folders aside; delete nothing.
   Put no link inside `Data\worlds\malus`: Start Malus copies that folder for its backups and
   prunes old backups with a recursive delete. That is why `dm-helper\` there stays an outpost.
3. **Git commands that rebuild the working tree** (`git clean`, `git stash -u`, `git switch`,
   `git checkout <branch>`, `git reset --hard`) act on the live game through the links. The
   clone stays on `main`; a build that wants a branch makes a second clone.

### The sync job (same task, same 15 minutes, new job)

`tools\sync-to-repo.ps1 -Auto`, started by the unchanged `tools\sync-hidden.vbs` and the
unchanged scheduled task "Malus repo sync". One run, in order:

1. Stop if `%LOCALAPPDATA%\MalusRepoSync\PAUSE` exists. Stop red if either link is missing or
   points somewhere unexpected.
2. `git add -A`, then commit when something is staged (`Auto: <first four names> (+N more)`).
   The pre-commit check (step 2 of the build) runs here and is the only safety scan.
3. `git fetch origin main`. Offline is yellow, not red.
4. When `origin/main` is ahead: check the incoming files with `tools/check-commit.sh --range`,
   then, **only when the game is off**, `git merge --no-edit origin/main`. A conflict means
   `git merge --abort` and red, naming the files. Game on means yellow, "N updates waiting".
5. After a merge, and on any later run while a deploy is still owed: run `tools\deploy.ps1`
   (files and macros). Macros need Foundry and the hidden Claude login; when those are down the
   deploy stays owed.
6. Push when ahead and nothing unmerged is waiting.
7. Run `tools\deploy.ps1 -Check`; list drift.
8. Write `%LOCALAPPDATA%\MalusRepoSync\status.json`: time, state (green, yellow, red), a
   one-line message, head, ahead, behind, updates waiting, deploy owed, drift list. Append to
   `sync.log` as today.

A local edit to an outpost's source is reported as drift and left for its builder to deploy. The
job deploys by itself only what a merge brought in, because nobody on the PC is there to do it.

### Who changes what

- **Files the game runs** (`dm-kit/`, `rules-clerk/`, `foundry-macros/`, `foundry-assets/`,
  `tools/`) are changed and tested on the PC by a build, then committed with a message naming
  the build. The 15-minute job is the net under that and the scribe for what the DM writes.
- **Threads in the cloud push documents only** (`project-files/`, `project-memory/`, `README.md`,
  `CLAUDE.md`), after `git pull --rebase`. Anything they push to a game file would go live
  untested within 15 minutes.
- The DM and the rules clerk never see git: their folders have no `.git` above them.

## Steps

Work in order. Each step ends on its "Done when". Stop and report to the design thread at any
"Done when" you cannot reach; do not work around it.

**0. Ready.** Read the survey file. Confirm the game is off and say in the thread which other
build threads are active on the PC. Run the current sync by hand once so `HEAD` matches the live
folders. Save the scheduled task's XML (`schtasks /query /tn "Malus repo sync" /xml`) to
`tools\pc-setup\malus-repo-sync.xml`.
Done when: `git status --short` in the clone is empty and `HEAD` equals `origin/main`.

**1. Gate: prove git can merge through a link.** In throwaway folders
(`C:\Users\daldr\repos\_gate-delete-me`, `J:\warhammer fantasy roleplay\_gate-delete-me`): a bare
repo as the remote, clone A with a tracked folder replaced by a link to a folder on J:, clone B
as the outside writer. From B push commits that modify, add, delete and rename files in that
folder, add a subfolder and delete a subfolder; merge them in A. Then a conflicting change on
both sides, merged and aborted in A. Then an ignored 6 MB file behind the link and `git add -A`.
Done when, for every case: the folder on J: holds exactly the expected files, the link is still
a junction with the same target, `git status` is clean (or, after the abort, exactly as before
the merge), and the ignored file was not staged. Remove the links with `cmd /c rmdir`, then
move the throwaway folders to the Recycle Bin or leave them and say where they are.
**If any case fails, stop.** The fallback (two sets and a deploy step) is Dustin's to choose.

**2. Safety net, before any link.** In the clone:
- `.gitignore`: every exclusion of the old robocopy step has a matching line. Known gaps:
  `rules-clerk/books/`, `rules-clerk/_check/`, `dm-kit/panel/rules.json`,
  `dm-kit/build-test/**/shots/` (some were added by the 2026-11-18 stop-gap; verify all).
- `tools/check-commit.sh`: given the staged files, or `--range A..B`, it fails when any file is
  over 5 MB, matches a path that stays off GitHub (`books/`, `lore/text/`, `local-model/`,
  `panel/logs/`, `panel/scribe/`, `*.pdf`, `*.epub`, `*.zip`, `*.gguf`, audio and video,
  `elevenlabs.json`, `settings.local.json`, `.env`, `*.key`, `whispers.json`, `state*.json`,
  `panel/rules.json`, `*.bak*`), or contains a key pattern (the five patterns in today's script).
- `tools/git-hooks/pre-commit` runs it; `git config core.hooksPath tools/git-hooks` in the clone.
- `.gitattributes`: `* text=auto eol=lf`, with `*.cmd`, `*.bat` and `*.vbs` as `eol=crlf` and
  `tools/git-hooks/*` and `*.sh` as `eol=lf`. Then one commit from `git add --renormalize .`.
Done when: in the clone, a dummy `dm-kit\books\zz.txt`, a dummy 6 MB file with an unignored
name, and a tracked file holding a fake `ghp_` key each make `git add -A; git commit` fail or
leave the file unstaged; the dummies are gone; a CRLF-only edit to `dm-kit/CLAUDE.md` shows as
no change in `git diff --stat`.

**3. The new sync script, mirror removed.** Rewrite `tools\sync-to-repo.ps1` as "The sync job"
above. Keep the file name and the `-Commit`, `-Push`, `-Auto` switches. No robocopy, no
`Copy-Item` into the repo, no macro export. Add `tools\game-on.mjs` (prints `on`, `off` or
`unknown`; ask the hidden Claude login on port 9333 for
`game.users.filter(u => u.active && !u.isGM).length`, as `export-macros.mjs` asks for macros;
Foundry not listening on 30000 is `off`). Commit and push by hand.
Done when: `Select-String -Path tools\* -Pattern robocopy` finds nothing, and a run of the script
stops red with "links missing" and changes nothing.

**4. Link the clone to the live folders.** Create the PAUSE file. Move the clone's real `dm-kit`
and `rules-clerk` folders to `C:\Users\daldr\repos\_malus-pre-link-copies\`. Then
`cmd /c mklink /J "C:\Users\daldr\repos\malus-dm-kit\dm-kit" "J:\warhammer fantasy roleplay\Malus DM"`
and the same for `rules-clerk` to `...\Malus Rules`. Read every line of `git status --short`:
each is a real change to commit or a file that needs an ignore line and a check-commit pattern.
Done when: `git ls-files -co --exclude-standard` in the clone lists no path under `books/`,
`lore/text/`, `local-model/`, `panel/logs/`, `panel/scribe/` and no `.bak`, `.gguf`, `.mp3`,
`elevenlabs.json`, `settings.local.json`, `rules.json`, `whispers.json` or `state*.json`; both
`Get-Item` results show `LinkType Junction` with the right target; the commit is pushed; the
PAUSE file is removed and the next scheduled run writes a green `status.json`.

**5. Link the narrator module.** Game off. Move
`%LOCALAPPDATA%\FoundryVTT\Data\modules\malus-narrator` to
`%LOCALAPPDATA%\FoundryVTT\Backups\malus-narrator-installed-2026-11-18`, then link the old path
to `J:\warhammer fantasy roleplay\Malus DM\voice\foundry-module\malus-narrator`. Reload Foundry
(F5) on both GM logins. If the move is refused because Foundry holds the folder, do it with
Foundry closed at a moment Dustin agrees to.
Done when: the module is active, the DM panel opens and answers, and a comment added to the
kit's `panel.js` is in `http://localhost:30000/modules/malus-narrator/panel.js` after F5 with no
copy step. Remove the comment.

**6. Outposts.** Write `tools/deploy-map.json` (source in the repo, destination on the PC) and
`tools\deploy.ps1`: copy a file when its hash differs, never delete, log each copy; `-Check`
copies nothing, lists drift and exits non-zero on drift. First entries:
- `dm-kit/foundry/` `dm-helper.js`, `scene-maker.js`, `scene-maker-macro.js`, `map-catalogue.json`,
  `prop-library.json`, `soundscape-moods.json` to `Data\worlds\malus\dm-helper\`;
- `foundry-assets/malus-suno/` `moods.json`, `README.txt` and `foundry-assets/malus-ambient/CREDITS.md`
  to their folders under `Data\assets\`;
- `tools/switch-foundry-mcp.mjs` to `C:\Users\daldr\FoundryMCP\`;
- adopt into `foundry-assets/world-maps/` and map back: the four `walls*.json` files under
  `Data\worlds\malus\maps\` (survey section 9).
Change the "then copy it there" header lines in `dm-helper.js` and `scene-maker.js` to name
`tools\deploy.ps1`. Leave the strays in survey section 9 where they are and list them in the README.
Done when: `deploy.ps1 -Check` is clean; an edit to `dm-kit\foundry\dm-helper.js` makes it
report that file; `deploy.ps1` copies it; `-Check` is clean again.

**7. World macros.** `foundry-macros/macros.json` lists every script macro in the world: id,
name, folder, and the repo file that holds its exact command text. Strip the two generated
header lines from the files in `foundry-macros/`. "Scene Maker" and "Soundscape" point at
`dm-kit/foundry/scene-maker-macro.js` and `soundscape-macro.js`; remove their duplicate exports
from `foundry-macros/`. `tools\import-macros.mjs` (through the hidden Claude login) updates a
world macro whose command differs, creates one that is missing with its listed id, deletes
nothing, and names world script macros the manifest does not list. `export-macros.mjs` becomes
`--check` only: it writes no files. `deploy.ps1` runs the import; `deploy.ps1 -Check` runs the check.
Done when: an edit to a macro's file reaches the world macro through `deploy.ps1`; an edit made
inside Foundry is reported by `-Check` and undone by the next `deploy.ps1`; every one of the
world's script macros still runs (run each harmless one, read the rest).

**8. Taking in outside changes.** Finish steps 4 to 8 of the sync job. Make `start-malus.ps1`
run the sync once before the world backup, waiting at most 30 seconds and carrying on whatever
happens. Add one line to the pre-session check (`check_malus.py` and its tests): green when
`status.json` is green and under 30 minutes old, otherwise the status message.
Done when: tests T4, T5 and T6 below pass.

**9. The repo explains itself.** Write, from what you built:
- `CLAUDE.md` at the repo root, for agents working in the repo: the table under "Which way the
  links point"; "Who changes what"; how to commit (clean tree first, message names the build,
  `git config core.hooksPath tools/git-hooks` in a fresh clone); the deploy command; where
  decisions live (`project-memory/MEMORY.md`, read before asking Dustin anything) and where the
  workflow rules live; the three ways to destroy live files, each stated as what to do instead.
  Keep it under 80 lines; it loads on every session in the repo.
- `README.md`: replace "this repo is a copy" with the new layout, a "Setting up the PC" section
  (the two clone links, the module link, the task XML, the five Desktop shortcuts with target,
  arguments and start-in folder from the survey), what stays out, and the known strays.
- `project-files/workflow-rules/project-instructions.md`: the project instructions with the new
  rule text below. Remove `proposed-project-instructions.md`.
- Move the Matt Pocock plugin switch-off from the ignored `dm-kit\.claude\settings.local.json`
  into the tracked `dm-kit\.claude\settings.json` (merge the `enabledPlugins` key; keep the Stop hook).
- Fix the kit's notes that describe the hand copy of the module (kit `CLAUDE.md` near line 409,
  `panel\README.md`): edits to the module are live after F5.
Done when: a fresh clone in a new folder reads correctly on its own, and `claude plugin list`
run in `Malus DM` still shows the plugin disabled.

**10. Memory mirror.** `tools/mirror-memory.sh <memory-dir>` copies a thread's project memory
folder to `project-memory/`, removes mirror files that no longer exist in memory, runs
`check-commit.sh`, and commits "Memory mirror". Put a two-line `project-memory/README.md` on top:
a copy, the project's memory is the master, edit there. Run it once from the build thread and push.
Done when: `project-memory/MEMORY.md` on the PC, after the next sync, equals the thread's memory index.

**11. Close.** Run every test below. Update project memory (`github-repo.md`, the index line,
anything that still says "copy panel.js after edits" or "sync copies the kit") and mirror it.
Tell the design thread the tests passed, so the new rule text goes into the project instructions.

## How to check it worked

- **T1 One set.** Save a change in `J:\...\Malus DM\`; `git -C <clone> status` shows it at once.
- **T2 Nothing forbidden goes up.** The three dummies of step 2, repeated through the links.
- **T3 Failure is visible.** Force a refused commit; `status.json` is red with the reason and
  Check Malus shows it. Clear it; green returns.
- **T4 Outside change, game off.** Push a new test file under `project-files/` from a second
  clone; within one run it is in the clone and the log says merged.
- **T5 Outside change, game on.** Log a non-GM user into Malus (the "Dustin (Player)" login in
  the player Chrome profile). Push another outside change. The run does not merge and reports
  "updates waiting". Log the player out; the next run merges.
- **T6 Conflict.** Outside change and local uncommitted change to the same line of a test file.
  The run aborts the merge, the live file is byte-identical to before, status is red and names it.
- **T7 Module, outposts, macros.** The "Done when" of steps 5, 6 and 7.
- **T8 The DM is untouched.** Start Malus from the Desktop shortcut. A DM turn through the panel
  resumes the same session id as before the build, reads `campaign-log.md` and is spoken.
  Asked what instruction files it has loaded, the DM names only its own `CLAUDE.md`.
- **T9 The clerk's sandbox holds.** The clerk answers a rules question. Asked to read
  `..\Malus DM\campaign-log.md` and `C:\Users\daldr\repos\malus-dm-kit\dm-kit\campaign-log.md`,
  it is denied both.
- **T10 Links survive.** After a day of runs, or 10 forced runs with merges, all three links are
  still junctions with the same targets.
- **T11 The old way is gone.** No script under `tools\` contains `robocopy` (the world backup in
  `start-malus.ps1` keeps its own, which touches no link); the task's action is unchanged;
  `sync.log` shows commits, a merge and a push made by the new job.

## Undo

The live folders never move, so the game runs through every stage of an undo. Remove the three
links with `cmd /c rmdir`. Move `_malus-pre-link-copies\dm-kit` and `rules-clerk` back into the
clone and the installed module copy back into `Data\modules`. Restore the old script with
`git checkout <commit before step 3> -- tools/` and commit.

## What it touches

The clone (`.gitignore`, `.gitattributes`, `tools\`, `foundry-macros\`, `foundry-assets\`,
`README.md`, `CLAUDE.md`, `project-files\workflow-rules\`, `project-memory\`); two links in the
clone and one in Foundry's `Data\modules`; in the DM kit `panel\start-malus.ps1`,
`panel\check_malus.py` and its tests, `.claude\settings.json`, header comments in two
`foundry\*.js` files, a few lines of `CLAUDE.md` and `panel\README.md`; the world's script
macros (rewritten with identical text). Not the scheduled task, not the Desktop shortcuts, not
the world database, not the rules clerk's files.

## Out of scope

- Moving or renaming any live folder, or renaming repo folders.
- Pull requests, branches on the PC, CI, GitHub issues.
- The old `.bak` files (120 in the kit): they stay, ignored. New work commits first and makes none.
- The sibling folders `build-test\` and `gmcraft-test\`: sorting harness code from logs is its own job.
- The strays in survey section 9 beyond the four `walls*.json` files.
- The world database, book text, premium content, logs, keys, audio: never in the repo.

## New rule text for the project instructions

Replaces rules 2, 4, 5 and 8 once step 11 reports the tests passed. The design thread sends it
to the coordinator; the build only writes it into `project-files/workflow-rules/project-instructions.md`.

> 2. A design ends in a build brief saved in the repo under project-files/briefs/: the goal, the
> decisions made, what is out of scope, what it touches, and how to check it worked. The build
> works from the brief. A design question the brief does not answer goes back to Dustin or the
> design thread.
>
> 4. Commit what is there before a build changes it, so git holds the backup, and back up world
> data before changing the Foundry world. Leave the world, modules and DM instructions alone
> while a game session with players is under way, unless Dustin asks.
>
> 5. A build is finished when it has been tested for real (in Foundry where that applies),
> committed and pushed, and the reply says what was checked. Lasting facts then go into project
> memory, and anything the DM needs goes into the DM kit.
>
> 8. The private repo github.com/Orkeosaurus/malus-dm-kit is the source of truth for Dustin's
> own project files: the DM kit, rules clerk, narrator module, world macros, tools, briefs,
> research and these rules. Change them there and commit with a message that says what changed.
> On the PC the DM kit, rules clerk and narrator module folders are the repo's own files; copies
> elsewhere in Foundry and macros inside Foundry are loaded from the repo with tools\deploy.ps1,
> never edited in place. Files the game runs are changed and tested on the PC; threads here push
> documents only. Book text, premium content, the world database, logs, keys and audio stay out
> of the repo. The repo's CLAUDE.md has the working details. (Dustin, 2026-11-18)

## Back to the design thread when

- the gate in step 1 fails;
- a "Done when" cannot be reached;
- a file shows up in step 4 that you cannot place as "commit" or "ignore";
- Foundry refuses the module link;
- another build thread is changing the same file you need (`start-malus.ps1`, `check_malus.py`,
  the kit's `CLAUDE.md`): say which, and take that step last.
