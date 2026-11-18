# Start Malus: back up the world, start the DM bridge, open Foundry on the Malus world,
# then run the pre-session check (check_malus.py), which opens its green and red page.
# Run by the "Start Malus" desktop shortcut. -NoCheck skips the check (the player shortcut
# runs its own, which opens the page only when something is red).
param([switch]$NoCheck)
$ErrorActionPreference = "Continue"
$here    = Split-Path -Parent $MyInvocation.MyCommand.Path
$data    = "$env:LOCALAPPDATA\FoundryVTT"
$world   = "$data\Data\worlds\malus"
$backups = "$data\Backups\malus-world"
$keep    = 10
$python  = "C:\Users\daldr\AppData\Local\Programs\Python\Python310\pythonw.exe"
$foundry = "G:\foundry\Foundry Virtual Tabletop\Foundry Virtual Tabletop.exe"
$log     = "$here\logs\start-malus.log"
New-Item -ItemType Directory -Force "$here\logs", $backups | Out-Null
function Log($m) { Add-Content -Path $log -Value ("{0} {1}" -f (Get-Date -Format "yyyy-MM-dd HH:mm:ss"), $m) }

# 1. Dated backup of the world (LevelDB LOCK files are skipped; they aren't needed to restore)
$dest = Join-Path $backups ("malus-" + (Get-Date -Format "yyyy-MM-dd_HHmmss"))
robocopy $world $dest /E /R:0 /W:0 /XF LOCK /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -lt 8) { Log "backup ok: $dest" } else { Log "backup had errors ($LASTEXITCODE): $dest" }
Get-ChildItem $backups -Directory | Sort-Object CreationTime -Descending | Select-Object -Skip $keep |
  ForEach-Object { Remove-Item $_.FullName -Recurse -Force; Log "removed old backup $($_.Name)" }

# 2. The DM bridge (Claude Code in the background), unless it's already running
$listening = Get-NetTCPConnection -LocalPort 30777 -State Listen -ErrorAction SilentlyContinue
if (-not $listening) {
  Start-Process $python -ArgumentList "`"$here\bridge.py`"" -WorkingDirectory $here -WindowStyle Hidden
  Log "bridge started"
}

# 3. Foundry, straight into the Malus world
if (-not (Get-Process "Foundry Virtual Tabletop" -ErrorAction SilentlyContinue)) {
  Start-Process $foundry -ArgumentList "--world=malus"
  Log "foundry started"
} else {
  Log "foundry already running"
}

# 4. The pre-session check, in the background (it waits up to 3 minutes for Foundry and the
#    Gamemaster login, then writes logs\check-report.html). It only looks; it changes nothing.
if (-not $NoCheck) {
  Start-Process $python -ArgumentList "`"$here\check_malus.py`"", "--open" -WorkingDirectory $here -WindowStyle Hidden
  Log "pre-session check started"
}
