---
name: dm-folder-plugins
description: What DM turns on the PC deliberately do NOT load - four plugins switched off in the DM folder and Dustin's claude.ai connectors (Gmail, Drive, M365, Docs) switched off in bridge.py on 2026-11-18
metadata:
  type: project
  modified: 2026-11-18T06:41:50.133Z
---

DM turns (started by `Malus DM\panel\bridge.py`) are kept lean on purpose. Done in thread "Set standing workflow rules and skills", 2026-11-18.

- **Plugins OFF in the DM's folder:** `Malus DM\.claude\settings.json` enabledPlugins (tracked in the repo since 2026-11-18; before that settings.local.json) sets `mattpocock-skills@mattpocock`, `mattpocock-skills@synced`, `cloudflare@cloudflare` and `design@synced` to false. **Why:** the `grilling` skill triggers on the word "grill" and would misfire when a player grills an NPC; Cloudflare and Design added 24 skills and 10 MCP servers to every turn. Verified with `claude plugin list` and a test turn.
- **claude.ai connectors OFF for DM turns** (Dustin's "ok", 2026-11-18): bridge.py starts the DM, campaign and tutorial alike, with `DM_ENV` = `MALUS_PANEL=1` plus `ENABLE_CLAUDEAI_MCP_SERVERS=false`. That is a documented per-process switch in Claude Code 2.1.325, so his other Claude Code sessions keep their connectors. Tested with a real tutorial turn: 166 tools offered against 269 before (103 connector tools gone), foundry-mcp still connected, all 138 panel tests pass. Test file `panel\test_dm_env.py`; backup `bridge.py.pre-connectors-off.bak`; three-line note in `panel\README.md`.
- The user-level `suno` MCP server still loads (needs-auth) on purpose; it is the one the DM kit's Suno section means.
- The rules clerk is separate: it starts with --restricted --disable-slash-commands and gets no skills.

**How to apply:** a new plugin or connector on Dustin's account will not reach the DM through claude.ai, but a new user-level plugin WILL load in DM turns unless it is added to that enabledPlugins list as false.

Related: [[workflow-rules-and-skills]], [[dm-play-setup]]
