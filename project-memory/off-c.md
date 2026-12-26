---
name: off-c
description: Where every project folder on the PC lives since 2026-12-25 (B: and J:, nothing on C:), and how it was moved
metadata:
  type: project
---

Dustin 12-25 8:44 PM ET: "move the live world then", "in fact dont put anything on C". His card 8:50 PM: **"Foundry data on
B:, the rest on J:"** (don't re-ask). Thread "Move the live Foundry world off C:". Brief `project-files/briefs/off-c.md`.

**Rule for every build: nothing new goes on C:.** Code names the B: or J: path itself.

| What | Now | Old place on C: |
| --- | --- | --- |
| Foundry's data, the live world | `B:\Malus\FoundryVTT` | `AppData\Local\FoundryVTT` (link) |
| Foundry's own window (its log-in) | `J:\Malus\Foundry window` | `AppData\Roaming\Foundry Virtual Tabletop` (link) |
| hidden Claude login, player Chrome | `J:\Malus\MalusClaudeLogin`, `MalusPlayerChrome` | `AppData\Local\...` (links) |
| sync state and logs, practice logins | `J:\Malus\MalusRepoSync`, `MalusPractice` | links |
| Foundry MCP servers, World CLI | `J:\Malus\FoundryMCP` | `C:\Users\daldr\FoundryMCP` (link) |
| Claude Code's session records | `J:\Malus\claude-projects` | `.claude\projects` (link) |
| temporary files of the bridge and all it starts | `J:\Malus\Temp` | `AppData\Local\Temp` |
| World backups (another disk than the world, on purpose) | `J:\Malus Backups` | none |

Links = NTFS junctions, so older notes and scripts that name the C: path still work.

**Traps since the move:** (1) run from the clone, the kit is seen on C: and temp files are on J:, so Python's
`os.path.relpath` between them raises ValueError on Windows; catch it (fixed twice, main 96ebb34b). (2) Plain `python` on the
PC is 3.12 since 11-24 and lacks the voice's packages; a test that needs them takes the path in
`dm-kit/panel/check-config.json` (`python`, 3.10).

**State 12-26 12:10 AM ET.** First nine folders moved 12-25 9:06 PM (every file compared; world as before:
`J:\Malus Backups\malus-world-builds\malus-2026-12-25_210351-before-off-c`), their old copies deleted on his card. FoundryMCP
and the records moved 11:56 PM, checked (MCP, World CLI, a real DM line). **The clone (`C:\Users\daldr\repos`) is still on C:**:
`off-c.mjs --wait` runs in the background for a day and moves it to `J:\Malus\repos` the first moment no program stands in it
(every open PC session does; an idle one is paused after an hour). Log `J:\Malus\off-c.log`. Dustin need not quit the app again.
**Owed:** once it has moved, `--clear` for `repos.old` (his card 12-26 12:06 AM ET: "Yes, delete all three for good"; the other
two are gone). C: 27.8 GB free. `--clear` refuses while `--wait` runs: `--stop`, `--clear`, `--wait` again.

**Still on C: on purpose:** Python 3.10, Ollama (may serve the rest of the PC), the weekly zip in OneDrive's folder, a few
KB of ours in the Claude app's private copy (World CLI's pairing list).

**Tool:** `node dm-kit/build-test/off-c/off-c.mjs` (list), `--move`, `--claude`, `--wait`, `--stop`, `--undo <name>`, `--clear`,
`--watch`. It works outside the Claude app, since a link made under AppData from inside lands in the app's private copy.

Related: [[world-backups]], [[claude-app-private-appdata]], [[foundry-setup]], [[start-foundry]]
