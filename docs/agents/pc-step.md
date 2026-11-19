# The PC step

A cloud thread has pushed to `main`. The PC step takes that push onto the PC, deploys it and runs
the real test in Foundry. It is a short Remote Control session started in
`C:\Users\daldr\repos\malus-dm-kit`. It runs things and reports; it writes and edits no repo file.
A fix goes back to the cloud thread as a new commit (workflow rule 8, Dustin, 2026-11-19).

Run each command from the clone's top folder, spelled exactly as below, one per call. The
allow-list at the end matches these spellings; another spelling of the same command is outside it
and puts an approval prompt in front of Dustin.

## Steps

1. **Is a game on?** `node tools/game-on.mjs` prints `on`, `off` or `unknown`.
   Done when it prints `off`. On `on`, stop and report: the push waits until the players leave
   (workflow rule 4), and the sync job brings it in then. On `unknown`, Foundry is up but the
   hidden Claude login cannot answer: report that and stop.

2. **Take the push in.**
   `powershell -NoProfile -ExecutionPolicy Bypass -File tools/sync-to-repo.ps1 -Commit -Push`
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

4. **Test for real.** Run every check the build's brief lists under "how to check it worked".
   Back up the world first when a check changes it (Start Malus makes a dated backup).
   - Unit tests: `python -m unittest discover -s dm-kit/panel -p "test_*.py"`.
   - Foundry test scripts come with the push, under `dm-kit/build-test/<build>/`, written by the
     cloud build to drive the hidden Claude login (`tools/claude-login.mjs`). The PC step runs
     them: `node dm-kit/build-test/<build>/<script>`.
   - A narrator module edit shows after a reload (F5) in Foundry. A test script reloads the hidden
     Claude login's own page; Dustin's Gamemaster window is his to reload.
   Done when every check in the brief has a written result, pass or fail, with the exact output
   of each failure.

5. **Report** to the cloud thread: the commit tested, each check and its result. A failure is
   fixed in the cloud and comes back through this step.

## Fewer approval prompts (for Dustin)

The PC step uses the same few commands every time, so they can be allowed once and never asked
again. Two ways, both in Dustin's hands: a thread cannot set this up. On 2026-11-19 Dustin chose
"set it up for me" and the PC refused the write ("Writing to .claude is not permitted via remote
tools"). That block is deliberate; leave it standing and use one of the two ways below.

- **Easiest:** the first time each command asks, pick "Yes, and don't ask again". Claude Code
  saves the rule in the clone's `.claude\settings.local.json` by itself.
- **All at once:** Dustin saves the block below himself as
  `C:\Users\daldr\repos\malus-dm-kit\.claude\settings.local.json` (the `.claude` folder is not
  there yet). That file stays on the PC
  (`.gitignore` keeps it out of git) and counts only for sessions started in the clone. Keep these
  rules out of the user-level `C:\Users\daldr\.claude\settings.json`: rules there would also
  loosen the DM and the rules clerk, which run from their own folders.

```json
{
  "permissions": {
    "allow": [
      "PowerShell(node tools/game-on.mjs)",
      "PowerShell(powershell -NoProfile -ExecutionPolicy Bypass -File tools/sync-to-repo.ps1 *)",
      "PowerShell(powershell -NoProfile -ExecutionPolicy Bypass -File tools/deploy.ps1 *)",
      "PowerShell(python -m unittest *)",
      "PowerShell(node dm-kit/build-test/*)",
      "Bash(node tools/game-on.mjs)",
      "Bash(powershell -NoProfile -ExecutionPolicy Bypass -File tools/sync-to-repo.ps1 *)",
      "Bash(powershell -NoProfile -ExecutionPolicy Bypass -File tools/deploy.ps1 *)",
      "Bash(python -m unittest *)",
      "Bash(node dm-kit/build-test/*)"
    ],
    "deny": [
      "PowerShell(git clean *)",
      "PowerShell(git reset --hard *)",
      "PowerShell(git stash *)",
      "PowerShell(git switch *)",
      "PowerShell(git checkout *)",
      "Bash(git clean *)",
      "Bash(git reset --hard *)",
      "Bash(git stash *)",
      "Bash(git switch *)",
      "Bash(git checkout *)"
    ]
  }
}
```

The rules come twice because Claude Code on Windows has two shells (PowerShell first, Git Bash
second) and each has its own list. The `deny` half is the repo `CLAUDE.md` never-list for git:
those commands are refused outright in the clone. Rule syntax checked against the Claude Code
permissions page on 2026-11-19; the block itself is not yet tried on the PC.

Three prompts stay by design: starting the Remote Control session, anything outside the list, and
any edit to a file.

Not built yet: one runner in `tools/` for Foundry test scripts. Until a build's test scripts live
under `dm-kit/build-test/<build>/` and run with plain `node`, their commands vary and still ask.
