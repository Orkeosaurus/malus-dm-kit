# Check Malus: the pre-session check on its own, any time. Run by the "Check Malus" desktop
# shortcut. It looks at Foundry, the DM, the voice, the backup and the rest, and opens a page
# that says in plain words what is fine and how to fix what isn't. It changes nothing.
$here   = Split-Path -Parent $MyInvocation.MyCommand.Path
$python = "C:\Users\daldr\AppData\Local\Programs\Python\Python310\pythonw.exe"
Start-Process $python -ArgumentList "`"$here\check_malus.py`"", "--open" -WorkingDirectory $here -WindowStyle Hidden
