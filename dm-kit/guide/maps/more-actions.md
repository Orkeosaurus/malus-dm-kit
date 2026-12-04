When: building or changing a map in prep, a token in a wrong place, the land new places are made in, the places made so far.
# Scene Maker: actions for prep and repair (from the guide)
- **Building or changing a map:** follow `foundry/MAP-CONVENTIONS.md` (real art as tiles,
  a square grid of 2 yards a square on battle maps, furnished interiors, and labels/pins placed from building footprints with
  `foundry/map-kit.js`, never at loose coordinates). For a place with no scene yet, see Places on the fly.

| Action | Use |
|---|---|
| `check {fix?, all?}` | Lists tokens in a wrong place (on a wall, on furniture, on another token, walled in, off the map) and props across a wall. `fix: true` moves the Scene Maker's own NPCs to free ground beside where they were; `fix: ["<name>"]` one it did not place. A PC's token is only reported: ask that player. `all: true` checks every scene. |
| `theme {land?}` | The land new places are made in (reikland, kislev, mountains, marsh, forest, south). Set it when the party crosses a border. With no land, it says the current one. |
| `build {place, kind: "room", rooms: ["taproom", "cellar"]}` or `{kind: "yard", buildings: [...], props?}` | A piece-built map for a place no ready map fits. Ahead of time or in a break only (it refuses while players are on). Look at it with `get-scene-image` before play. |
| `places {}` | Places made so far. `{older: N}` is a tidy-up list for Dustin; it deletes nothing. |
