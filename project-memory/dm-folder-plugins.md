---
name: dm-folder-plugins
description: Which Claude Code plugins load for the DM (Malus DM folder) and how they are switched off there
metadata:
  node_type: memory
  type: project
  originSessionId: 8fe9f7e4-b2ac-43ac-8914-5ae88291e7b0
  modified: 2026-11-18T06:06:19.168Z
---

- The DM folder switches plugins off in `Malus DM\.claude\settings.local.json` (local scope, kept out of the repo): mattpocock-skills@mattpocock, mattpocock-skills@synced (17 Nov), cloudflare@cloudflare and design@synced (18 Nov, done with `claude plugin disable <id> --scope local` from inside Malus DM). Backup from before 18 Nov: settings.local.json.pre-plugins-off.bak. User scope and the parent folder still have cloudflare and mattpocock enabled and design@synced loaded.
- No skill loads twice: when the installed mattpocock-skills@mattpocock (1.3.1) is enabled, Claude Code skips the synced copy (1.2.3, from Dustin's claude.ai account) because the names clash.
- Still offered in the DM folder after 18 Nov: foundry-mcp, the claude.ai connectors (Claude Docs, Gmail, Google Drive, Microsoft 365; Suno needs auth), Claude Code's built-in skills and the anthropic-skills set. The bridge's --allowedTools limits what the DM may actually use.
- Safe smoke test of the DM folder without the bridge: set MALUS_PANEL=1 first (otherwise the voice.py Stop hook speaks the reply in Foundry), then `claude -p "Reply with the single word ready." --model haiku --tools Read --allowedTools Read --permission-mode dontAsk --no-session-persistence --output-format stream-json --verbose`. The init event lists tools, mcp_servers, skills and plugins. It costs about $0.18, because CLAUDE.md is large.

**Why:** fewer always-on tokens and no unused tools for the DM. **How to apply:** to change what the DM loads, edit the local scope in Malus DM only, and check with `claude plugin list` from that folder. See [[github-repo]] and [[malus-campaign-setup]].
