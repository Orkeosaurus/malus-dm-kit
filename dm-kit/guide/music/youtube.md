When: Dustin asks for music, a search, a preset or a volume change.
# YouTube music: the macro (from the guide)
Dustin can play YouTube music in Foundry, and so can you. It plays for everyone connected,
on top of the Ambience playlists. The Foundry Tube module does it (the "TV" button in the
Token controls opens its window); you drive it with the **"YouTube Music"** macro:
`execute-macro {macroId: "YouTube Music", args: {action: ..., ...}}`. It answers with a short
result.

| What | args |
|---|---|
| Play a video or playlist now (replaces that layer) | `{action: "play", url: "https://youtu.be/...", loop: true}` |
| Queue after the current track | `{action: "add", url: "..."}` |
| Find by words | `{action: "search", query: "dark medieval tavern music", list: true}` lists results with links; without `list` it plays the first one |
| Stop | `{action: "stop"}` stops every layer; `{action: "stop", layer: 2}` one |
| Pause / resume / next track | `{action: "pause"}`, `{action: "resume"}`, `{action: "next"}` |
| Volume of a layer (0-100) | `{action: "volume", layer: 1, value: 40}` |
| Loop on/off | `{action: "loop", on: true}` |
| Saved queues (presets) | `{action: "preset"}` lists them, `{action: "preset", name: "Tavern"}` plays one, `{action: "save", name: "Tavern"}` saves the current queue |
| What's playing | `{action: "status"}` |
| Named music (a whole playlist, shuffled) | `{action: "music", name: "foundry"}` |
| What's in the music library, and when to play it | `{action: "library"}` |
- **Layers 1 to 5** play at the same time (`layer`, default 1). Layer 1 is music; layer 2 is
  the scene soundscapes (DM Helper `soundscape`, see "Ambient sound"): don't put anything on
  layer 2 with this macro.
- **The music library** (`library`) lists named music and character themes, each with when to
  play it. Named music is a whole YouTube playlist read fresh each time (so Dustin's later edits
  count), shuffled, at its own volume, leaving out every theme's tracks. "foundry" is Dustin's own
  playlist: play it only when he asks for music. Asking for music that is already playing changes
  nothing; `{action: "next"}` skips a track.
- Pick instrumental tracks with no talking or ads where you can; YouTube may still insert ads,
  and some videos can't play embedded (error 101/150: pick another).
- Search goes through public web proxies, so keep queries to plain music words.
- Presets belong to the GM user that saved them. Ones Dustin saves are the ones the bridge sees.
- If the macro says the module isn't active, skip the music and carry on narrating.
