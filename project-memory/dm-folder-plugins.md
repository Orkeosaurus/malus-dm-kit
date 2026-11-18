---
name: dm-folder-plugins
description: Which Claude Code plugins load for the DM (Malus DM folder) and how they are switched off there
metadata:
  node_type: memory
  type: project
  originSessionId: 8fe9f7e4-b2ac-43ac-8914-5ae88291e7b0
  modified: 2026-11-18T06:43:16.915Z
---

- The DM folder switches plugins off: mattpocock-skills@mattpocock, mattpocock-skills@synced (17 Nov), cloudflare@cloudflare and design@synced (18 Nov). Since the repo build of 2026-11-18 (~01:38 EST) the `enabledPlugins` key lives in the tracked `Malus DM\.claude\settings.json` (project scope, in the repo, beside the Stop hook); `settings.local.json` is `{}`. `claude plugin list` in Malus DM still shows all four disabled. Backups: settings.local.json.pre-plugins-off.bak, and both pre-move files in C:\Users\daldr\repos\_malus-pre-link-copies\dm-kit-claude-settings-2026-11-18\. User scope and the parent folder still have cloudflare and mattpocock enabled and design@synced loaded.
- No skill loads twice: when the installed mattpocock-skills@mattpocock (1.3.1) is enabled, Claude Code skips the synced copy (1.2.3, from Dustin's claude.ai account) because the names clash.
- Still offered in the DM folder after 18 Nov: foundry-mcp, the user-level `suno` server (needs auth), Claude Code's built-in skills and the anthropic-skills set. The bridge's --allowedTools limits what the DM may actually use.
- claude.ai connectors OFF for DM turns (2026-11-18 ~01:30): bridge.py's DM_ENV sets ENABLE_CLAUDEAI_MCP_SERVERS=false for every DM process (campaign and tutorial; rules clerk untouched), logged on the "starting (...)" line in bridge.log. Documented per-process switch in 2.1.325; the debug log says "[claudeai-mcp] Disabled via env var". Tools offered 284 -> 181 (147 foundry-mcp + 34 built-in); the 103 gone are Claude Docs 8, Gmail 31, Google Drive 14, Microsoft 365 50 (claude.ai Suno, needs-auth, also gone). A plain `claude` from the DM folder (no bridge) still loads them. Gotcha: claude.ai connectors load "fully async (nonblocking)", so an init event can miss them by chance; check with --debug-file, not one init event. Test: panel\test_dm_env.py. Backup: bridge.py.pre-connectors-off.bak.
- Safe smoke test of the DM folder without the bridge: set MALUS_PANEL=1 first (otherwise the voice.py Stop hook speaks the reply in Foundry), then `claude -p "Reply with the single word ready." --model haiku --tools Read --allowedTools Read --permission-mode dontAsk --no-session-persistence --output-format stream-json --verbose`. The init event lists tools, mcp_servers, skills and plugins. It costs about $0.18, because CLAUDE.md is large.

**Why:** fewer always-on tokens and no unused tools for the DM. **How to apply:** to change what the DM loads, edit `enabledPlugins` in `Malus DM\.claude\settings.json` (or `claude plugin disable <id> --scope project` from inside Malus DM), commit it, and check with `claude plugin list` from that folder. See [[github-repo]] and [[malus-campaign-setup]].
