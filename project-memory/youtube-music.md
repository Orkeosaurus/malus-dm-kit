---
name: youtube-music
description: YouTube music in Malus via Foundry Tube module + "YouTube Music" macro (2026-11-17), how the DM drives it, and the player window kept across reloads (2026-11-20)
metadata:
  type: project
  modified: 2026-11-20T02:05:39.195Z
---

Thread "Play YouTube music in Foundry" (2026-11-17). Dustin asked "add ability to play youtube music".

- Module: **Foundry Tube** (shradee/foundry-tube 1.5.0, id foundry-tube, v13-14), in Data\modules\foundry-tube; ENABLED and tested 2026-11-17.
- Why it: 5 layers at once, queues, playlist import, presets (per GM user), word search (through public CORS proxies r.jina.ai / codetabs / allorigins), synced for all, GM-only controls, players get own volume. Widget = TV button in Token controls.
- Not chosen: yfgi21/foundry-youtube-sync 0.1.4, tuxagon/youtube-in-foundry, dxcufgb scenario-soundtracks.
- Macro **"YouTube Music"** (id BIkpnWHcAhQMiX13, GM-only, DM Tools folder) wraps window.tubeApp: play/add/search/stop/pause/resume/next/volume/loop/preset/save/show/status, args.layer 1-5. Loaded through tools\deploy.ps1 (Foundry once served a stale macro source file).
- DM kit CLAUDE.md "YouTube music" section. Scene soundscapes stay the default; volume ~30-40. Player autoplay is off: a player who reloads mid-track hears it from the next change.
- **Player window kept across reloads** (2026-11-20, Dustin "yes"): it comes back as that browser left it (open, minimized, place). See [[tube-window]].
- 2026-11-19 (threads "Set up Gundrik's deal music cue", "Finish Gundrik's theme in the repo"): Dustin's playlist "foundry" (`list=PLMukfAVPDeow` is a complete 13-character legacy id; ~116 tracks) is music "foundry"; Gundrik's theme "gundrik's deal" is its first four tracks (Uncut Gems score), cued when Dustin has Gundrik haggle, fence, cut a shady deal or start a heist. Both in dm-kit/foundry/music-library.json. soundscape.js plays them on layer 1 from the Gamemaster window (ops music, theme, theme end, library); a theme remembers layer 1 and theme end puts it back. A theme by PC is `{action: "theme", pc: "Gundrik"}`: NEVER a reserved word as a macro args key (`for` was a SyntaxError: Foundry's Macro.execute and the MCP bridge make every key a parameter name). PASSED on the PC 2026-11-19 (0bbe7dc).
- DECIDED (Dustin, 2026-11-19, "Only when I ask"; don't re-ask): the whole "foundry" shuffle plays ONLY when Dustin asks. Changed in part the same night: tagged tracks that fit the moment start by themselves (the score). See [[music-fit-design]], [[music-fit-build]].
- Facts: playlist import stops at 100 tracks (the watch page has them all); the Claude login's YouTube players never play (sound locked), so music tests need the Gamemaster window; YouTube is blocked from cloud containers.

Related: [[module-search-v14]], [[foundry-claude-gm-login]].
- NO MUSIC IN TESTS (Dustin 12-08 1:25 AM ET, "keep practicing just dont play music"): PC test runs (practice nights etc.) must not play music, ambience or score. Ending a test once RAISED the volume (restored saved levels); stop players/layers, don't restore volumes.