# Refreshes this repo from the live files on the PC. Copies only; never changes the sources.
# Usage:  powershell -NoProfile -ExecutionPolicy Bypass -File tools\sync-to-repo.ps1 [-Commit] [-Push]
# World macros and cloud project files are not on disk here: Claude exports those separately
# (foundry-macros\ via the Foundry bridge, project-files\ from the project library).
param([switch]$Commit, [switch]$Push)
$ErrorActionPreference = "Stop"

$repo    = Split-Path -Parent $PSScriptRoot
$kit     = "J:\warhammer fantasy roleplay\Malus DM"
$fdata   = "C:\Users\daldr\AppData\Local\FoundryVTT\Data"
$mcpDir  = "C:\Users\daldr\FoundryMCP"

function Mirror($src, $dst, [string[]]$xd = @(), [string[]]$xf = @()) {
  $ra = @($src, $dst, "/MIR", "/NJH", "/NJS", "/NDL", "/NP", "/R:1", "/W:1")
  if ($xd.Count) { $ra += "/XD"; $ra += $xd }
  if ($xf.Count) { $ra += "/XF"; $ra += $xf }
  & robocopy @ra | Out-Null
  if ($LASTEXITCODE -ge 8) { throw "robocopy failed ($LASTEXITCODE) for $src" }
}

# 1. DM kit. Leaves out book and novel text, runtime state, logs, caches, backups, audio and keys.
Mirror $kit (Join-Path $repo "dm-kit") `
  -xd @("$kit\books", "$kit\lore\text", "__pycache__", "$kit\panel\logs", ".git", "node_modules") `
  -xf @("*.bak", "*.bak-*", "*.pyc", "*.mp3", "*.wav", "*.ogg", "*.flac", "*.pdf", "*.zip",
        "state.json", "state-*.json", "settings.local.json", "elevenlabs.json", "*.key", ".env",
        "analysis.json", "catalog.json", "places.json", "harvest.txt", "extract.log")

# 2. Small hand-made files from the Foundry data folder (no audio, no maps, no premium content).
$fa = Join-Path $repo "foundry-assets"
New-Item -ItemType Directory -Force "$fa\malus-suno", "$fa\malus-ambient" | Out-Null
Copy-Item "$fdata\assets\malus-suno\moods.json", "$fdata\assets\malus-suno\README.txt" "$fa\malus-suno\" -Force
Copy-Item "$fdata\assets\malus-ambient\CREDITS.md" "$fa\malus-ambient\" -Force

# 3. The Foundry MCP switch script (the MCP servers themselves are third-party and stay out).
New-Item -ItemType Directory -Force (Join-Path $repo "tools") | Out-Null
Copy-Item "$mcpDir\switch-foundry-mcp.mjs" (Join-Path $repo "tools\") -Force

# 4. Safety scan before anything is committed.
$bad = Get-ChildItem $repo -Recurse -File | Where-Object { $_.FullName -notmatch '\\\.git\\' } |
  Select-String -Pattern 'sk_[0-9a-f]{40,}', 'gh[pousr]_[A-Za-z0-9]{30,}', 'AKIA[0-9A-Z]{16}', '"api_key"\s*:\s*"[^"]+"', 'xi-api-key"\s*=\s*"[^$]' -List
$big = Get-ChildItem $repo -Recurse -File | Where-Object { $_.FullName -notmatch '\\\.git\\' -and $_.Length -gt 5MB }
if ($bad) { $bad | ForEach-Object { Write-Host "POSSIBLE SECRET: $($_.Path):$($_.LineNumber)" -ForegroundColor Red }; throw "Secret scan failed; nothing committed." }
if ($big) { $big | ForEach-Object { Write-Host "TOO BIG: $($_.FullName) ($([math]::Round($_.Length/1MB,1)) MB)" -ForegroundColor Red }; throw "Large file found; nothing committed." }
Write-Host "Copied and scanned. No secrets or large files found." -ForegroundColor Green

Push-Location $repo
try {
  git status --short | Select-Object -First 40
  if ($Commit) {
    git add -A
    git diff --cached --quiet
    if ($LASTEXITCODE -ne 0) { git commit -m ("Sync from PC " + (Get-Date -Format "yyyy-MM-dd HH:mm")) | Out-Null; Write-Host "Committed." }
    else { Write-Host "Nothing changed." }
    if ($Push) { git push }
  }
} finally { Pop-Location }
