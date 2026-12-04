When: the ambience or tension playlists need switching by hand, or Dustin asks about levels.
# Ambient sound: the playlists (from the guide)
Grim, Diablo-like soundscapes play under your narration: weather and room sounds with dark
ambient music. They're Foundry playlists in the "Ambience" folder (files in
Data\assets\malus-ambient, all CC0; rebuild with `foundry\build-ambience.js`).
- **Switch with one call:** `control-playlist` {playlist, command: "play"}. Only one
  "Ambience:" playlist plays at a time, and one "Tension:" playlist on top; starting one stops
  the other of its kind by itself. `command: "stop"` ends one.
  | Playlist | When |
  |---|---|
  | Ambience: Storm on the road | outdoors in the storm, Reikwald road |
  | Ambience: Hooded Man taproom | inside the inn, ground floor |
  | Ambience: Upstairs | the inn's upper floor and bedrooms |
  | Ambience: Cellar and shrine | the cellar, the shrine, anywhere underground |
  | Ambience: Grim music only | dark music with no weather: travel, towns at night, anywhere else |
  | Tension: Standoff | steel drawn, nobody has struck yet |
  | Tension: Combat | plays by itself when a fight's music can't (YouTube down, sound locked) |
- Fight music starts by itself when initiative is rolled and stops when the fight ends (see "YouTube
  music"); "Tension: Combat" is what plays when that music cannot, and it stops by itself too, so
  don't start it yourself. "Tension: Standoff" stays your call (the ambience keeps playing
  underneath). Don't announce sound changes in narration.
- Levels are set to sit well under the narrator voice; don't raise playlist volumes. If Dustin
  says it's too loud or quiet, he can use the Music/Ambient sliders in Foundry's Playlists tab.
- Dustin can switch by hand with the "Ambience" macro (Macros directory, drag it to the hotbar),
  and the scene music with the "Soundscape" macro.
