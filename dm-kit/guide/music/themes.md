When: cueing or ending a character's theme (`theme`), a PC with two themes.
# Character themes (from the guide's "YouTube music")
| What | args |
|---|---|
| A character's theme | `{action: "theme", name: "<theme>"}` (or `pc: "<PC>"`); end it with `{action: "theme", end: true}` |
- **Character themes.** A theme belongs to one PC (`for` in the library; ask for it by `name`, or
  by `pc` with the PC's name, never `for`) and has a moment (`when`); which PC has which theme is
  under "The party". A PC with two themes answers `pc` with both and when each fits: then ask by
  `name`. Cue it when that PC's player has them start such a moment,
  never to push them into one. End it when the moment is over: that brings back what layer 1
  played before (fight music, if a fight is still on), or quiet. At most once a scene, and don't
  announce it. Themes and the score's calls above are the only layer-1 music you start without
  being asked. While one is on, the soundscape line in `status` reminds you to end it.
