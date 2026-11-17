# Saves your ElevenLabs API key for the Malus narrator, checks it, and plays a test line in Foundry.
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$py   = "C:\Users\daldr\AppData\Local\Programs\Python\Python310\python.exe"
Write-Host "ElevenLabs key for the Malus narrator" -ForegroundColor Yellow
Write-Host "Get it at elevenlabs.io > Developers (or Profile) > API Keys. Paste it here and press Enter."
Write-Host "Leave it blank and press Enter to switch ElevenLabs off again."
$key = (Read-Host "Key").Trim()
$file = Join-Path $here "elevenlabs.json"
if (-not $key) { Remove-Item $file -ErrorAction SilentlyContinue; Write-Host "ElevenLabs is off; the free voices are back."; Read-Host "Press Enter to close"; exit }
[System.IO.File]::WriteAllText($file, (@{ api_key = $key; model = "eleven_multilingual_v2" } | ConvertTo-Json))
try {
  $sub = Invoke-RestMethod "https://api.elevenlabs.io/v1/user/subscription" -Headers @{ "xi-api-key" = $key }
  Write-Host ("Key works. Plan: {0}. Credits used this month: {1} of {2}." -f $sub.tier, $sub.character_count, $sub.character_limit) -ForegroundColor Green
} catch {
  Write-Host "That key didn't work (or has no permission to read your plan). The DM will use the free voices until it's fixed." -ForegroundColor Red
}
& $py (Join-Path $here "voice.py") --refresh-eleven
& $py (Join-Path $here "voice.py") --say 'ElevenLabs test. The storm hammers the shutters of the Hooded Man. {Hans} "Easy, landlord. Let the dwarf in out of the rain." {Gundrik} "Aye. And bring ale. A great deal of ale."'
Write-Host "A test line is playing in Foundry now."
Read-Host "Press Enter to close"
