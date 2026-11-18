---
name: foundry-claude-gm-login
description: How Claude makes changes inside Foundry (Malus) without Dustin pasting macros - log in as the "Claude" GM user in the built-in browser
metadata:
  type: reference
---

Dustin's rule (2026-11-12): never give him macros to paste; do Foundry changes yourself.

Working route (verified 2026-11-12): Dustin made a Foundry user **"Claude"** (Gamemaster role, id G9ZtV5wxFgmfuKCY, **no password**) in Malus. In the Claude desktop app's built-in browser (Claude_Browser tools) on his PC:
1. Navigate to http://localhost:30000/join.
2. In page JS: `fetch('/join',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'join',userId:'G9ZtV5wxFgmfuKCY',password:''})})`, then navigate to /game and wait for `game.ready`.
3. Run the macro code via javascript_exec (game.actors, scene.updateEmbeddedDocuments, etc.).
4. Navigate back to /join when done.
Works while Dustin is also logged in as his own Gamemaster user (his user is greyed out on the join page, which is why the separate Claude user exists). Foundry must be running.

Gotchas: never type a password (hard rule; Dustin once posted his GM password in chat; not stored, he was advised to change it). His browser autofilled a password into the Claude user once; he had to clear it. After a token texture update, the client may show the old value until a page reload; check `_source` or reload.

The MCP bridge can only set actor img/name/system, not token art, prototype tokens or macros. See [[player-character-gundrik]], [[dm-play-setup]].

From the MEMORY.md index (moved 2026-11-17, wording unchanged): Foundry "Claude" user (2026-11-12): Dustin created a user named Claude, role Gamemaster, blank password, so Claude can log into Malus in a browser on the PC and do what the bridge cannot (token pictures, and likely pins/scenes/macros). Used successfully by the "Set Gundrik's token art" thread. Never type or store Dustin's own Gamemaster password (he posted it in chat once and was advised to change it; 2026-11-12 he said "not changing my password", so do not raise it again, and still never use it). 2026-11-12: Dustin decided to keep NO password on the Claude user even when Sable joins; risk already explained, do not re-ask.
