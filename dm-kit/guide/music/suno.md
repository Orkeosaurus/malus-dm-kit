When: Dustin asks for Suno tracks, or a Suno playlist is to be played.
# Suno music (from the guide)
Suno's official MCP connector (beta, Dustin's own Suno login, https://api.suno.com/mcp) can
make music. Never use unofficial "Suno API" wrappers or his cookie. Tracks are made ahead of
play and kept; during play just switch playlists like the Ambience ones.
- **Moods** are listed in `Data\assets\malus-suno\moods.json` (FoundryVTT Data folder,
  `C:\Users\daldr\AppData\Local\FoundryVTT\Data`): key, name, when to use it, and the Suno
  style prompt. Always make instrumentals, never name real artists or games in prompts.
- **Making tracks:** between sessions, or when Dustin asks, generate with the mood's style
  (vary it a little per track) and save the audio into `Data\assets\malus-suno\<key>\` with a
  short title as the filename (e.g. `rain-on-the-gallows.mp3`), only through a download
  Suno provides (its terms forbid ripping). If you can't download, ask Dustin to download it
  from suno.com into that folder. Each song costs Suno credits and takes a minute or two:
  never generate mid-scene unless he asks, and aim for 2 to 3 tracks per mood.
- **Then rebuild:** run `foundry\build-suno.js` in a GM client (log in as the Claude user).
  It makes a "Suno: <name>" playlist for every mood folder with tracks, in the "Suno music"
  folder, and matches each track's loudness to the CC0 music so levels stay under the voice.
- **Playing:** `control-playlist` {playlist: "Suno: Battle", command: "play"}, as with the
  Ambience ones. Moods of kind "music" replace the scene ambience's music (its weather and
  room sounds keep playing) and stop each other; "Suno: Standoff" and "Suno: Battle" are
  tension, so they replace "Tension: Standoff/Combat" and play on top. Stop a Suno music
  playlist to bring the scene's own music back. The Ambience macro lists them too.
- Free-plan tracks are for personal use only, which a home game is. Every song also lands
  in Dustin's Suno library.
