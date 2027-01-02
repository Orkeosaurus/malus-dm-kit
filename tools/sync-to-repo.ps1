# The sync job. This clone is the source of truth: dm-kit\ and rules-clerk\ are links (NTFS
# junctions) to the live folders on J:, so a file saved in the DM kit is already a change here.
# Nothing is copied into the repo. One run:
#   1. stop if PAUSE exists; stop red if a link is missing or points elsewhere
#   2. git add -A, commit when something is staged (the pre-commit hook is the safety scan)
#   3. git fetch origin main (offline is yellow)
#   4. outside changes waiting: check them with check-commit.sh --range, then merge them,
#      only when no game is on (tools\game-on.mjs; unknown counts as on). A conflict is aborted.
#   5. after a merge, and on later runs while it is still owed: tools\deploy.ps1
#   6. push when ahead and nothing unmerged is waiting
#   7. tools\deploy.ps1 -Check: list drift
#   8. once a day, a look at when Claude Code's sign-in ends (dm-kit\panel\sign_in_look.py; review 2027-01-02): under
#      10 days is in the status's message (signed out: yellow), and its warning page opens once a day when no game is
#      on (-Auto only)
#   9. write J:\Malus\MalusRepoSync\status.json (green, yellow, red) and append to sync.log;
#      stuckChecks there counts Git Bash processes of check-commit.sh over 10 minutes old (none expected)
#
# Usage:  powershell -NoProfile -ExecutionPolicy Bypass -File tools\sync-to-repo.ps1 [-Commit] [-Push] [-Auto]
#   (none)   report only: links, what is uncommitted, waiting and owed; commits, merges and pushes nothing
#   -Commit  also commit local changes and take in outside changes (game off only)
#   -Push    also push
#   -Auto    what the scheduled task "Malus repo sync" uses (via tools\sync-hidden.vbs, every
#            15 minutes): -Commit -Push, quiet, log to sync.log
# Pause it:  create J:\Malus\MalusRepoSync\PAUSE (any content); delete it to resume.
# Never mirror-copy onto this clone, delete it recursively, or run git clean, git stash -u,
# git reset --hard or a branch switch in it: through the links they act on the live game files.
param([switch]$Commit, [switch]$Push, [switch]$Auto)
$ErrorActionPreference = "Stop"
if ($Auto) { $Commit = $true; $Push = $true }

$repo    = Split-Path -Parent $PSScriptRoot
$links   = [ordered]@{
  "dm-kit"      = "J:\warhammer fantasy roleplay\Malus DM"
  "rules-clerk" = "J:\warhammer fantasy roleplay\Malus Rules"
}
$stateDir   = "J:\Malus\MalusRepoSync"
$logFile    = Join-Path $stateDir "sync.log"
$statusFile = Join-Path $stateDir "status.json"
$pauseFile  = Join-Path $stateDir "PAUSE"
$owedFile   = Join-Path $stateDir "deploy-owed"
$lockFile   = Join-Path $stateDir "sync.lock"
$deploy     = Join-Path $PSScriptRoot "deploy.ps1"
$gitExe     = (Get-Command git.exe).Source
$python     = "C:\Users\daldr\AppData\Local\Programs\Python\Python310\python.exe"   # where Python is installed (as Start Malus names it)
$bash       = Join-Path (Split-Path -Parent (Split-Path -Parent $gitExe)) "bin\bash.exe"
New-Item -ItemType Directory -Force $stateDir | Out-Null

$script:level = 0            # 0 green, 1 yellow, 2 red
$script:notes = New-Object System.Collections.ArrayList
$script:info  = [ordered]@{ ahead = 0; behind = 0; waiting = 0; deployOwed = $false; drift = @(); stuckChecks = 0; signIn = "" }

