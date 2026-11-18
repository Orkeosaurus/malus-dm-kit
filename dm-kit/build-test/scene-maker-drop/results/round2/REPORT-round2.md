# Scene Maker fixes, round 2 (2026-11-18, 05:35 to 06:10 UTC)

Brief: the coordinator's round-2 list (items 1 to 10), within the design Dustin approved. No players on throughout;
only the Claude login was driven; Dustin's window was never reloaded. Backups first: world
`Backups\pre-scene-maker-fixes2-2026-11-18` (173 files, same bytes as live), `CLAUDE.md.pre-scenemaker2.bak`,
`foundry\*.pre-fixes2.bak`, `tests\*.pre-fixes2.bak`, `dm-kit-section.md.pre-fixes2.bak`.
All changes: `results\fixes2.diff`. Pictures: `shots\round2\*.jpg` (all under 1 MB; git-ignored).

## 1. Racooze overlays
When `open` copies a scene from a package listed in `TOP_LEFT_TILE_PACKAGES` (racoozes-free-battlemaps), each tile moves
by half its width and height, and the maker's sign tile is hidden (the map art is never changed). Checked: forest-clearing,
the 3-player camp version, forest-tavern and shop (tiles land on the art; canopy rings the clearing; sign hidden; the
"RACOOZE" mark that is still visible is printed in the map image itself). all-maps copies use the same code.
Note: on forest-clearing the canopy (elevation 20) now correctly covers the edges, so props dressed "at north/west edge"
sit under the trees; use the new spots or the centre there.

## 2. Daylight
Outdoor copies get global light with darkness max 0.25, so it is on in full day only; dawn (0.45), dusk (0.5), night
(0.85) and night-art maps (0.3) stay dark beyond vision and lights. Reopening an outdoor place made earlier sets it too.
Checked from the "Dustin (Player)" login on the clearing: 08:00 all five test points visible; 22:00 the north corners
dark, only what the PCs' vision reaches. Logged out after. `results\player-daylight.json`,
`shots\round2\player-daylight-0800.jpg`, `player-night-2200.jpg`.

## 3. Ways in
Looked at all 61 maps with the way in and the 3 PC places the macro would use (`shots\round2\ways-in-before-*.jpg`).
39 landed wrong (in trees, rocks, water, inside a building, on a map label, or in the void). Gave those 39 `ways_in`
(and `spots`) in map-catalogue.json by eye, inn ways in outside their doors, road maps' on the road. Re-ran all-maps:
61 / 61 made, all with room for 3 PCs clear of walls, and the pictures (`ways-in-after-*.jpg`) show every party at its
new way in. The other 22 maps were already right with the macro's own guess (door nearest the outside, or an edge).
The catalogue change only adds keys (formatting kept).

## 4. Pin labels
Map-kit style: dark banner (#140d08, 0.78), gold edge, light Signika text. Moving a pin restyles an old label too.
`shots\round2\journey-pin-label.jpg`, `town-pin-label.jpg`.

## 5. Roofs
Each roof row is stretched by its texture's own transparent margin (tile 69, slate/moss 45, thatch 2 of 800 px), so rows
meet with no seam and nothing spills past the walls (a flat 10% overlap made thatch spill; corrected).
`built-inn-roof.jpg`, `built-inn-inside.jpg`, `built-yard-roofs.jpg`.

## 6. DM kit
Two bullets added to "Places on the fly" in CLAUDE.md (CRLF kept; 99,410 -> 99,634 bytes) and the same in the drop's
`dm-kit-section.md`.

## 7. Tests
`tests\build1.js` uses forest-pond. `tests\build3.js` uses `in_break: true` (break can never be passed). Added
`tests\wayin-check.js`.

## Final run, all six scripts as written (time in Foundry)
install 0.18 s; check-sources 0.02 s (0 bad); build1 2.7 s (open 0.16 s, PCs at "south side of the clearing", inn
party at "front of the inn (south side)", winter art from forest-pond, stats same, find3 "nothing fits", calendar back);
all-maps 5.2 s (61 made); build2 6.5 s (journey show 3.8 s, town 0.1 s); build3 0.6 s (dress 74 ms, room 0.16 s).
No dialogs. Only console error: warhammer-lib "Error setting keepId" on the Wolf import (harmless, known).

## 8. Cleanup
cleanup.js (68 scenes, Wolf) and cleanup2.js (2 journeys, 1 page, the journal), then the three empty Scene Maker
folders this run made. Nothing from the tests left; worldTime -321552000; Tutorial 1 active; nothing playing.

## 9. Drop folder
`new\` holds the final scene-maker.js, map-catalogue.json, prop-library.json (unchanged) and the macro; the original
drop files are kept beside them as `*.orig.bak` (PC only). `results\fixes.diff` (round 1) and `results\fixes2.diff`
(round 2, against the round-1 state).
