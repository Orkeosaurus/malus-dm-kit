---
name: youtube-music
description: YouTube music in Malus via Foundry Tube module + "YouTube Music" macro (2026-11-17), how the DM drives it
metadata:
  type: project
  modified: 2026-11-19T06:55:00.000Z
---

Thread "Play YouTube music in Foundry" (2026-11-17). Dustin asked "add ability to play youtube music".

- Module: **Foundry Tube** (shradee/foundry-tube 1.5.0, id foundry-tube, v13-14), in Data\modules\foundry-tube; ENABLED and tested 2026-11-17.
- Why it: 5 layers playing at once, queues, YouTube playlist import, saved presets (per GM user), word search (search goes through public CORS proxies r.jina.ai / codetabs / allorigins), synced for all players, GM-only controls, players get own volume. Widget = TV button in Token controls; hidden on startup by default.
- Not chosen: yfgi21/foundry-youtube-sync 0.1.4, tuxagon/youtube-in-foundry, dxcufgb scenario-soundtracks.
- Macro **"YouTube Music"** (id BIkpnWHcAhQMiX13, GM-only, in DM Tools folder) wraps window.tubeApp: actions play/add/search/stop/pause/resume/next/volume/loop/preset/save/show/status, args.layer 1-5. Source copy: /mnt/project-files/youtube-music/youtube-music-macro.js and Data\assets\malus-youtube\.
- DM kit CLAUDE.md has a "YouTube music" section. CC0 Ambience and scene soundscapes stay the default; volume ~30-40.
- Foundry once served a stale copy of a macro source file after an overwrite: macros now load through tools\deploy.ps1.
- Player autoplay setting is off by default: a player who reloads mid-track hears it from the next change.
- 2026-11-19, threads "Set up Gundrik's deal music cue" (PC) then "Finish Gundrik's theme in the repo" (cloud):
  Dustin's own playlist "foundry" (`list=PLMukfAVPDeow` looks cut off but is a complete 13-character legacy
  id; 116 tracks) is music "foundry", and Gundrik's theme "gundrik's deal" is its first four tracks (the
  Uncut Gems score), cued when Dustin has Gundrik haggle, fence, cut a shady deal or start a heist. Both
  in dm-kit/foundry/music-library.json (deployed to worlds\malus\dm-helper). soundscape.js plays them on
  Foundry Tube layer 1 from the Gamemaster window (ops music, theme, theme end, library; the YouTube
  Music macro has the same actions); a theme remembers layer 1 and theme end puts it back. DM kit lines
  in "YouTube music" (generic) and "The party" (Gundrik). A theme by PC is `{action: "theme", pc: "Gundrik"}`:
  NEVER a reserved word as a macro args key (`for` was a SyntaxError in the first PC test, because Foundry's
  Macro.execute and the MCP bridge make every args key a parameter name). PASSED on the PC 2026-11-19 (0bbe7dc;
  cloud mocks `node --test tools/test/*.test.mjs`; PC test dm-kit/build-test/gundrik-theme/test-music.mjs needs one
  click in the Gamemaster window). Playlist then had 115 tracks besides the theme. The first PC run's waiting request
  replaced the old 102-track layer-1 queue (backup malus-2026-11-19_012051-before-rebuild-test).
- DECIDED (Dustin, 2026-11-19, decision card "Only when I ask"; don't re-ask): the DM plays "foundry" ONLY
  when Dustin asks for music, never on its own (its vocal and metal tracks would fight the narrator).
  CHANGED IN PART the same night (thread "Make the music fit the mood and map"): tracks tagged as
  fitting the moment may start on their own once the score is built; the whole-playlist shuffle still
  plays only when he asks. See [[music-fit-design]].
- 2026-11-19 the score BUILT (6ac9644, PC step pending): fitting tagged music starts by itself at moments,
  replacing the guide's "music only when Dustin asks". See [[music-fit-build]].
- Facts: Foundry Tube's playlist import stops at 100 tracks (the watch page has them all); the Claude
  login's YouTube players never play (sound locked), so music tests need the Gamemaster window;
  YouTube is blocked from cloud containers, so the live playlist read is checked only on the PC.

Related: [[module-search-v14]], [[foundry-claude-gm-login]].