function Say($msg, $color = "Gray") {
  if ($Auto) { Add-Content -Path $logFile -Value ("{0}  {1}" -f (Get-Date -Format "yyyy-MM-dd HH:mm:ss"), $msg) -Encoding UTF8 }
  else { Write-Host $msg -ForegroundColor $color }
}
function Note($lvl, $msg) {           # lvl 1 yellow, 2 red; the message goes into status.json
  if ($lvl -gt $script:level) { $script:level = $lvl }
  [void]$script:notes.Add($msg)
  Say $msg $(if ($lvl -ge 2) { "Red" } else { "Yellow" })
}
function RunGit {                      # returns output lines; exit code in $LASTEXITCODE
  $ErrorActionPreference = "Continue"
  $enc = $null; try { $enc = [Console]::OutputEncoding; [Console]::OutputEncoding = New-Object Text.UTF8Encoding $false } catch {}
  try { & $gitExe -C $repo -c core.quotepath=off @args 2>&1 | ForEach-Object { "$_" } }
  finally { if ($enc) { try { [Console]::OutputEncoding = $enc } catch {} } }
}
function Short($names) {
  $n = @($names); $s = ($n | Select-Object -First 4) -join ", "
  if ($n.Count -gt 4) { $s += " (+$($n.Count - 4) more)" }; $s
}
function CheckRange($range) {          # tools/check-commit.sh --range; exit code in $script:chkCode
  $ErrorActionPreference = "Continue"
  $out = & $bash (Join-Path $PSScriptRoot "check-commit.sh") --range $range 2>&1 | ForEach-Object { "$_" }
  $script:chkCode = $LASTEXITCODE
  $out
}
function StuckChecks {                # Git Bash processes of check-commit.sh over 10 minutes old. A check takes
  try {                                # seconds and gives up at 2 minutes, so any is a leak (36 were found 2026-11-20).
    $cut = (Get-Date).AddMinutes(-10)
    @(Get-CimInstance Win32_Process -Filter "Name = 'bash.exe'" -ErrorAction Stop |
      Where-Object { $_.CommandLine -match 'check-commit\.sh' -and $_.CreationDate -and $_.CreationDate -lt $cut })
  } catch { @() }
}
function GameState {
  $ErrorActionPreference = "Continue"
  $w = & node (Join-Path $PSScriptRoot "game-on.mjs") 2>$null | Select-Object -Last 1
  if ($w -in "on", "off") { $w } else { "unknown" }
}
function RunDeploy([switch]$Check) {   # returns @{ code; lines }
  if (-not (Test-Path $deploy)) { return @{ code = -1; lines = @("deploy.ps1 not built yet") } }
  $ErrorActionPreference = "Continue"
  $a = @("-NoProfile", "-ExecutionPolicy", "Bypass", "-File", $deploy); if ($Check) { $a += "-Check" }
  $out = & powershell.exe @a 2>&1 | ForEach-Object { "$_" }
  @{ code = $LASTEXITCODE; lines = @($out) }
}
function SignInLook {                  # never stops the run: a look that fails is one line in the log
  try {
    $look = Join-Path $repo "dm-kit\panel\sign_in_look.py"
    if (-not (Test-Path $python) -or -not (Test-Path $look)) { return }
    $ErrorActionPreference = "Continue"
    $said = (& $python $look 2>$null | Select-Object -Last 1) + ""
    $code = $LASTEXITCODE
    # Signed out is yellow. A sign-in that ends soon is in the message only: the status stays green, so a PC step's
    # sync run still ends "Status green" (docs/agents/pc-step.md) in the days before Dustin has signed in again.
    if ($said -match '^fail\s+(.+)$') { Note 1 "Claude's sign-in: $($Matches[1]) Fix: open Command Prompt and run claude auth login." }
    elseif ($said -match '^warn\s+(.+)$') {
      $m = "Claude's sign-in: $($Matches[1]) Fix: open Command Prompt and run claude auth login."
      [void]$script:notes.Add($m); Say $m "Yellow"
    }
    $script:info.signIn = ($said -split '\s+')[0]
    if ($code -eq 3 -and $Auto -and (GameState) -eq "off") { & $python $look --show 2>$null | Out-Null; Say "Sign-in warning page opened." }
  } catch { Say "Sign-in look failed: $($_.Exception.Message)" }
}
function WriteStatus {
  $state = @("green", "yellow", "red")[$script:level]
  $msg = if ($script:notes.Count) { $script:notes -join " | " } else { "Up to date." }
  $head = (RunGit rev-parse --short HEAD | Select-Object -Last 1)
  $obj = [ordered]@{ time = (Get-Date).ToString("yyyy-MM-ddTHH:mm:sszzz"); state = $state; message = $msg; head = $head }
  foreach ($k in $script:info.Keys) { $obj[$k] = $script:info[$k] }
  $json = $obj | ConvertTo-Json -Depth 4
  [IO.File]::WriteAllText($statusFile, $json, (New-Object Text.UTF8Encoding $false))
  if ($state -eq "green") { Say "Status green: $msg" "Green" } elseif (-not $Auto) { Say "Status ${state}: $msg" }
}

# One run at a time (the scheduled task, Start Malus and a builder can all start one).
try { $lock = [IO.File]::Open($lockFile, 'OpenOrCreate', 'ReadWrite', 'None') }
catch { Say "Another sync run is busy; skipped."; exit 0 }

