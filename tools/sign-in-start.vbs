' Start Malus by itself after a sign-in to Windows (Dustin 2026-12-25, brief project-files/briefs/no-windows-stops.md):
' Foundry on the Malus world, the DM, a world backup and the hidden Claude login, with no window of its own. Check Malus
' runs at its end (--check) and opens its page only when a row is red (review 2027-01-02). Started 20 seconds after each sign-in by the Windows scheduled task "Malus start at sign-in".
' What it did: panel\logs\sign-in.log (the start before it: sign-in-before.log) and start-malus.log in the DM kit.
Set fso = CreateObject("Scripting.FileSystemObject")
here = fso.GetParentFolderName(WScript.ScriptFullName)
logs = fso.GetParentFolderName(here) & "\dm-kit\panel\logs\sign-in.log"
' The log of the start before this one is kept beside it, and this one's first and last lines are written from here, not
' by node (issue #149: an empty log told nothing). No first line: this file did not run. No last line: node has not ended.
On Error Resume Next
fso.CopyFile logs, Replace(logs, "sign-in.log", "sign-in-before.log"), True
Set f = fso.OpenTextFile(logs, 2, True)
f.WriteLine Now & " sign-in start, by " & WScript.ScriptFullName
f.Close
On Error GoTo 0
CreateObject("WScript.Shell").Run "cmd /v:on /c ""node.exe """ & here & "\start-foundry.mjs"" --check >> """ & logs & """ 2>&1 & echo node ended, code !errorlevel! >> """ & logs & """""", 0, False
