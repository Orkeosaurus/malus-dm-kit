# Refreshes this repo from the live files on the PC. Copies only; never changes the sources.
# Usage:  powershell -NoProfile -ExecutionPolicy Bypass -File tools\sync-to-repo.ps1 [-Commit] [-Push] [-Auto]
#   -Auto   what the scheduled task uses: commit and push, quiet, log to %LOCALAPPDATA%\MalusRepoSync\sync.log
# The scheduled task "Malus repo sync" runs tools\sync-hidden.vbs (this script with -Auto) every 15 minutes.
# Cloud project files (briefs etc.) are not on disk here: copies dropped into project-files\ get committed.
param([switch]$Commit, [switch]$Push, [switch]$Auto)
$ErrorActionPreference = "Stop"
if ($Auto) { $Commit = $true; $Push = $true }

$repo    = Split-Path -Parent $PSScriptRoot
$kit     = "J:\warhammer fantasy roleplay\Malus DM"
$rules   = "J:\warhammer fantasy roleplay\Malus Rules"
$fdata   = "C:\Users\daldr\AppData\Local\FoundryVTT\Data"
$mcpDir  = "C:\Users\daldr\FoundryMCP"
$logDir  = Join-Path $env:LOCALAPPDATA "MalusRepoSync"
$logFile = Join-Path $logDir "sync.log"

function Say($msg, $color = "Gray") {
  if ($Auto) {
    New-Item -ItemType Directory -Force $logDir | Out-Null
    Add-Content -Path $logFile -Value ("{0}  {1}" -f (Get-Date -Format "yyyy-MM-dd HH:mm:ss"), $msg) -Encoding UTF8
  } else { Write-Host $msg -ForegroundColor $color }
}

function Mirror($src, $dst, [string[]]$xd = @(), [string[]]$xf = @()) {
  $ra = @($src, $dst, "/MIR", "/NJH", "/NJS", "/NDL", "/NP", "/R:1", "/W:1")
  if ($xd.Count) { $ra += "/XD"; $ra += $xd }
  if ($xf.Count) { $ra += "/XF"; $ra += $xf }
  & robocopy @ra | Out-Null
  if ($LASTEXITCODE -ge 8) { throw "robocopy failed ($LASTEXITCODE) for $src" }
}

function RunGit { $ErrorActionPreference = "Continue"; & git.exe -C $repo @args 2>&1 | ForEach-Object { "$_" } }