function Main {
  # 1. Pause, links, and a clone in a state the job may touch.
  if (Test-Path $pauseFile) { Note 1 "Paused: $pauseFile exists."; return }
  $bad = @()
  foreach ($name in $links.Keys) {
    $p = Join-Path $repo $name
    $i = Get-Item -LiteralPath $p -Force -ErrorAction SilentlyContinue
    $target = if ($i) { (@($i.Target)[0] + "").TrimEnd('\') } else { "" }
    if (-not $i -or $i.LinkType -ne "Junction" -or $target -ne $links[$name]) { $bad += $name }
  }
  if ($bad) { Note 2 "Links missing or wrong: $($bad -join ', '). Nothing done (see the repo README, Setting up the PC)."; return }
  $branch = RunGit symbolic-ref --short HEAD | Select-Object -Last 1
  if ($branch -ne "main") { Note 2 "The clone is on '$branch', not main. Nothing done."; return }
  $gitDir = Join-Path $repo ".git"
  foreach ($f in "MERGE_HEAD", "rebase-merge", "rebase-apply", "CHERRY_PICK_HEAD", "REVERT_HEAD") {
    if (Test-Path (Join-Path $gitDir $f)) { Note 2 "A git operation is half done in the clone ($f). Nothing done."; return }
  }

  # 2. Commit local changes. The pre-commit hook (tools\check-commit.sh) is the safety scan.
  $committedOk = $true
  if ($Commit) {
    $out = RunGit add -A
    if ($LASTEXITCODE -ne 0) {
      $committedOk = $false
      if (($out -join " ") -match "index\.lock") { Note 1 "Git is busy in the clone (index.lock); will retry." }
      else { Note 2 "git add failed: $(($out | Select-Object -First 2) -join ' ')" }
    } else {
      $staged = @(RunGit diff --cached --name-only | Where-Object { $_ -and $_ -notmatch "^warning:" })
      if ($staged.Count) {
        $msgFile = Join-Path $stateDir "commit-message.txt"
        [IO.File]::WriteAllText($msgFile, "Auto: $(Short $staged)`n`n" + ($staged -join "`n") + "`n", (New-Object Text.UTF8Encoding $false))
        $out = RunGit commit -q -F $msgFile
        $code = $LASTEXITCODE
        Remove-Item $msgFile -ErrorAction SilentlyContinue
        if ($code -ne 0) {
          $committedOk = $false
          $why = @($out | Where-Object { $_ -match "^BLOCKED:" })
          if (-not $why) { $why = @($out | Select-Object -First 2) }
          RunGit reset -q | Out-Null     # unstage only; the files on disk are not touched
          if (($out -join " ") -match "check-commit: gave up") {
            Note 1 "The safety check gave up at its time limit; nothing committed, the next run tries again."
          } else {
            Note 2 "Commit refused, nothing committed: $(($why | ForEach-Object { $_ -replace '^BLOCKED: ', '' }) -join '; ')"
          }
        } else { Say "Committed $($staged.Count) file(s): $(Short $staged)" "Green" }
      }
    }
  }

  # 3. Fetch.
  $online = $true
  $out = RunGit fetch -q origin main
  if ($LASTEXITCODE -ne 0) { $online = $false; Note 1 "Offline: could not reach GitHub ($(($out | Select-Object -First 1)))." }

  # 4. Take in outside changes, game off only.
  $behind = [int](RunGit rev-list --count "HEAD..origin/main" | Select-Object -Last 1)
  if ($behind -gt 0) {
    $base = RunGit merge-base HEAD origin/main | Select-Object -Last 1
    $incoming = @(RunGit diff --name-only "$base" origin/main | Where-Object { $_ -and $_ -notmatch "^warning:" })
    $chk = CheckRange "$base..origin/main"
    $chkCode = $script:chkCode
    $game = if ($Commit) { GameState } else { "" }
    if ($chkCode -eq 1) {
      Note 2 "Outside commits hold files that must stay off GitHub: $(($chk | Where-Object { $_ -match '^BLOCKED:' } | ForEach-Object { $_ -replace '^BLOCKED: ', '' }) -join '; '). Not merged."
    } elseif ($chkCode -eq 124) {
      Note 1 "$behind update(s) waiting: the safety check gave up at its time limit. Not merged; the next run tries again."
    } elseif ($chkCode -ne 0) {
      Note 2 "The safety check on the update(s) from GitHub failed (exit $chkCode): $(($chk | Select-Object -Last 1)). Not merged."
    } elseif (-not $Commit) {
      Note 1 "$behind update(s) waiting from GitHub: $(Short $incoming)."
    } elseif (-not $committedOk) {
      Note 1 "$behind update(s) waiting from GitHub until the local commit goes through."
    } elseif ($game -ne "off") {
      Note 1 "$behind update(s) waiting: game $game. They come in when the game is off."
    } else {
      $head0 = RunGit rev-parse HEAD | Select-Object -Last 1
      $out = RunGit merge --no-edit origin/main
      $code = $LASTEXITCODE
      if ($code -eq 0) {
        Say "Merged $behind commit(s) from GitHub: $(Short $incoming)" "Green"
        Set-Content -Path $owedFile -Value "$head0..$(RunGit rev-parse HEAD | Select-Object -Last 1)" -Encoding ASCII
      } elseif (Test-Path (Join-Path $gitDir "MERGE_HEAD")) {
        $conf = @(RunGit diff --name-only --diff-filter=U | Where-Object { $_ -and $_ -notmatch "^warning:" })
        RunGit merge --abort | Out-Null
        $abortCode = $LASTEXITCODE
        Note 2 "Merge conflict, aborted (abort exit $abortCode). Same lines changed here and on GitHub: $(Short $conf)."
      } else {
        $why = @($out | Where-Object { $_ -match "error|fatal" } | Select-Object -First 3)
        Note 2 "Merge refused, nothing merged: $($why -join ' ')"
      }
    }
  }

  # 5. Deploy what a merge brought in (outposts in Foundry's folders and the world macros).
  if ($Commit -and (Test-Path $owedFile)) {
    $game = GameState
    if ($game -ne "off") { Note 1 "Deploy owed, waiting for the game to be off (game $game)." }
    else {
      $d = RunDeploy
      $d.lines | Where-Object { $_ } | ForEach-Object { Say "deploy: $_" }
      switch ($d.code) {
        0  { Remove-Item $owedFile; Say "Deploy done." "Green" }
        -1 { Remove-Item $owedFile }
        3  { Note 1 "Deploy owed: macros wait for Foundry and the hidden Claude login." }
        default { Note 2 "Deploy failed (exit $($d.code)): $(($d.lines | Select-Object -Last 1))" }
      }
    }
  }
  $script:info.deployOwed = [bool](Test-Path $owedFile)

  # 6. Push when ahead and nothing unmerged is waiting.
  $ahead  = [int](RunGit rev-list --count "origin/main..HEAD" | Select-Object -Last 1)
  $behind = [int](RunGit rev-list --count "HEAD..origin/main" | Select-Object -Last 1)
  if ($Push -and $online -and $ahead -gt 0 -and $behind -eq 0) {
    $out = RunGit push -q origin main
    if ($LASTEXITCODE -ne 0) { Note 1 "Push failed, will retry next run: $(($out | Select-Object -First 1))" }
    else { Say "Pushed $ahead commit(s)." "Green"; $ahead = 0 }
  }
  $script:info.ahead = $ahead; $script:info.behind = $behind; $script:info.waiting = $behind

  # 7. Drift between the repo and the copies it deploys.
  $d = RunDeploy -Check
  if ($d.code -eq 2) {
    $script:info.drift = @($d.lines | Where-Object { $_ -match "^DRIFT:" } | ForEach-Object { $_ -replace '^DRIFT:\s*', '' })
    Note 1 "Drift: $(Short $script:info.drift). Run tools\deploy.ps1 after checking."
  } elseif ($d.code -gt 0) { Note 1 "deploy.ps1 -Check failed (exit $($d.code)): $(($d.lines | Select-Object -Last 1))" }

  # 8. Leftover safety checks: counted and logged, never ended here (ending them is Dustin's call).
  $stuck = @(StuckChecks)
  $script:info.stuckChecks = $stuck.Count
  if ($stuck.Count) {
    $oldest = ($stuck | Sort-Object CreationDate | Select-Object -First 1).CreationDate
    Say "Stuck safety checks: $($stuck.Count) Git Bash process(es) of check-commit.sh, the oldest from $($oldest.ToString('yyyy-MM-dd HH:mm'))."
  }

  if (-not $Commit) {
    $dirty = @(RunGit status --porcelain | Where-Object { $_ -and $_ -notmatch "^warning:" })
    if ($dirty.Count) { Say "Uncommitted: $($dirty.Count) path(s): $(Short ($dirty | ForEach-Object { $_.Substring(3) }))" }
  }
}

try { Main } catch {
  Note 2 "Sync error: $($_.Exception.Message)"
} finally {
  SignInLook
  try { WriteStatus } catch { Say "Could not write status.json: $($_.Exception.Message)" "Red" }
  if ($Auto -and (Test-Path $logFile)) {   # keep the log short
    $lines = Get-Content $logFile -Encoding UTF8
    if ($lines.Count -gt 1000) { $lines | Select-Object -Last 500 | Set-Content $logFile -Encoding UTF8 }
  }
  $lock.Dispose()
}
if ($script:level -ge 2 -and -not $Auto) { exit 1 }
exit 0
