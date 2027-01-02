# Start Malus: take in repo changes, back up the world, start the DM bridge, open Foundry on the
# Malus world, then run the pre-session check (check_malus.py), which opens its green and red page.
# Run by the "Start Malus" desktop shortcut, and with -NoCheck by itself after each sign-in to Windows
# (the task "Malus start at sign-in", tools\sign-in-start.vbs). -NoCheck skips the check (the player
# shortcut and the sign-in start run their own, which opens the page only when something is red).
param([switch]$NoCheck)
$ErrorActionPreference = "Continue"
$here    = Split-Path -Parent $MyInvocation.MyCommand.Path
# Off C: since 2026-12-25 (Dustin: "dont put anything on C"; brief project-files/briefs/off-c.md): Foundry's data on B:,
# the rest on J:. A link stands at each old place on C:.
$data    = "B:\Malus\FoundryVTT"
$world   = "$data\Data\worlds\malus"
# On J:, where this script is too, and not on the disk the world itself is on (2026-12-23).
$backups = "J:\Malus Backups\malus-world"
$keep    = 10
$python  = "C:\Users\daldr\AppData\Local\Programs\Python\Python310\pythonw.exe"
$foundry = "G:\foundry\Foundry Virtual Tabletop\Foundry Virtual Tabletop.exe"
$log     = "$here\logs\start-malus.log"
$temp    = "J:\Malus\Temp"
New-Item -ItemType Directory -Force "$here\logs", $backups, $temp | Out-Null
$env:TEMP = $env:TMP = $temp      # for all that is started below
function Log($m) { Add-Content -Path $log -Value ("{0} {1}" -f (Get-Date -Format "yyyy-MM-dd HH:mm:ss"), $m) }

# The backups that may go: all but the newest $keep and the last one of each of the newest $keep days, so a day of
# restarts pushes out no good older copy.
function Get-OldBackups($dirs) {
  $all = @($dirs | Where-Object { $_.Name -match '^malus-\d{4}-\d\d-\d\d_\d{6}$' } | Sort-Object Name -Descending)
  $days = @($all | Group-Object { $_.Name.Substring(6, 10) } | Sort-Object Name -Descending | Select-Object -First $keep |
    ForEach-Object { ($_.Group | Sort-Object Name -Descending)[0].Name })
  $all | Select-Object -Skip $keep | Where-Object { $days -notcontains $_.Name }
}

# One start at a time: a click on the shortcut while the sign-in's own start runs waits for it, then finds all running
# and the backup made.
$turn = New-Object System.Threading.Mutex($false, "Local\MalusStart")
$waited = $false
try {
  $ours = $turn.WaitOne(0)
  if (-not $ours) {
    $waited = $true
    Log "another start is running; waiting for it"
    $ours = $turn.WaitOne(240000)
  }
} catch [System.Threading.AbandonedMutexException] { $ours = $true; $waited = $false }     # it was ended half-way

# Just after Windows starts the disks may not be there yet (G:, Foundry's, is on USB): up to 2 minutes for them.
for ($i = 0; $i -lt 60 -and -not ((Test-Path $world) -and (Test-Path $foundry)); $i++) { Start-Sleep -Seconds 2 }
if ($i) { Log "waited $(2 * $i) s for the disks" }

# 0. One run of the repo's sync job before the backup: it commits the kit and, with no player in
#    the game yet, takes in and deploys what was pushed from elsewhere. At most 30 seconds, then
#    carry on whatever happens (a run still going finishes in the background).
$sync = "J:\Malus\repos\malus-dm-kit\tools\sync-to-repo.ps1"
if (Test-Path $sync) {
  try {
    $p = Start-Process powershell.exe -ArgumentList "-NoProfile", "-ExecutionPolicy", "Bypass", "-WindowStyle", "Hidden", "-File", "`"$sync`"", "-Auto" -WindowStyle Hidden -PassThru
    if ($p.WaitForExit(30000)) { Log "repo sync ran" } else { Log "repo sync still running after 30 s; carrying on" }
  } catch { Log "repo sync could not start: $($_.Exception.Message)" }
}

# 1. Dated backup of the world (LevelDB LOCK files are skipped; they aren't needed to restore)
if ($waited -and $ours) {
  Log "no second backup: the start just before this one made it"
} elseif (Test-Path $world) {
  $dest = Join-Path $backups ("malus-" + (Get-Date -Format "yyyy-MM-dd_HHmmss"))
  robocopy $world $dest /E /R:0 /W:0 /XF LOCK /NFL /NDL /NJH /NJS /NP | Out-Null
  if ($LASTEXITCODE -lt 8) { Log "backup ok: $dest" } else { Log "backup had errors ($LASTEXITCODE): $dest" }
  Get-OldBackups (Get-ChildItem $backups -Directory) |
    ForEach-Object { Remove-Item $_.FullName -Recurse -Force; Log "removed old backup $($_.Name)" }
} else { Log "no backup: $world is not there" }

# 2. The DM bridge (Claude Code in the background), unless it's already running
$listening = Get-NetTCPConnection -LocalPort 30777 -State Listen -ErrorAction SilentlyContinue
if (-not $listening) {
  Start-Process $python -ArgumentList "`"$here\bridge.py`"" -WorkingDirectory $here -WindowStyle Hidden
  Log "bridge started"
  # until it answers (20 s at most), so that a start waiting its turn does not start a second one
  for ($i = 0; $i -lt 20 -and -not (Get-NetTCPConnection -LocalPort 30777 -State Listen -ErrorAction SilentlyContinue); $i++) { Start-Sleep -Seconds 1 }
}

# 3. Foundry, straight into the Malus world
if (-not (Test-Path $foundry)) {
  Log "foundry not started: $foundry is not there"
} elseif (-not (Get-Process "Foundry Virtual Tabletop" -ErrorAction SilentlyContinue)) {
  Start-Process $foundry -ArgumentList "--world=malus", "--dataPath=$($data.Replace('\', '/'))"
  Log "foundry started"
} else {
  Log "foundry already running"
}
if ($ours) { $turn.ReleaseMutex() }

# 4. The pre-session check, in the background (it waits up to 3 minutes for Foundry and the
#    Gamemaster login, then writes logs\check-report.html). It only looks; it changes nothing.
if (-not $NoCheck) {
  Start-Process $python -ArgumentList "`"$here\check_malus.py`"", "--open" -WorkingDirectory $here -WindowStyle Hidden
  Log "pre-session check started"
}
