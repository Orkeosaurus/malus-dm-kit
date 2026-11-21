# The GM screen beside the map (issue #41)

Thread "Show the GM screen beside the map", 2026-11-21. A short build from Dustin's answer to #41.

## Goal

Dustin, 2026-11-21: "gm screen should be off to the side of the map". The GM screen stays in sight whatever map
is up, beside the map, as it stands at a real table.

## Decisions (readings taken, stated to Dustin, not asked)

1. **Where.** The top of Foundry's own right-hand column (`#ui-right-column-1`, where the chat notifications
   live), right beside the sidebar, at the sidebar's width (300 px; about 107 px high). It is part of
   Foundry's layout, so it follows the sidebar when it folds and scales with Foundry's interface scale. Nothing
   of Foundry's moves. An older Foundry without that column gets it floating at the top right.
2. **Who sees which side.** Every window but the hidden Claude login. A player's window shows the painted side
   (`modules/wfrp4e-core/art/other/gm-screen.webp`); a Gamemaster window shows the rules side
   (`modules/wfrp4e-core/art/gm/gm-screen.webp`), as at a real table. Players never get the rules side.
3. **What it does.** A click shows it large in Foundry's own image popout, with the "show to players" control
   taken off (a Gamemaster's would share the rules side). A small button folds it to one icon; each browser
   remembers that (`malus.gmScreen` in localStorage). It hides while the map is the GM screen itself (a scene
   flagged `world.gmScreen`, or one whose background is either picture). World setting "GM screen beside the
   map" (Configure Settings > Malus Narrator, on by default) turns it off for the whole table.
4. **The scene stays.** "GM Screen (player side)" is kept: the DM still puts it up when no map is on the table
   (session start, breaks, the end of the night). The DM's guide needs no change: the DM does nothing with
   the strip.
5. **A small copy.** The column shows a 900 px copy made in the browser (the rules side is 10205 px across; at
   300 px it would keep about 135 MB of decoded picture in the Gamemaster window all night). If that fails, the
   picture itself is shown.

## Out of scope

Dragging it elsewhere or resizing it (fold or click instead); a separate picture per campaign (it uses the
WFRP4e Core module's pictures and shows nothing when that module is off); the "always-on strip instead of the
scene" option.

## What it touches

- New: `dm-kit/voice/foundry-module/malus-narrator/gm-screen.js`, loaded from `narrator.js`'s ready hook (one line).
- New tests: `tools/test/gm-screen.test.mjs` (mocks), `dm-kit/build-test/gm-screen/test-beside-map.mjs` (Foundry).
- No world change, no deploy-map entry (the narrator module is a link), no shared file.

## How to check it worked

1. Cloud: `node --test tools/test/*.test.mjs` (16 tests in `gm-screen.test.mjs`), `node --check` on the three files.
2. PC step: `node dm-kit/build-test/gm-screen/test-beside-map.mjs` with no player in the game. It reloads the
   hidden Claude login (setting on, no screen there, both pictures load, the rules side's small copy and its
   large view without the share control), then logs "Dustin (Player)" in from a throwaway headless Edge at
   1920 x 1080: painted side only, first in the right-hand column, beside the sidebar and not over it, small copy
   loaded, the large view, fold, reload, unfold. It saves a screenshot of that player window in the temp folder
   (`malus-gm-screen-player.png`): look at it and say in words where the screen stands.
3. Dustin's own Gamemaster window shows the rules side after its next F5.
