' Start Malus by itself after a sign-in to Windows (Dustin 2026-12-25, brief project-files/briefs/no-windows-stops.md):
' Foundry on the Malus world, the DM, a world backup and the hidden Claude login, with no window of its own and no check
' page. Started 20 seconds after each sign-in by the Windows scheduled task "Malus start at sign-in".
' What it did: panel\logs\sign-in.log and start-malus.log in the DM kit.
Set fso = CreateObject("Scripting.FileSystemObject")
here = fso.GetParentFolderName(WScript.ScriptFullName)
logs = fso.GetParentFolderName(here) & "\dm-kit\panel\logs\sign-in.log"
CreateObject("WScript.Shell").Run "cmd /c ""node.exe """ & here & "\start-foundry.mjs"" > """ & logs & """ 2>&1""", 0, False
