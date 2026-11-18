---
name: dm-alerts-design
description: "DM Helper \"eyes\" (table digest, status, watches, alert turns, quiet nudge, held table chat) - built and tested 2026-11-17; where the code is, settings, v14/Ninjo surprises"
metadata:
  node_type: memory
  type: project
  originSessionId: 37f2c96c-f54e-4add-9152-3245080c9e23
  modified: 2026-11-17T08:57:49.590Z
---

Built 2026-11-17 (Opus build thread) from project file briefs/dm-helper-awareness.md (design thread "LLM thread", Fable). All six of Dustin's decisions D0-D6 are in that brief; don't re-ask them. Second build (local model / Ollama or KoboldCpp, chat screening by model, story-so-far, lorebook) is NOT done and needs its own brief; the seam is `watch.chat_for_dm()` in panel\watch.py. Moving Ollama models to G: needs Dustin's own written OK.

What exists now:
- malus-narrator `watch.js` (loaded from narrator.js): on the table GM client, posts events to bridge POST /observe (moves with location labels, doors, PC vitals, conditions, items, players' scene views, active scene, player logins, pause). Evaluates watches stored on the "DM Helper" journal flag `world.dmHelperWatches`. Test switch: journal flag `world.dmHelperWatchTest` = ms timestamp until which Claude-login events count as a player's (auto-expires; cleared after the build test). Global `DMHelperWatch` {where, doorLabel, placeOf, clearSight, inject, test, watches, flush} on every GM client.
- panel\bridge.py + panel\watch.py (pure, unit-tested: `python -m unittest test_watch` in panel, 26 tests). Digest prepended to every prompt; alert turns are raw prompts with no history entry and are not shown as "DM is thinking"; a reply of only `> (quiet)` is dropped. Settings panel\watch-config.json (alerts_on, bundle 3 s, gap 30 s, quiet 5 min, zero_wounds_alert, digest 12 lines, hold_table_chat on, stale_alert_minutes 10, debug_log_prompts off). Logs: panel\logs\alerts.log (every alert/nudge turn and outcome), prompts.log (only when debug_log_prompts is true). GET /state also reports alerts_on and table {seen_ago, paused}.
- Judgment calls made in the build (tell Dustin if asked): alerts that arrive while the DM is busy ride on the next prompt, but if nobody types within 30 s after the DM goes idle they get their own turn; alerts with Alerts off / paused / no session ride on the next prompt instead of being lost; "session live" also needs someone to have spoken in the last 2 hours; only player-login events and typed/rolled messages arm the quiet nudge; GM logins' presence isn't reported.
- dm-helper.js new actions: status, watch {op add|list|remove|clear}, name-door. Watch kinds area (region or rect in yards -> GM-only Region flagged world.dmHelperWatchRegion), door, near (`target`), vital/condition/item (`who`).
- panel.js: "Alerts: on/off" button (GM logins) -> POST /alerts; Foundry chat now forwarded as kind "chat" (questions / lines naming DM, GM, Claude, tutor go at once; the rest held as "Table chat:" digest lines).
- CLAUDE.md section "DM Helper: eyes on the table"; OOC chat, Before-each-session step 3 (status), action-log first use-case and new-campaign reset updated. TUTORIAL.md keep-list includes the section. Backups: FoundryVTT\Backups\pre-watch-2026-11-17 (world, module, dm-kit copies) and *.pre-watch.bak next to each changed file.

Surprises found (v14.370 / Ninjo 14.2611.1):
- Ninjo's MCP bridge runs through the **Claude** login (status role "active"), not the table GM, so the DM's own tool calls show as Claude and are ignored outright; the brief's busy rule for GM-login events is kept as a backstop.
- Ninjo execute-macro refuses args named token, actor, speaker, character or scope ("Nothing ran"). Hence `target` and `who` in the watch action.
- A GM's `token.update({x, y})` in v14 is still stopped by walls and closed doors (constrained movement). Scripted test moves need the door open.
- The Foundry app GM window, when hidden/minimised and silent, has its repeating timers throttled to about once a minute (Chromium intensive throttling). watch.js therefore sends from a one-off timeout started in the hook; heartbeats may come only every ~60 s (bridge treats the table as alive for 150 s). narrator.js's 1 s voice-feed interval probably lags the same way when the GM window is hidden and nothing plays on it: untested, check if voice lags when Dustin plays from the player login.
- RegionDocument.testPoint({x, y, elevation}) works for any scene without its canvas. Region visibility LAYER (0) is GM-only.
- `game.socket.emit("reload")` from the Claude CDP page reloads every other client, including the Gamemaster window (then `location.reload()` for the Claude page). Used to load module changes without Dustin.

See [[malus-campaign-setup]], [[foundry-bridge-quirks]].
