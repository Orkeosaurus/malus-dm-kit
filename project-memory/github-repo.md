---
name: github-repo
description: The private repo Orkeosaurus/malus-dm-kit is the source of truth for Dustin's own Malus files (BUILT 2026-11-18) - how it is linked to the PC, the 2026-11-19 rule that all work happens in the repo and the PC only pulls, deploys and tests, the never-do list, and his five decisions
metadata:
  type: project
  modified: 2026-11-18T06:46:12.526Z
---

**Repo:** https://github.com/Orkeosaurus/malus-dm-kit (private, branch main), attached to the project, so cloud threads start with a current copy. PC clone: `C:\Users\daldr\repos\malus-dm-kit`. Its own `CLAUDE.md` and `README.md` hold the working details; read them before touching it.

**Dustin:** 2026-11-17 "put this project in a repo", "update the repo as work is being done"; 2026-11-18 "make the repo the source of truth". His five decisions ("yes to your picks"; do not re-ask): (1) ONE set of files joined by links, no copy step; (2) threads commit straight to main, no pull requests; (3) the PC takes in outside changes automatically every 15 min, NEVER while a game is on; (4) project memory is mirrored into the repo as a copy (memory stays the master); (5) the repo is attached to the project.

**BUILT 2026-11-18** (design in thread "Set standing workflow rules and skills", build in "Make the repo the source of truth"; brief `project-files/briefs/repo-source-of-truth.md` in the repo; steps 0-11 and tests done):
- On the PC the clone's `dm-kit` and `rules-clerk` are NTFS junctions to the live folders `J:\warhammer fantasy roleplay\Malus DM` and `...\Malus Rules`; Foundry's `Data\modules\malus-narrator` is a junction to the kit's module folder (an edit is live after F5).
- Other copies in Foundry's Data and `C:\Users\daldr\FoundryMCP`, and the world's script macros (`foundry-macros/macros.json`), are loaded with `tools\deploy.ps1` (`-Check` reports drift). Never edit a copy or a macro inside Foundry.
- Task "Malus repo sync" (every 15 min, `tools\sync-to-repo.ps1 -Auto`): commits what the DM writes, takes in outside commits only when no player is in the game, deploys, pushes, writes `%LOCALAPPDATA%\MalusRepoSync\status.json` (Check Malus shows it). Hold it off with a `PAUSE` file there.
- A pre-commit hook (`tools/check-commit.sh`) refuses big files, book text, models, logs, keys, audio, .bak. Fresh clone: `git config core.hooksPath tools/git-hooks`.

**Who changes what (CHANGED by Dustin 2026-11-19: "change rule 8 to the github repo", "its the source of truth"):** all work happens in the GitHub repo. Cloud threads write every file, game files included, and push to main after `git pull --rebase origin main` (from a `claude/...` thread branch: `git push origin HEAD:main`). The PC only pulls, deploys and tests, in a short Remote Control "PC step"; no repo file is written or edited there, and a failed test is fixed in the cloud. This replaces the 2026-11-18 rule "game files change on the PC only, cloud threads push documents only". Details, the allow-list suggestion and what is still made on the PC: [[pc-step]]. New briefs and research go in `project-files/` in the repo (the copies under /mnt/project-files are the old home).

**Never, through the links (each acts on the live game files):** no `robocopy /MIR` onto the clone; no recursive delete of a link (remove only with `cmd /c rmdir <link>`); no `git clean`, `stash -u`, `reset --hard`, `switch` or `checkout` in the PC clone; no link inside `Data\worlds\malus`.

**Never in the repo (Dustin, 2026-11-17):** book PDFs and extracted book or novel text, premium module content, third-party modules, the world database and backups, logs and DM chat history, keys, audio, .bak files, model files. Digests and the novel index ARE in.

**Memory mirror:** `project-memory/` (top level) is a copy of THIS project memory, made by `tools/mirror-memory.sh <memory-dir> --push` from a cloud thread after it changes memory. `project-memory/pc/` holds the PC's own Claude Code notes (a different memory, master on the PC).

Related: [[pc-step]], [[workflow-rules-and-skills]], [[thread-resolve-rule]], [[dm-play-setup]], [[dm-folder-plugins]]
