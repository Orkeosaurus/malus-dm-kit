' Runs sync-to-repo.ps1 -Auto, play-copy.mjs, weekly-copy.mjs and nightly-tests.mjs with no window, so none pops up during play.
' Started every 15 minutes by the Windows scheduled task "Malus repo sync".
Set fso = CreateObject("Scripting.FileSystemObject")
here = fso.GetParentFolderName(WScript.ScriptFullName)
CreateObject("WScript.Shell").Run "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File """ & here & "\sync-to-repo.ps1"" -Auto", 0, False
On Error Resume Next
' The copy of the world while Foundry runs (it ends at once when none is due; brief game-night-safety.md).
CreateObject("WScript.Shell").Run "node.exe """ & here & "\play-copy.mjs""", 0, False
' The weekly copy of the world into OneDrive (it ends at once when none is due).
CreateObject("WScript.Shell").Run "node.exe """ & here & "\weekly-copy.mjs""", 0, False
' The nightly run of the Foundry tests (it ends at once while its switch is off, outside its hours, or when tonight's is done;
' brief nightly-tests.md). Its switch is "on" in tools\nightly\nightly.json: Dustin's standing yes.
CreateObject("WScript.Shell").Run "node.exe """ & here & "\nightly-tests.mjs""", 0, False
