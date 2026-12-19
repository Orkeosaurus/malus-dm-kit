---
name: foundry-claude-gm-login
description: How Claude makes changes inside Foundry (Malus) without Dustin pasting macros - log in as the "Claude" GM user in the built-in browser
metadata:
  type: reference
  modified: 2026-11-25T04:47:57.169Z
---

Dustin's rule (2026-11-12): never give him macros to paste; do Foundry changes yourself.

Working route (verified 2026-11-12): Dustin made a Foundry user **"Claude"** (Gamemaster role, id G9ZtV5wxFgmfuKCY, **no password**) in Malus. In the Claude desktop app's built-in browser (Claude_Browser tools) on his PC:
1. Navigate to http://localhost:30000/join.
2. In page JS: `fetch('/join',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'join',userId:'G9ZtV5wxFgmfuKCY',password:''})})`, then navigate to /game and wait for `game.ready`.
3. Run the macro code via javascript_exec (game.actors, scene.updateEmbeddedDocuments, etc.).
4. Navigate back to /join when done.
Works while Dustin is also logged in as his own Gamemaster user (his user is greyed out on the join page, which is why the separate Claude user exists). Foundry must be running.

Gotchas: never type a password (hard rule; Dustin once posted his GM password in chat; not stored, he was advised to change it). His browser autofilled a password into the Claude user once; he had to clear it. After a token texture update, the client may show the old value until a page reload; check `_source` or reload.

**The hidden login (2026-11-25, #64/#67 PC step):** Start Malus runs this user as a headless Edge with CDP on port
9333 (`dm-kit/panel/claude-login.mjs`; PC-step scripts reach it through `tools/claude-login.mjs`). While in, it is
Foundry's active GM and first in the user list, so the system's round-end cards and NPC test dialogs open there,
unseen. A real page reload of it leaves it on /join: `game-on.mjs` then prints "unknown" and the sync won't merge;
`node dm-kit/panel/claude-login.mjs` brings it back (allow-listed in the repo .claude/settings.json on Dustin's word 2026-11-26, 3185201: PC steps run it without asking, only when no player is in). The world holds an empty, active,
scene-less encounter that this login views unless a script views another.
Since 12-19 (4754b02) `claude-login.mjs` closes the old Edge with Browser.close and starts the new one through Windows,
outside the Claude app, so its storage survives restarts (why: [[claude-app-private-appdata]]).

The MCP bridge can only set actor img/name/system, not token art, prototype tokens or macros. See [[player-character-gundrik]], [[dm-play-setup]].

From the MEMORY.md index (moved 2026-11-17, wording unchanged): Foundry "Claude" user (2026-11-12): Dustin created a user named Claude, role Gamemaster, blank password, so Claude can log into Malus in a browser on the PC and do what the bridge cannot (token pictures, and likely pins/scenes/macros). Used successfully by the "Set Gundrik's token art" thread. Never type or store Dustin's own Gamemaster password (he posted it in chat once and was advised to change it; 2026-11-12 he said "not changing my password", so do not raise it again, and still never use it). 2026-11-12: Dustin decided to keep NO password on the Claude user even when Sable joins; risk already explained, do not re-ask.
