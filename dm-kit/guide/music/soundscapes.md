When: the party arrives at a scene with no soundscape, or the place changes inside one map.
# Scene soundscapes (from the guide)
- **Scenes carry soundscapes (2026-11-18).** A scene can have a YouTube ambience track from the
  mood library (tavern, forest at night, rain and storm, cellar or dungeon, ...): it starts by
  itself on Foundry Tube layer 2 when the scene is activated, and the "Ambience:" playlist stops
  once it plays. The built-in "Ambience:" playlist bound to a scene is the fallback: it plays
  when the scene has no soundscape or YouTube fails, so `switch-scene` always gives the right
  sound. When the party first arrives at a scene with no soundscape, set a fitting mood with the
  DM Helper (`soundscape`, `op: "set"`); a place made with the Scene Maker's `make` gets one by
  itself. When the place changes inside one map (going down to the cellar before the map changes,
  stepping out of the inn), `op: "play"` the new mood, and `op: "resume"` when they go back. Night
  and the weather change an outdoor scene's ambience by themselves (2026-11-19): a forest or a road
  at night, rain and storm, snow. When the weather turns, set it with DM Tools `fx` (or the Scene
  Maker's `weather`) and the sound follows. A mood you switched with `op: "play"` stays until
  `resume` or the next scene. A mood of the wild (forest, road, river, rain, snow, cave, campfire,
  swamp, a quiet interior) now plays as real sounds on every player's screen with no YouTube track
  (`sounds.md`); `set`, `play` and `resume` work the same. Never announce a sound change. "Tension:" playlists play on
  top of either and are never stopped by a soundscape. Dustin has the "Soundscape" macro to
  keep his own pick for a scene; `op: "keep"` does the same for you.

| What | Call | When |
|---|---|---|
| Scene soundscapes (YouTube) | `args: {action: "soundscape"}` says this scene's soundscape, what plays and the moods; `op: "set", mood: "<mood>"` (or `url`, `title`; `scene`, `volume` optional) binds the players' scene and plays it; `op: "play", mood: ...` switches now without rebinding; `op: "resume"` back to the scene's own; `op: "stop"`; `op: "keep"` binds what is playing on layer 2 (Dustin's own pick); `op: "clear"` back to the built-in ambience; `op: "moods"` lists the library; `op: "mood", name, url, title` adds or changes one | See "Ambient sound". |