try {
  # 1. DM kit. Leaves out book and novel text, runtime state, logs, caches, backups, audio and keys.
  #    The scribe's game notes and the panel's whisper record count as logs; local-model\ holds the model files.
  if (-not (Test-Path $kit)) { throw "DM kit folder not found: $kit" }
  Mirror $kit (Join-Path $repo "dm-kit") `
    -xd @("$kit\books", "$kit\lore\text", "__pycache__", "$kit\panel\logs", "$kit\panel\scribe", "$kit\local-model",
          ".git", "node_modules") `
    -xf @("*.bak", "*.bak-*", "*.pyc", "*.mp3", "*.wav", "*.ogg", "*.flac", "*.pdf", "*.zip", "*.epub", "*.gguf",
          "*.pid", "whispers.json", "$kit\panel\rules.json",
          "state.json", "state-*.json", "settings.local.json", "elevenlabs.json", "*.key", ".env",
          "analysis.json", "catalog.json", "places.json", "harvest.txt", "extract.log")

  # 1b. The rules clerk's folder: its instructions, manifest, builder, table rules and settings.
  #     Leaves out books\ (the library is book text, rebuilt on the PC by build-rules-library.py)
  #     and the builder's _check\ scratch folder.
  if (Test-Path $rules) {
    Mirror $rules (Join-Path $repo "rules-clerk") `
      -xd @("$rules\books", "$rules\_check", "__pycache__", ".git") `
      -xf @("*.bak", "*.bak-*", "*.pyc", "settings.local.json", "*.key", ".env")
  } else { Say "Rules clerk folder not found, skipped: $rules" }

  # 2. Small hand-made files from the Foundry data folder (no audio, no maps, no premium content).
  $fa = Join-Path $repo "foundry-assets"
  New-Item -ItemType Directory -Force "$fa\malus-suno", "$fa\malus-ambient" | Out-Null
  Copy-Item "$fdata\assets\malus-suno\moods.json", "$fdata\assets\malus-suno\README.txt" "$fa\malus-suno\" -Force
  Copy-Item "$fdata\assets\malus-ambient\CREDITS.md" "$fa\malus-ambient\" -Force

  # 3. The Foundry MCP switch script (the MCP servers themselves are third-party and stay out).
  Copy-Item "$mcpDir\switch-foundry-mcp.mjs" (Join-Path $repo "tools\") -Force

  # 4. World macros, read from the hidden Claude login. Skips quietly when Foundry isn't running.
  $m = & node (Join-Path $PSScriptRoot "export-macros.mjs") 2>&1 | ForEach-Object { "$_" }
  Say ($m -join " ")

  # 5. Safety scan before anything is committed: only the files git would commit
  #    (tracked, or new and not ignored). Paths git lists that no longer exist are skipped.
  $enc = $null; try { $enc = [Console]::OutputEncoding; [Console]::OutputEncoding = New-Object Text.UTF8Encoding $false } catch {}
  try { $listed = @(RunGit -c core.quotepath=off ls-files --cached --others --exclude-standard) }
  finally { if ($enc) { try { [Console]::OutputEncoding = $enc } catch {} } }
  $files = @($listed | ForEach-Object { Join-Path $repo ($_ -replace '/', '\') } |
    Where-Object { Test-Path -LiteralPath $_ -PathType Leaf } | ForEach-Object { Get-Item -LiteralPath $_ -Force })
  $bad = $files | Select-String -Pattern 'sk_[0-9a-f]{40,}', 'gh[pousr]_[A-Za-z0-9]{30,}', 'AKIA[0-9A-Z]{16}', '"api_key"\s*:\s*"[^"]+"', 'xi-api-key"\s*=\s*"[^$]' -List
  $big = $files | Where-Object { $_.Length -gt 5MB }
  if ($bad) { $bad | ForEach-Object { Say "POSSIBLE SECRET: $($_.Path):$($_.LineNumber)" "Red" }; throw "Secret scan failed; nothing committed." }
  if ($big) { $big | ForEach-Object { Say "TOO BIG: $($_.FullName) ($([math]::Round($_.Length/1MB,1)) MB)" "Red" }; throw "Large file found; nothing committed." }

  if (-not $Commit) { Say "Copied and scanned. No secrets or large files found." "Green"; RunGit status --short | Select-Object -First 40; return }

  # 6. Commit only when something changed, naming the changed files.
  RunGit add -A | Out-Null
  $changed = @(RunGit diff --cached --name-only)
  if ($changed.Count) {
    $names = ($changed | Select-Object -First 4) -join ", "
    if ($changed.Count -gt 4) { $names += " (+$($changed.Count - 4) more)" }
    $msgFile = Join-Path $env:TEMP "malus-repo-commit.txt"
    [IO.File]::WriteAllText($msgFile, "Sync: $names`n`n" + ($changed -join "`n") + "`n", (New-Object Text.UTF8Encoding $false))
    RunGit commit -q -F $msgFile | Out-Null
    Remove-Item $msgFile -ErrorAction SilentlyContinue
    Say "Committed $($changed.Count) file(s): $names" "Green"
  } elseif (-not $Auto) { Say "Nothing changed." }

  # 7. Push whatever hasn't reached GitHub yet (also catches up after an offline run).
  if ($Push) {
    $ahead = [int](RunGit rev-list --count "origin/main..main" | Select-Object -Last 1)
    if ($ahead -gt 0) {
      $out = RunGit push -q origin main
      if ($LASTEXITCODE -ne 0) { Say "Push failed, will retry next run: $($out -join ' ')" "Red" }
      else { Say "Pushed $ahead commit(s)." "Green" }
    }
  }
} catch {
  Say "ERROR: $($_.Exception.Message)" "Red"
  if (-not $Auto) { throw }
} finally {
  if ($Auto -and (Test-Path $logFile)) {   # keep the log short
    $lines = Get-Content $logFile -Encoding UTF8
    if ($lines.Count -gt 1000) { $lines | Select-Object -Last 500 | Set-Content $logFile -Encoding UTF8 }
  }
}
