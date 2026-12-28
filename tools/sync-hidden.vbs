' Runs sync-to-repo.ps1 -Auto, play-copy.mjs and weekly-copy.mjs with no window, so neither pops up during play.
' Started every 15 minutes by the Windows scheduled task "Malus repo sync".
Set fso = CreateObject("Scripting.FileSystemObject")
here = fso.GetParentFolderName(WScript.ScriptFullName)
CreateObject("WScript.Shell").Run "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File """ & here & "\sync-to-repo.ps1"" -Auto", 0, False
On Error Resume Next
' The copy of the world while Foundry runs (it ends at once when none is due; brief game-night-safety.md).
CreateObject("WScript.Shell").Run "node.exe """ & here & "\play-copy.mjs""", 0, False
' The weekly copy of the world into OneDrive (it ends at once when none is due).
CreateObject("WScript.Shell").Run "node.exe """ & here & "\weekly-copy.mjs""", 0, False
