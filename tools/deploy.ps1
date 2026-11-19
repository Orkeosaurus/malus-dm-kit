# Loads the repo's outposts into place, and reports drift. The list is tools\deploy-map.json.
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools\deploy.ps1          copy what differs, load the world macros
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools\deploy.ps1 -Check   copy nothing; list drift
# Copies a file only when its hash differs; never deletes. A destination file it replaces is kept
# first in %LOCALAPPDATA%\MalusRepoSync\deploy-backup\<time>\. Each copy is logged to deploy.log there.
# The links in the map are only checked (they are made once by hand: README, Setting up the PC).
# World macros (foundry-macros\macros.json) go through the hidden Claude login: tools\import-macros.mjs
# loads them, tools\export-macros.mjs --check compares them.
# Exit: 0 done or clean, 1 error, 2 drift (-Check only), 3 macros not loaded (Foundry or the Claude login down).
param([switch]$Check)
$ErrorActionPreference = "Stop"
$repo     = Split-Path -Parent $PSScriptRoot
$map      = Get-Content (Join-Path $PSScriptRoot "deploy-map.json") -Raw -Encoding UTF8 | ConvertFrom-Json
$stateDir = Join-Path $env:LOCALAPPDATA "MalusRepoSync"
$logFile  = Join-Path $stateDir "deploy.log"
$stamp    = Get-Date -Format "yyyyMMdd-HHmmss"
New-Item -ItemType Directory -Force $stateDir | Out-Null

function X($p) { [Environment]::ExpandEnvironmentVariables(([string]$p).Replace("{repo}", $repo)) }
function Log($m) {
  Write-Output $m
  Add-Content -Path $logFile -Value ("{0}  {1}" -f (Get-Date -Format "yyyy-MM-dd HH:mm:ss"), $m) -Encoding UTF8
}
function Hash($p) { (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash }

$drift = 0; $errors = 0; $copied = 0; $macrosSkipped = $false

# 1. Files.
foreach ($g in $map.copies) {
  $toDir = X $g.to
  foreach ($f in $g.files) {
    $rel = "$($g.from)/$f"
    $src = Join-Path $repo ($rel -replace '/', '\')
    $dst = Join-Path $toDir $f
    if (-not (Test-Path -LiteralPath $src -PathType Leaf)) { Write-Output "ERROR: repo file missing: $rel"; $errors++; continue }
    if ((Test-Path -LiteralPath $dst -PathType Leaf) -and (Hash $src) -eq (Hash $dst)) { continue }
    if ($Check) { Write-Output "DRIFT: $rel differs from $dst"; $drift++; continue }
    if (-not (Test-Path -LiteralPath $toDir -PathType Container)) {
      # "make": true (a folder this repo owns, e.g. dm-helper\sandbox): made when its parent exists
      if ($g.make -and (Test-Path -LiteralPath (Split-Path -Parent $toDir) -PathType Container)) {
        New-Item -ItemType Directory -Force $toDir | Out-Null
        Log "made folder $toDir"
      } else { Write-Output "ERROR: destination folder missing: $toDir"; $errors++; continue }
    }
    if (Test-Path -LiteralPath $dst) {
      $bk = Join-Path $stateDir "deploy-backup\$stamp\$($g.from -replace '/', '\')"
      New-Item -ItemType Directory -Force $bk | Out-Null
      Copy-Item -LiteralPath $dst -Destination (Join-Path $bk $f) -Force
    }
    Copy-Item -LiteralPath $src -Destination $dst -Force
    Log "copied $rel -> $dst"
    $copied++
  }
}

# 2. Links (checked, never made or removed here).
foreach ($l in $map.links) {
  $at = X $l.at; $to = X $l.to
  $i = Get-Item -LiteralPath $at -Force -ErrorAction SilentlyContinue
  $target = if ($i) { (@($i.Target)[0] + "").TrimEnd('\') } else { "" }
  if (-not $i -or $i.LinkType -ne "Junction" -or $target -ne $to.TrimEnd('\')) {
    $what = if (-not $i) { "missing" } elseif ($i.LinkType -ne "Junction") { "a real folder, not a link" } else { "pointing at $target" }
    if ($Check) { Write-Output "DRIFT: link $at is $what (should point at $to)"; $drift++ }
    else { Write-Output "ERROR: link $at is $what (should point at $to); fix it by hand"; $errors++ }
  }
}

# 3. World macros.
if ($map.macros) {
  $tool = if ($Check) { "export-macros.mjs" } else { "import-macros.mjs" }
  $toolPath = Join-Path $PSScriptRoot $tool
  if (Test-Path $toolPath) {
    $ErrorActionPreference = "Continue"
    $a = @($toolPath); if ($Check) { $a += "--check" }
    $out = @(& node @a 2>&1 | ForEach-Object { "$_" }); $code = $LASTEXITCODE
    $ErrorActionPreference = "Stop"
    foreach ($line in $out) {
      if ($line -match '^DRIFT:') { $drift++; Write-Output $line }
      elseif ($line -match '^(updated|created) ') { Log "macro $line" }
      else { Write-Output $line }
    }
    if ($code -eq 3) { $macrosSkipped = $true }
    elseif ($code -ne 0 -and -not ($Check -and $code -eq 2)) { Write-Output "ERROR: $tool exit $code"; $errors++ }
  }
}

if (-not $Check -and $copied -eq 0 -and -not $errors) { Write-Output "files: nothing to copy" }
if ($errors) { exit 1 }
if ($Check -and $drift) { exit 2 }
if ($macrosSkipped) { exit 3 }
if ($Check) { Write-Output "clean" }
exit 0
