# Handoff: Gundrik's deal theme and the "foundry" playlist

Status: ready-for-agent (code committed, not yet deployed or tested)
Thread: "Set up Gundrik's deal music cue" (2026-11-19). Handed off when Dustin moved all work to the repo.

## Goal

1. Dustin's YouTube playlist "foundry" plays as Foundry music (his words: "link the playlist to the foundry music").
2. The Uncut Gems score is Gundrik's personal theme ("Gundrik's deal"), cued by the DM when Gundrik
   haggles, fences, cuts a shady deal or runs a heist. Built generic: any character can have a theme.

## Decisions made

- The link Dustin gave is complete: `PLMukfAVPDeow` is a real 13-character legacy playlist id, not cut off.
  The playlist is his own, titled "foundry", 116 tracks on 2026-11-19 (Uncut Gems first, then Berserk,
  Summoning, Penderecki, Barry Lyndon, Conan, Total War: Warhammer 3 ...). All 116 passed YouTube's
  oEmbed check (embedding allowed).
- Gundrik's theme is the playlist's first four tracks (Oneohtrix Point Never / Daniel Lopatin): The Ballad
  Of Howie Bling, Pure Elation, The Bet Hits, Uncut Gems. It plays in that order at volume 40.
- Both play on Foundry Tube **layer 1** (music). Layer 2 stays the scene soundscape and keeps playing.
- The "foundry" music is shuffled, at volume 30, and leaves out the theme tracks, so Uncut Gems stays
  Gundrik's.
- A theme remembers what layer 1 had. `theme end` puts it back (same track, same spot) or, if nothing
  was there, stops layer 1.
- The playlist is read live each time it starts, so Dustin's later edits to it count. Foundry Tube's own
  playlist import stops at 100 tracks, so the code reads the watch page (`watch?v=...&list=...`), which
  holds all of them. The track list saved in the library file is the fallback when YouTube can't be read.
- It runs in the table GM's window through the existing soundscape.js relay, like the scene
  soundscapes: that window waits for its sound to unlock and checks the track really starts.
- Foundry Tube's own shuffle is not used (it can pick an index outside the list). A track YouTube
  refuses (error 100/101/150) is skipped to the next.

## Done (this commit)

- `dm-kit/foundry/music-library.json` (new): `music.foundry` (url, volume, shuffle, skipThemes, the
  116-track fallback list) and `themes["gundrik's deal"]` (for, when, volume, tracks).
- `dm-kit/voice/foundry-module/malus-narrator/soundscape.js`: new section "music and character themes on
  layer 1", ops `music {name}`, `theme {name | for}`, `theme {end: true}`, `library`. The layer helpers
  take a tab (default layer 2, so the soundscape behaves as before). The DM Helper status line reminds the
  DM while a theme is on. Syntax-checked, and the edited module loads in Foundry (import from the
  Claude login). Nothing in it was run yet.
- `foundry-macros/youtube-music.js`: actions `music`, `theme`, `library` hand off to soundscape.js
  `request()` (40 s timeout). Not deployed yet.
- `tools/deploy-map.json`: `music-library.json` is copied to `worlds\malus\dm-helper\`.

## Left to do

1. **DM kit lines (repo edit).** In `dm-kit/CLAUDE.md`, section "YouTube music", add two table rows and a
   bullet, and keep the section's other rules intact:
   - Rows: `Named music (a whole playlist, shuffled)` → `{action: "music", name: "foundry"}`;
     `Character theme` → `{action: "theme", name: "Gundrik's deal"}`, end with `{action: "theme", end: true}`;
     `What's in the library, and when` → `{action: "library"}`.
   - Bullet: "**Character themes.** A PC can have a theme (`{action: "library"}` lists them and when).
     Gundrik's deal (Uncut Gems) is Gundrik's: cue it when Dustin has Gundrik haggle, fence goods, cut a
     shady deal or start a heist, never to push him into one. End it when the moment is over; that brings
     back what layer 1 played before. At most once a scene, and don't announce it. A theme is the one
     layer-1 track you may start without being asked."
   - "foundry" is Dustin's own playlist: play it when he asks for music (see the open question below).
2. **PC step (pull, deploy, test).** `git pull`, then `tools\deploy.ps1` (copies music-library.json, loads
   the YouTube Music macro), F5 the Gamemaster window, click once in it (sound unlocks on a click). No
   players in the game while testing. Then, through the bridge (`execute-macro "YouTube Music"`):
   - `{action: "library"}` lists music "foundry" and theme "gundrik's deal".
   - `{action: "music", name: "foundry"}` answers "112 tracks shuffled" (116 minus the 4 theme tracks)
     and "now ..."; layer 1 plays at 30; layer 2 untouched.
   - `{action: "theme", name: "Gundrik's deal"}` answers "playing The Ballad Of Howie Bling" at 40.
   - DM Helper status shows the "Theme ... is on layer 1" reminder.
   - `{action: "theme", end: true}` brings the foundry track back at the spot it left.
   - With layer 1 empty: theme, then end, leaves layer 1 quiet.
   - A player login (headless Edge as "Dustin (Player)", see project-memory/pc) hears the same track.
   - Optional: a bad video id in a scratch copy of the library is skipped to the next track.
3. **Project memory:** add the music library and themes to `project-memory/youtube-music.md`.
4. **Open question for Dustin:** should the DM start the "foundry" playlist on its own (every session,
   under the soundscapes), or only when he asks? Recommended: only when asked. It has songs with vocals
   and metal (Bolt Thrower, Bathory, A Band of Orcs) that would fight the narrator voice.

## Notes for whoever picks it up

- Only the hidden Claude login and no Gamemaster window were open during the build. The Claude login's
  YouTube players never play (sound locked, players cued, state 5), so a real test needs the Gamemaster
  window, or a CDP click in the Claude page to unlock its sound. Every GM window that plays advances the
  queue when a track ends (Foundry Tube), which is why the queue is pre-shuffled here: two GMs then pick
  the same next track.
- Of Foundry Tube's three web proxies only r.jina.ai answered on 2026-11-19 (codetabs and allorigins gave
  error 522). The live read takes about 3 s (a 2 MB page).
- Layer 1 held a 102-track queue someone had loaded before this build (it starts "Medieval Fantasy Tavern",
  stopped). It was left alone; `music` replaces it and `theme` brings it back at `theme end`.

## Out of scope

- Scene soundscapes and the Ambience playlists (unchanged).
- Making themes from inside the game. A new theme is a new entry in music-library.json, then deploy.
