---
name: youtube-music
description: YouTube music in Malus via Foundry Tube module + "YouTube Music" macro (2026-11-17), how the DM drives it
metadata:
  type: project
  modified: 2026-11-17T02:23:52.196Z
---

Thread "Play YouTube music in Foundry" (2026-11-17). Dustin asked "add ability to play youtube music".

- Module: **Foundry Tube** (shradee/foundry-tube 1.5.0, id foundry-tube, compat min 13 / verified 14). Copied straight into Data\modules\foundry-tube via folder access (no admin install). ENABLED and tested 2026-11-17 (search + play + volume + stop work from a GM client). Restart had to be done by Dustin (RC auto-mode blocked Stop-Process on Foundry).
- Why it: 5 layers playing at once, queues, YouTube playlist import, saved presets (per GM user), word search (search goes through public CORS proxies r.jina.ai / codetabs / allorigins), synced for all players, GM-only controls, players get own volume. Widget = TV button in Token controls; hidden on startup by default.
- Alternative vetted: yfgi21/foundry-youtube-sync 0.1.4 (v14 only, sits in Playlists sidebar, has a real macro API, single track). tuxagon/youtube-in-foundry, dxcufgb scenario-soundtracks (v13) not chosen.
- Macro **"YouTube Music"** (id BIkpnWHcAhQMiX13, GM-only, in DM Tools folder) wraps window.tubeApp: actions play/add/search/stop/pause/resume/next/volume/loop/preset/save/show/status, args.layer 1-5. Source copy: /mnt/project-files/youtube-music/youtube-music-macro.js and Data\assets\malus-youtube\.
- DM kit CLAUDE.md has a "YouTube music" section (backup CLAUDE.md.pre-youtube.bak). DM uses it only when Dustin asks or for his presets; CC0 Ambience stays default; volume ~30-40.
- TUTORIAL.md also has a YouTube section (how to explain it; backup TUTORIAL.md.pre-youtube.bak). Foundry served a stale copy of Data\assets\malus-youtube\youtube-music-macro.js after overwrite; patch the macro in-place instead.
- Player autoplay setting is off by default: a player who reloads mid-track hears it from the next change.
- 2026-11-19, thread "Set up Gundrik's deal music cue": Dustin's own playlist "foundry" (`list=PLMukfAVPDeow`
  looks cut off but is a complete 13-character legacy id; 116 tracks) and Gundrik's theme "gundrik's deal"
  (its first four tracks, the Uncut Gems score) are in dm-kit/foundry/music-library.json. soundscape.js
  plays them on layer 1 (ops music, theme, theme end, library); the YouTube Music macro has the same
  actions. Commit 94ccebb, not yet deployed or tested: what's left is in
  project-files/briefs/handoff-gundrik-theme.md. Foundry Tube's playlist import stops at 100 tracks (the
  watch page has them all); the Claude login's YouTube players never play (sound locked), so music tests
  need the Gamemaster window.

Related: [[module-search-v14]], [[foundry-claude-gm-login]].
