# Malus map conventions (how every Foundry map in this world is built and labelled)

Dustin's rules, 2026-11-15/16. Follow these for any new scene, not just the tutorial.

## Art
- Build maps inside Foundry from real assets placed as Tiles: Forgotten Adventures free assets
  (FA Nexus; local copies in `Data/assets/fa-free`), or art from the installed WFRP modules.
  Never code-draw a map image, and plain shapes/core icons are not enough.
- Battle maps (anything tokens stand and fight on) have a square grid, 2 yards a square (Dustin,
  2026-11-28, spec #83; replaces the 11-12 gridless rule). A map built here: 100 px a square (one FA
  grid square), thin faint dark lines (black, alpha 0.2, thickness 1). A ready map keeps its maker's
  own square size and lines. Journey maps (miles), town maps and the GM screen stay gridless. Tokens
  stand on squares (the Scene Maker snaps them); props and furniture do not. Walls, doors and
  windows as real Foundry walls; token vision on.
- Buildings the players can enter get a furnished interior under a roof that fades when a token
  is inside (roof tiles at elevation 10, occlusion FADE).
- Foundry v14: a Tile's x/y is its centre. Background drawings go at elevation -1.

## Labels and pins (use `map-kit.js`, never loose coordinates)
- Describe every building, room or feature once as data:
  `{ name, rect: [x0, y0, x1, y1], door: [side, pos] }` (side n/s/e/w).
- Nameplates come from `malusMapKit.nameplate(rect, door, name)`: inside the footprint,
  centred on the door side, set back far enough to clear the door control, above fading
  roofs, one style (dark banner, gold rim, cream text, size scaled to the building). A label
  never sits in the street.
- Lesson/journal pins come from `malusMapKit.pin(rect, door, {...})`: on the doorstep just
  outside, under the sign. Keep pin text short ("2. Shop"); the journal page has the detail.
- Outdoor features (well, notice board, lanes, pens) get a footprint rect too, with the "door"
  side pointing at where people approach from.
- Every building or room gets exactly one nameplate; don't also write its name in the roof or
  outline.
- After building, screenshot the scene and check no label overlaps a street, token or another
  label.
