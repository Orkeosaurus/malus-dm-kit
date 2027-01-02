# The PC step

A cloud thread has pushed to `main`. The PC step takes that push onto the PC, deploys it and runs
the real test in Foundry. It is a short Remote Control session started in
`J:\Malus\repos\malus-dm-kit` (the old `C:\Users\daldr\repos` is a link the Claude app does not offer). It runs things and reports; it writes and edits no repo file.
A fix goes back to the cloud thread as a new commit (workflow rule 8, Dustin, 2026-11-19).

Run each command from the clone's top folder, spelled exactly as below, one per call. The
allow-list (`.claude/settings.json`) matches these spellings; another spelling of the same command
is outside it and puts an approval prompt in front of Dustin.

## Steps

0. **Hold the nightly run off** (once it is switched on; `hold.mjs --status` says). `node dm-kit/build-test/nightly/hold.mjs "<the build>"` (brief
   `project-files/briefs/nightly-tests.md`). The nightly run of the tests stays away for 4 hours, and a run that is at
   work stops after the script it is in: done when it prints `PASS`. It also sees a PC step by itself (a session in the
   clone that wrote in the last 45 minutes), so this is for the step's first minutes. Last command of the step:
   `node dm-kit/build-test/nightly/hold.mjs --release`.

1. **Is a game on?** `node tools/game-on.mjs` prints `on`, `off` or `unknown`.
   Done when it prints `off`. On `on`, stop and report: the push waits until the players leave
   (workflow rule 4), and the sync job brings it in then. On `unknown`, Foundry is up but the
   hidden Claude login cannot answer: run `node tools/start-foundry.mjs` (below), then ask again.
   When the test needs Foundry and it is closed (`off` with nothing on port 30000), run it too.

   **Foundry closed, or the hidden login out?** `node tools/start-foundry.mjs` (from the clone's top folder).
   With Foundry closed it runs Start Malus without its check page (sync, dated world backup, DM bridge,
   Foundry on Malus), waits up to 8 minutes for the world (G: is a USB disk that can take a minute to wake),
   then logs the passwordless "Claude" Gamemaster user in. With Foundry running it only brings the Claude
   login back, and refuses when more than one user is connected. (Since #168 the bridge brings that login back by itself
   when no window has been the table for a minute: `GET /login-watch`. A test that keeps it out for longer on purpose
   holds that off first, `POST /login-watch {"hold": true}`, and lets it go after.) It never opens Setup, never logs in as
   Dustin's own Gamemaster user and never uses a password. Done when it prints `PASS`; on `FAIL`, report its line.
   Dustin's own Foundry window opens on his desktop at the join page;
   a check that needs *his* Gamemaster window (sound, the DM's voice) still waits for him to log in there.
   That window is also Foundry's server: closing it stops the game for every login (it cut a test off on
   2026-12-31). A test that needs his Gamemaster out asks for "leave Foundry open at the login page, not
   logged in", never for the window closed.

2. **Take the push in.**
   `powershell -NoProfile -ExecutionPolicy Bypass -File tools/sync-to-repo.ps1 -Commit -Push`
   Run this one in PowerShell: from Git Bash it ends red ("mingw64\bin\bash.exe" not found; nothing is wrong with the repo).
   One run commits what the DM wrote on the PC, checks the incoming commits, merges them, deploys
   what they brought and pushes. Use it in place of `git pull`: a bare pull skips the game check
   and the commit check, and trips over files the DM has written.
   Done when the run ends `Status green` and `git log --oneline -5` shows the cloud commit.
   Stop and report the line it printed when it says `Paused` (another build holds the sync; leave
   its `PAUSE` file alone), `Merge conflict, aborted` (name the files; the cloud thread untangles
   it, see the repo `CLAUDE.md`), or anything red.

3. **Deploy check.** `powershell -NoProfile -ExecutionPolicy Bypass -File tools/deploy.ps1 -Check`
   Done when it prints `clean`. On a `DRIFT:` line, or when step 2 said `Deploy owed`, run
   `powershell -NoProfile -ExecutionPolicy Bypass -File tools/deploy.ps1` (Foundry running, the
   hidden Claude login up), then the check again.
   Then `node dm-kit/build-test/reload-gm/reload-gm.mjs --if-stale`: it reloads Dustin's Gamemaster
   window when that window runs narrator module files older than the ones on disk, and waits until it
   is back (brief `project-files/briefs/reload-gm-window.md`); the window fetches the module's files again past its
   browser's cache before it reloads (2026-11-28). Done when it exits 0 with a `PASS` line
   (or `INFO no Gamemaster window is open`). It refuses while a player is logged in; on `FAIL ... Not now`, Dustin
   stopped it at the PC: ask him when to go on.

4. **Test for real.** Run every check the build's brief lists under "how to check it worked".
   Back up the world first when a check changes it (Start Malus makes a dated backup). World backups live in
   `J:\Malus Backups\`, never on B: with the world itself and never on C:; a copy made by hand goes in its `malus-world-builds`. (A database that a put-back moved aside
   stays on B:, in `B:\Malus\FoundryVTT\set-aside`: `docs/agents/world-put-back.md`. The one
   other exception is the weekly zip in OneDrive, `tools/weekly-copy.mjs`, which OneDrive empties once it is online.)
   - Unit tests: `python -m unittest discover -s dm-kit/panel -p "test_*.py"`. (Since #213 they keep their state
     in a folder of their own, so a guided tutorial under way on the PC is left alone.)
   - Foundry test scripts come with the push, under `dm-kit/build-test/<build>/`, written by the
     cloud build to drive the hidden Claude login (`tools/claude-login.mjs`). The PC step runs
     them: `node dm-kit/build-test/<build>/<script>`.
   - A PC test is silent. First `node dm-kit/build-test/background-sounds/test-beds.mjs --switch off` and
     `node dm-kit/build-test/background-sounds/test-fight-sounds.mjs --switch off` (the places' sounds, the fights'), and both with
     `--switch on` as the last commands, whatever the tests said. (`fight-lib.mjs` turns the fights' off by itself too.)
   - A test that puts its own scenes, actors or journals in the sandbox flags each with a world flag
     `<name>Test` (`movementTest`, `placementTest`) and bins them with its own `--cleanup`. While
     one is there, "Sandbox setup" `build` refuses, naming them (2026-11-28: a build used to delete
     another build's test pieces). The build bins, it never deletes. A test script that runs the
     build passes that refusal on as a FAIL; the fix is the other build's clean-up, never `force`.
   - A narrator module edit shows after a reload (F5) in Foundry. A test script reloads the hidden
     Claude login's own page; the Gamemaster window is reloaded by
     `node dm-kit/build-test/reload-gm/reload-gm.mjs` (step 3), never by asking Dustin for F5. When a
     test says that window runs old code, run it again (without `--if-stale`). After any reload the
     window's sound waits for one click there: only a check that needs its sound asks Dustin for a click.
   - World change files come with the push, in `world-changes/` (`docs/agents/world-change.md`).
     Run each one the build names, in its order: `node tools/world-change.mjs run <file>`. When
     unsure, `look` or `rehearse` first; both write nothing. The run takes its own world backup.
   - Pictures: `node tools/world-change.mjs picture <scene name>` draws hidden tokens and secret
     doors too. Open it and judge it yourself. Only a sandbox or test scene's picture may go to
     Dustin (the output says which); for any other scene report in words and name no hidden thing
     (decision 9 of the World CLI brief).
   Done when every check in the brief has a written result, pass or fail, with the exact output
   of each failure.

5. **Report** to the cloud thread: the commit tested, each check and its result. A failure is
   fixed in the cloud and comes back through this step.

## Fewer approval prompts

The PC step uses the same few commands every time, so they are allowed once for good in the
repo's `.claude/settings.json` (Dustin, 2026-11-19: "put it in the repo"). The file reaches the
PC with the next pull and counts for sessions started in the clone. It is the only list; change
it there.

- The rules come twice because Claude Code on Windows has two shells (PowerShell first, Git Bash
  second) and each has its own list. Rule syntax checked against the Claude Code permissions page
  on 2026-11-19.
- **A change to that file changes what runs on Dustin's PC without asking him. Make one only on
  his word**, and keep every rule as narrow as the command it is for.
- It holds no `deny` rules: cloud threads load the same file and need `git checkout` and its kin.
  The never-list in the repo `CLAUDE.md` still binds every session in the PC clone.
- Not yet seen working on the PC. Claude Code holds a repo's allow rules until the folder is
  trusted, so the first PC step after 2026-11-19 may ask Dustin to trust the clone once. That
  PC step reports whether the five commands ran without a prompt; write the answer here.
- The sixth, `node tools/world-change.mjs *` (both shells), came with the World CLI build on
  Dustin's word (2026-11-19, decision 5). `node tools/world-cli/install.mjs` is left off on purpose:
  installing, pairing and taking World CLI out ask Dustin each time.
- The seventh, `node dm-kit/panel/claude-login.mjs` (both shells, exactly that, no arguments), on
  Dustin's word 2026-11-26 (thread "Build NPC state and movement", "Allow that command for good"):
  it brings the hidden Claude login back when `game-on.mjs` prints `unknown` because the login is
  on /join or Foundry's "Critical Failure!" page. Run it only when no player is in the game.
  Since 2026-12-19 it asks the old hidden Edge to close (so it writes its storage out) and starts the new one
  through Windows, outside the Claude app (`project-files/briefs/hidden-login-storage.md`): a restart from a PC
  step keeps the login's storage, World CLI's pairing included.
- The eighth, `node tools/start-foundry.mjs` (both shells, exactly that), on Dustin's word 2026-12-03 (thread
  "Launch Foundry and log in as GM", card "Yes, allow it for good"): starts Foundry and the hidden Claude login
  when they are down, so a PC step no longer waits for him to press Start Malus.
- A thread cannot write Claude settings on the PC directly: the device tools refuse
  ("Writing to .claude is not permitted via remote tools", tried 2026-11-19). The repo file is
  the way in. Keep these rules out of the user-level `C:\Users\daldr\.claude\settings.json`:
  rules there would also loosen the DM and the rules clerk, which run from their own folders.

**Start it through Windows.** A Remote Control session runs inside the Claude app, a packaged Windows app: what
it starts sees `%LOCALAPPDATA%` through the app's private copy (`AppData\Local\Packages\Claude_*\LocalCache\Local`),
where new files land and are read first. So anything a PC step starts that keeps state under `%LOCALAPPDATA%` and
is also used from outside the app (a browser profile, Foundry, the bridge) starts through Windows
(`Win32_Process.Create`, as `tools/start-foundry.mjs` and `dm-kit/panel/claude-login.mjs` do), never as a child of
the session. Reading such a folder from the session (or the device folder tools) shows the app's copy in front of
the real files, so judge a store by what the program itself reads back (2026-12-19).

Three prompts stay by design: starting the Remote Control session, anything outside the list, and
any edit to a file.

The runner for Foundry test scripts is `tools/nightly-tests.mjs` (brief `project-files/briefs/nightly-tests.md`): the
silent, sandbox-only scripts on its list, once a night when nobody uses the PC or the game, its report in
`dm-kit/build-test/nightly/report.md`. A PC step starts it by hand as `node dm-kit/build-test/nightly/run.mjs --now ...`.
A build's new test script goes on the list (`tools/nightly/nightly.json`) when it is silent, works in the sandbox only,
takes no DM turn and needs nobody at the PC.
