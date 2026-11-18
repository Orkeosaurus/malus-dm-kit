---
name: dm-play-setup
description: How Dustin plays WFRP4e with Claude as DM (solo, in chat) and where the DM kit and campaign log live on the PC
metadata:
  type: project
  modified: 2026-11-10T05:35:28.631Z
---

- Play style (Dustin chose 2026-11-10): **solo**. Dustin plays the PC(s); Claude is GM in chat. Not a group game.
- DM kit on the PC: `J:\warhammer fantasy roleplay\Malus DM\` holds CLAUDE.md (GM persona + session routine), campaign-log.md (Claude's memory between sessions; read before play, update after), digests\, books\ (text extracts of all the book PDFs). Copy also in project files /mnt/project-files/malus-dm-kit/ (books are in wfrp-library/text).
- Play should run in Claude Code on the PC started in that folder (it has foundry-mcp), not in a cloud project thread, which can't reach Foundry directly.
- The bridge has no tool to read Foundry chat or roll results: Dustin rolls PC tests from the sheet and tells Claude the result; Claude rolls NPCs itself.
- Malus has only one Foundry user (Gamemaster); bridge only works for GM, so Dustin stays logged in as GM while playing solo.
- wfrp4e-core 8.0.1 is installed AND enabled in Malus (checked world settings 2026-11-10). Older rules digest saying it's missing is stale.

- 2026-11-12 ("Find ways to improve the project" thread): Dustin confirmed he is starting ALONE; Sable is not in the first sessions (may join later). Keep the kit and log solo for now.
- Same thread, Q2 (where to play): Dustin wants "an easier to use companion app through browser" instead of playing in the Claude Code terminal. Q3: he chose a "Talk to the DM" panel INSIDE Foundry (type/dictate, narration shown + spoken by malus-narrator, one-click buttons for Gundrik's common tests that send results to the DM). Q4: powered by Claude Code on the PC in the background (his subscription, no API key), launched by one "Start Malus" desktop shortcut. Not built yet. Q5 (campaign after Night of Blood) was TABLED by Dustin for later; suggestion on the table was a Rough Nights + Reikland one-shots road campaign with a background greenskin threat. Q7: DROP Ulli Brandauer (invented hireling); Dustin wants the adventure made more suitable for solo, with difficulty ramping up later as party members join (standing rule: scale encounters to party size). Q8: Dustin chose FULL LETHALITY: real rules, open dice, real crits and Fate as written; Gundrik can die once Fate is gone. DM keeps it fair by scaling enemies to party size, telegraphing deadly danger, and always offering retreat or surrender. Q9: Dustin wants line of sight on all Night of Blood maps: walls, doors, fog of war, token vision (Dwarf Night Vision on Gundrik), done by Claude via the Claude GM user. Q10: Dustin wants NO password on the Claude GM user, even when Sable joins (his call; risk explained). Suggested a dated world backup before each session (keep last 10) built into "Start Malus"; he did not object. Grill session finished 2026-11-12.

**How to apply:** When campaign state changes, it goes in campaign-log.md on the PC, not only in project memory. See [[foundry-setup]].
- Voice (2026-11-11, "Give the DM a voice" thread): narrator voice built in J:\warhammer fantasy roleplay\Malus DM\voice\ (voice.py, voice-config.json, stop-voice.cmd, samples ryan/thomas). Uses edge-tts (free Microsoft neural voices, default en-GB-RyanNeural) with PC Python 3.10.6 at C:\Users\daldr\AppData\Local\Programs\Python\Python310\python.exe. Reads DM replies via a Claude Code Stop hook in Malus DM\.claude\settings.json; CLAUDE.md says to put dice/rules on "> " lines (not spoken). Dustin rejected the robotic built-in Windows voice. edge-tts cannot reach Microsoft from the cloud container.
- Foundry narrator (2026-11-12): module "malus-narrator" installed in Data\modules and enabled in Malus; voice-config.json "output" = "foundry" (options speakers|foundry|both). voice.py writes clips + latest.json to Data\malus-narrator\; the active GM's client polls it and broadcasts audio to all players. Dustin heard the test line. Voice is silent if no GM is logged into Malus. If the "Claude" GM user is logged in too, it becomes activeGM and plays instead; log it out after use.
- Dustin declined to change his Foundry Gamemaster password (2026-11-12). Do not raise it again.
