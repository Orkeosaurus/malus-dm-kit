When: a door, light, hide or show line that did not happen, a new fixed light (a fire started, a lamp on a wall), a light dimmed, flared or recoloured, a token's id (code brings this when such a line failed).
# Doors, lights and hidden things: the tools behind the lines (from the guide)
Always pass `sceneIdentifier` for the scene the players are on (scene ids are in
`foundry/doors-and-lights.md`), and say nothing about the mechanics in narration.
- **Doors:** look the door up in `foundry/doors-and-lights.md` (or
  `list-canvas-elements {sceneIdentifier, doorsOnly: true}`), then `> Do: door <label or wall
  id>, open | closed | locked`, the wall id you found (the tool, `set-door-state`, only when the line
  failed).
- **Lights:** `> Do: light <id>, off` puts a light out (snuffed candle, doused hearth), `, on`
  relights it (the tool: `update-canvas-elements {sceneIdentifier, elementType: "light", updates:
  [{id, changes: {hidden: true}}]}`). With the tool, `"config.dim"` / `"config.bright"` (in grid squares) dim or flare it,
  `"config.color"` changes its colour. A new fixed light (a fire started, a lamp on a wall):
  `create-canvas-elements` with a light at x,y.
- **Hiding and revealing tokens:** `> Do: hide <token>` keeps an NPC or monster hidden until it
  steps out (`> Do: show <token>`), or vanishes one that slips away (the tool: `update-token
  {sceneIdentifier, tokenId, updates: {hidden: true|false}}`). Token ids: `get-current-scene {includeHidden: true}` (active scene) or
  `list-documents {documentType: "Token", parentUuid: "Scene.<id>"}`.
