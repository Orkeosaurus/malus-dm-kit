' Runs sync-to-repo.ps1 -Auto and weekly-copy.mjs with no window, so neither pops up during play.
' Started every 15 minutes by the Windows scheduled task "Malus repo sync".
Set fso = CreateObject("Scripting.FileSystemObject")
here = fso.GetParentFolderName(WScript.ScriptFullName)
CreateObject("WScript.Shell").Run "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File """ & here & "\sync-to-repo.ps1"" -Auto", 0, False
' The weekly copy of the world into OneDrive (it ends at once when none is due).
On Error Resume Next
CreateObject("WScript.Shell").Run "node.exe """ & here & "\weekly-copy.mjs""", 0, False
