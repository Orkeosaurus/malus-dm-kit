---
name: suno-music
description: "Suno music for Malus - official Suno MCP connector only, mood library, build-suno.js, ducking in malus-narrator ambience.js; status"
metadata:
  node_type: memory
  type: project
  originSessionId: 9600286d-65f0-4119-af0d-507a20421fff
  modified: 2026-11-15T00:53:04.128Z
---

- Legit route: Suno's official MCP connector (beta since 2026-10-28), https://api.suno.com/mcp, OAuth with Dustin's own Suno login, no key, works on the free plan (early-access signup at suno.com/mcp may be needed). Suno's developer API (platform.suno.com) is partner-only beta. Third-party "Suno API" sites are unofficial and break the terms: don't use them or his cookie.
- Terms: free-plan output is personal/non-commercial only (a home game is fine); getting audio other than through Suno's own download channels is banned; downloads are tier-limited.
- Built 2026-11-14: mood folders + moods.json (style prompts) in FoundryVTT Data\assets\malus-suno; Malus DM\foundry\build-suno.js makes "Suno: <name>" playlists (folder "Suno music", flag malusAmbience {kind, suno:true}) with loudness matched to the CC0 tracks; malus-narrator ambience.js ducks the ambience's music channel while a kind "music" Suno playlist plays; build-ambience.js no longer deletes Suno playlists. CLAUDE.md has a "Suno music" section. Build tested on v14; ducking not yet tested live (Dustin was mid-session).
- 2026-11-15: Suno added as a claude.ai custom connector (Customize > Connectors, via Dustin's Chrome) and to Claude Code user config (claude mcp add, needs /mcp auth). Linking failed: "Connecting AI apps to Suno isn't available for your account yet" -> Dustin must fill the early-access Typeform (sunomusic.typeform.com/to/JMPYxZqQ, 24-48h). OAuth scopes include download, credits:spend, library read/write. Dustin can't easily use terminal /mcp; prefer the claude.ai connector route.
- Waiting on: Suno early access approval, then click Connect on the Suno connector. Unknown: whether the MCP returns downloadable audio; if not, Dustin downloads from suno.com into the mood folders.

**Why:** Dustin wants generated grimdark/Diablo-style music in play without breaking Suno's terms.
**How to apply:** Pre-generate per mood between sessions; don't generate mid-scene unless asked. See [[malus-campaign-setup]].
