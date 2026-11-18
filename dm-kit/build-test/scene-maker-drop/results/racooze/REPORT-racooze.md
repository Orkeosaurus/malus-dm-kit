# Racooze maps: switched on and tested (2026-11-18, 05:13 to 05:35 UTC)

Dustin, in his own message at 05:13 UTC: "yes, switch on the Racooze maps".

## Switching on
Only Claude and Gamemaster (both GM) were logged in. From the Claude login: `racoozes-free-battlemaps` added to
`core.moduleConfiguration` (before: not listed), then only the Claude page reloaded (CDP Page.reload, ready in 4 s).
Dustin's Gamemaster window was not reloaded; it picks the module up on its next reload. The pack shows 63 scenes.
Undo: untick "Racooze's Free Battlemaps" in Manage Modules.

## Tests (time = whole script in Foundry)
| Script | Time | Result |
|---|---|---|
| check-sources.js | 7 ms | 117 sources, **0 bad** |
| build1-racooze.js (build1 with forest-pond for the winter test) | 2.7 s | clearing made and opened in 0.16 s: gridless, 2 yd / 100 px, darkness 0 at 08:00, both PCs at the south edge on open grass [20, 37] yd of 40 x 40; reopen made no copy; 3 Wolves hidden, stats same, Wolf 1 revealed; winter art used for forest-pond (Compendium...eDmpoWYu1fnKlscx); night art for forest-road; calendar put back |
| all-maps.js | 2.5 s | all 61 battle maps made (27 Racooze: 32 to 307 walls each, 0 to 54 doors) |
| wayin-check.js | 26 ms | 61 / 61 have room for 3 PCs clear of walls at the way in |
| build3-racooze.js (in_break) | 0.35 s | dress on the real clearing 57 ms (18 pieces, 1 light, 8 movement walls; bedroll ring now apart), douse / light ok, room 0.1 s, yard ok |
| cleanup.js | 0.36 s | 67 scenes, 1 actor (Wolf) |

Console: one new error, `Error setting keepId` from warhammer-lib: it wraps `Actors#fromCompendium` and expects an options
object the Scene Maker does not pass; the import goes ahead normally. Left alone on purpose: passing options would make
warhammer-lib force keepId (the world copy taking the compendium's id). Otherwise only the known fa-nexus and
WALL_SENSE_TYPES warnings. No dialogs.

## New problem: Racooze tiles sit half their size up and to the left
The Racooze pack stores tile x/y as the top-left corner (as before v14) while its scenes are stamped 14.370; v14 reads a
tile's x/y as its centre, so every Racooze tile is drawn half its own size up and left. Seen on the test clearing: the tree
canopy and shadow overlays (2000 x 2000, elevation 20, above tokens) cover only the top-left quarter and spill off the map,
half-covering the cart and anything placed there; the maker's sign sits half outside the map.
Catalogue maps affected beyond the sign: **forest-clearing** (canopy + shadow on every variant, incl. all 12 camp
versions), **forest-tavern** (floor tiles), **shop** (floor tiles). The other 24 Racooze maps carry only the sign.
Suggested fix (not made, it is a design call): when `open` copies a Racooze scene, move each tile by half its size
(x += width / 2, y += height / 2), or mark these entries in the catalogue; and hide the sign tile, which the brief allows.

Pictures: `shots/racooze/test-clearing-after-build1.png`, `test-clearing-after-build3.png`, `test-winter-forest-pond.png`.

## Cleanup
cleanup.js run; then, as the coordinator asked and after checking they were made by these tests: actor "Human"
(OcDk7F1KADZaQ3Cz, made 05:24 UTC by the rehearsal, no tokens) and the empty folders "Places", "Journeys and towns"
(Scene) and "Places: cast" (Actor), made 05:06 to 05:10 UTC by the test runs. Nothing from the Scene Maker is left
in the world. worldTime -321552000 (12 Brauzeit 08:00), active scene XJCVQ6sAEjDgK5ew, nothing playing.
