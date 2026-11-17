# Malus DM kit

Dustin's AI Dungeon Master setup for Warhammer Fantasy Roleplay 4e in Foundry VTT (v14, WFRP4e system),
run for the "Malus" campaign. This repo is a **copy** of the working files on the PC. The live files stay
where they are and are edited there; `tools/sync-to-repo.ps1` refreshes this copy.

## What's here

| Folder | What it is | Live location on the PC |
| --- | --- | --- |
| `dm-kit/` | The DM's instructions (`CLAUDE.md`), campaign log and arc, session zero, tutorial, handouts, book digests and novel index, and the helper code: `foundry/` build scripts and DM Helper, `panel/` bridge and table watch, `voice/` narrator voice and the `malus-narrator` Foundry module | `J:\warhammer fantasy roleplay\Malus DM` |
| `dm-kit/voice/foundry-module/malus-narrator/` | The custom Foundry module (voice feed, DM panel, combat, whispers, handouts, action log, party, table watch). The installed copy is identical. | `%LOCALAPPDATA%\FoundryVTT\Data\modules\malus-narrator` |
| `foundry-macros/` | The script macros in the Malus world, exported as files (DM Tools, DM Helper loader, Ambience, YouTube Music, Tutorial setup, Build Night of Blood, and an untitled "Macro" that sets Gundrik's art) | Foundry world `malus` |
| `foundry-assets/` | Small hand-made files from the Foundry data folder: Suno mood prompts, ambience credits | `%LOCALAPPDATA%\FoundryVTT\Data\assets` |
| `project-files/` | Design briefs, workflow rules and playtest notes from the Claude project. The DM research (`how-to-be-a-good-dm.md`) is the same file as `dm-kit/digests/how-to-be-a-good-dm.md`. | Claude project library |
| `tools/` | `sync-to-repo.ps1` (refresh this repo) and `switch-foundry-mcp.mjs` (switch between the two Foundry MCP bridges) | `C:\Users\daldr\FoundryMCP` |

## Left out on purpose

- Book PDFs, the extracted text of the rulebooks, adventures, premium modules and novels (`Malus DM\books`, `Malus DM\lore\text`). These are copyrighted and stay on the PC. The digests here are summaries for the DM, not the books.
- Premium Cubicle 7 module content, third-party modules (including Ninjo's Foundry MCP, which is proprietary), and the Foundry world database and backups.
- Old `.bak` copies (git history replaces them), runtime state, logs and DM chat history, Python caches, audio clips, maps and other large binaries.
- Keys. The ElevenLabs key lives only in `voice\elevenlabs.json` on the PC, which is ignored here.

## Keeping it up to date

The Windows scheduled task **Malus repo sync** runs `tools\sync-hidden.vbs` every 15 minutes, which runs
`tools\sync-to-repo.ps1 -Auto` with no window. Each run:

1. copies the DM kit, the small Foundry assets and the MCP switch script;
2. exports the world's script macros with `tools\export-macros.mjs` (read-only, through the hidden Claude
   Foundry login; skipped when Foundry isn't running);
3. scans for keys and files over 5 MB and stops before committing if it finds either;
4. commits only when something changed and pushes to GitHub (a failed push is retried on the next run).

The log is `%LOCALAPPDATA%\MalusRepoSync\sync.log`. To sync by hand:

```
powershell -NoProfile -ExecutionPolicy Bypass -File tools\sync-to-repo.ps1 -Commit -Push
```

Cloud project files (design briefs and the like) aren't on the PC, so the script can't fetch them. A copy
saved into `project-files\` here is committed on the next run. To stop the automatic sync, disable the
"Malus repo sync" task in Task Scheduler.
