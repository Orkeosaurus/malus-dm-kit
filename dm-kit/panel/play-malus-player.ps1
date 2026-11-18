# Play Malus (Player): make sure Malus is running (same as Start Malus), then open the
# Foundry join page in Chrome so Dustin can log in as "Dustin (Player)".
# Run by the "Play Malus (Player)" desktop shortcut. The Gamemaster login stays in the Foundry app.
$ErrorActionPreference = "Continue"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$log  = "$here\logs\start-malus.log"
New-Item -ItemType Directory -Force "$here\logs" | Out-Null
function Log($m) { Add-Content -Path $log -Value ("{0} {1}" -f (Get-Date -Format "yyyy-MM-dd HH:mm:ss"), $m) }

$foundryUp = Get-Process "Foundry Virtual Tabletop" -ErrorAction SilentlyContinue
$bridgeUp  = Get-NetTCPConnection -LocalPort 30777 -State Listen -ErrorAction SilentlyContinue
if (-not $foundryUp -or -not $bridgeUp) {
  Log "player shortcut: starting Malus first"
  & "$here\start-malus.ps1" -NoCheck
}

# wait (up to 2 minutes) for the Foundry server to answer
for ($i = 0; $i -lt 60; $i++) {
  try { Invoke-WebRequest "http://localhost:30000/join" -UseBasicParsing -TimeoutSec 3 | Out-Null; break } catch { Start-Sleep -Seconds 2 }
}

$chrome = "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"
# Its own Chrome profile with graphics acceleration on, so Malus runs on the GPU while
# Dustin's normal Chrome keeps acceleration off (he needs it off for Netflix).
$malusProfile = "$env:LOCALAPPDATA\MalusPlayerChrome"
Start-Process $chrome -ArgumentList "--user-data-dir=`"$malusProfile`"", "--no-first-run", "--no-default-browser-check", "--new-window", "http://localhost:30000/join"
Log "player shortcut: opened join page in Chrome"

# The pre-session check, in the background: its page opens only if something is red.
$python = "C:\Users\daldr\AppData\Local\Programs\Python\Python310\pythonw.exe"
Start-Process $python -ArgumentList "`"$here\check_malus.py`"", "--open-if-problems" -WorkingDirectory $here -WindowStyle Hidden
Log "player shortcut: pre-session check started"
