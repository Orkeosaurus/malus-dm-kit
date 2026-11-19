# Handoff: Gundrik's deal theme and the "foundry" playlist

Status: PASSED on the PC 2026-11-19 (second run, 0bbe7dc: 22 of 24, the 2 fails were the test's own track count, fixed since)
Thread: "Set up Gundrik's deal music cue" (2026-11-19). Handed off when Dustin moved all work to the repo.
Taken up in the cloud by thread "Finish Gundrik's theme in the repo" (2026-11-19): items 1 and 3 below
are done, item 2 is now the PC step at the end, item 4 was asked.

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
  layer 1", ops `music {name}`, `theme {name | pc}` (it was `for` until the first PC test: see below), `theme {end: true}`, `library`. The layer helpers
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

## Cloud thread, 2026-11-19 ("Finish Gundrik's theme in the repo")

- **Tested against mocks** of Foundry, Foundry Tube 1.5.0 (its real `broadcastState`, `playNext`,
  `_syncPlaylistState` copied) and the YouTube player: `node --test tools/test/*.test.mjs`, 15 tests.
  The build's code passed its main paths. Five gaps were found and fixed in `soundscape.js`:
  - `music` asked for while it already plays restarted and reshuffled the queue; now it answers
    "already playing" (and `{action: "next"}` skips a track).
  - A theme over a track played by hand with the plain macro called it "music "foundry"" at theme
    end; now the music's name is kept only while layer 1 still holds that music's own queue.
  - `music` during a theme now says the theme ended.
  - `theme end` after the Gamemaster window was reloaded said "no theme is playing" while the
    theme went on for everyone; now a layer 1 holding exactly a theme's tracks is ended (quiet).
  - The theme asked for again after such a reload saved the theme itself as "what played before",
    so theme end would have started it over; now it answers "already playing" and ends quiet.
- **Not testable in the cloud:** YouTube is blocked from cloud containers, so the live playlist read
  (the watch page through r.jina.ai) is checked only on the PC.
- **DM kit lines added** (`dm-kit/CLAUDE.md`): three rows and three bullets in "YouTube music",
  written for any PC (the guide names PCs only in its campaign section), and one bullet under "The
  party" that names Gundrik's theme.
- **Open question answered** on a decision card: Dustin chose "Only when I ask" (2026-11-19), so the DM
  never starts "foundry" on its own. Built that way: only when Dustin asks (the library's `when` and the DM kit line
  both say so). If he picks otherwise, change `music.foundry.when` in `music-library.json` and the
  "The music library" bullet in `dm-kit/CLAUDE.md`.

## PC step (replaces item 2 above)

The usual steps in `docs/agents/pc-step.md` (game off, sync run, deploy check), then step 4:

    node dm-kit/build-test/gundrik-theme/test-music.mjs

Needs the Gamemaster window (Foundry app) open and no players in the game. The script reloads that
window so it runs the pushed `soundscape.js`, then prints `>>> Dustin: click once anywhere in the
Gamemaster window`: sound there starts only after a click, and it waits up to 3 minutes for it. It
then checks, through the hidden Claude login as the DM's bridge does: the library; "foundry" plays
the live playlist minus the theme tracks (115 on 2026-11-19), shuffled, at volume 30, with no Uncut
Gems track; asking again leaves it playing; layer 2
untouched; another client gets the same track; the theme plays the four Uncut Gems tracks in order
at 40; the status line reminds the DM; theme end brings the music back on the same track; a theme on
a quiet layer 1 ends quiet. It puts layer 1 back as it found it, stopped, and exits 0 when every
check passes. Without the click it reports the sound checks as not run; a request left waiting is
always cancelled before layer 1 is put back; run it again with `--no-reload --wait 10` (minutes) when Dustin can click.
A WARN that YouTube couldn't be read means the saved track list played: the live read
failed (proxies down), which is not a failure of the build. A WARN that the live playlist differs
from the saved fallback list names the new and gone tracks (id and title): copy them into
`dm-kit/foundry/music-library.json` (`music.foundry.tracks`, `tracksAsOf`) in a cloud commit when
convenient. `--no-reload` skips the reload.

## First PC test, 2026-11-19 (commit 2e41e6a): not passed, fixed in the cloud

1. `{action: "theme", for: "Gundrik"}` failed with "SyntaxError: Unexpected token 'for'": Foundry's
   `Macro.execute` and ninjos-foundry-mcp's runScript make every args key a parameter name, and
   `for` is a reserved word. The key is now `pc` (soundscape.js, youtube-music.js, the DM kit row,
   the tests). The cloud mocks now run the macro the way Foundry does, so a key like that fails there
   too (a test checks it).
2. The first call right after the reload got "the Gamemaster window didn't answer"; one second later
   it worked. The script now waits 10 s after the reload and retries that answer up to 6 times.
3. No click came within 3 minutes, so the sound checks were not run. A request left waiting for the
   click no longer lingers: `theme end` cancels it (the script does that when no click comes), a
   newer music or theme request replaces it, and one older than 10 minutes doesn't start.

## Second PC test, 2026-11-19 (commit 0bbe7dc): the build passed

22 checks passed, 2 failed, and both fails were the test's own count: it expected 112 tracks, and
Dustin's playlist now has 115 besides the theme (3 new: Flogging Molly "Devil's Dance Floor",
Apocalypse Now "The End", Inis Mona). The live read worked. The library call needed one retry.

Side effect of the first run: its music request, left waiting for the click, started after that
run's restore and replaced the 102-track queue layer 1 held before. That queue is still in the
`foundry-tube.tabsState` world setting in backup `malus-2026-11-19_012051-before-rebuild-test`.

Fixed in the test (no change to the build, so no rerun needed): the count is read from the music
answer (live count minus the theme), a WARN lists tracks that differ from the saved fallback list,
and the restore at the end first cancels any request still waiting for the click.
