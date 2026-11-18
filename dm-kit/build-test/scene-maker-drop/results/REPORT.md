# Scene Maker install and Foundry test, 2026-11-18 (00:00 to 00:35 local)

Driven from the "Claude" GM login (headless Edge, CDP 9333) for the test scripts, and through the foundry-mcp bridge for
`get-scene-image` and the rehearsal. Dustin's Gamemaster window was never reloaded. No player was on, except the one
step-7 test login as "Dustin (Player)", which was logged out again. Nothing pushed to git.

## 1. Status
Only Claude and Gamemaster (both GM) logged in. Active scene XJCVQ6sAEjDgK5ew ("Tutorial 1: Brennerhof market"),
worldTime -321552000 (12 Brauzeit 2512, 08:00). `results/step1-status.json`.

## 2. Backups
World: `%LOCALAPPDATA%\FoundryVTT\Backups\pre-scene-maker-2026-11-18` (robocopy, 169 files, 36,475,599 bytes, same as
the live folder; the 17 LevelDB LOCK files skipped). `Malus DM\CLAUDE.md.pre-scenemaker.bak`, `campaign-log.md.pre-scenemaker.bak`.

## 3. Files
The four files in `new\` copied to `Data\worlds\malus\dm-helper\` and `Malus DM\foundry\` (checksums matched).
`scene-maker.js` was then changed by the fixes below in both places (`results/fixes.diff`).

## 4. Test scripts (time = whole script in Foundry)
| Script | Time | Result |
|---|---|---|
| install.js | 0.18 s | macro "Scene Maker" AwL6xywZaLN8CSMs (no folder: "DM Helper" has none), 70 catalogue maps, 49 props, no prop file missing |
| check-sources.js | 0.01 s | 117 sources checked; **all 62 failures are the Racooze pack** (module installed but switched off in Malus) |
| build1.js | 5.9 s | find ok; clearing parts failed (Racooze); "Test inn" ok; night art used at 22:00; winter test asks for map "frog-pond", which is not in the catalogue (test typo, probably "forest-pond", a Racooze map); calendar put back |
| all-maps.js | 3.0 s | 34 EiS maps copied, 27 Racooze NOT MADE |
| wayin-check.js (added) | 0.03 s | all-maps opens with go:false and places nobody; this runs the macro's own way-in code on each copy: 34/34 found room for 3 PCs clear of walls |
| build2.js | 6.2 s | all ok (journey 3.7 s, town 0.16 s); `since` = 1794978588679 |
| build1-standin.js (added) | 2.2 s | build1's clearing steps on EiS "open-road": open 0.1 s, reopen no copy, 3 Wolves hidden, stats same, reveal ok |
| build3.js | 0.4 s | **failed**: `break: true` is a reserved word (see fix 3); the clearing had been dressed before the error |
| build3-rerun.js (added) | 0.5 s | dress 59 ms, douse/light ok, room 0.14 s, yard ok |
| camp-check.js (added) | 0.07 s | checks fix 4 |

## 5. Pictures (`shots/`)
get-scene-image runs on the Gamemaster window (the bridge is connected there), so for scenes it was not viewing it gives
the background only. The PNGs are screenshots of the Claude login's own canvas, panned to fit, UI hidden.
- Test clearing (EiS open-road stand-in): PCs at the south edge midpoint (on rocks at the map edge, not on the road);
  camp, cart (west), barricade (north), 2 stalls (south) all above the floor, right size; tile x/y is the centre (fire
  x 2375 / bounds 2310 at width 130). **Bedrolls stacked on one spot** (fix 4). `test-clearing-after-build1.png` is the
  same scene with the props hidden on screen, since the failed build3 run had already dressed it.
- Test inn (coaching-inn): **PCs placed INSIDE the inn**, in the corridor, at a side door near the top edge. Not outside.
- Journey: The Reikland: marker centred on Altdorf, test pin and label there, no module pins. Label is white text with
  no backing (hard to read on pale parts).
- Bögenhafen (SM test): no module pins; marker on the west gate.
- Test built inn: roof on, nameplates on top, PCs outside the front door; inside furnished (fire, bar, tables, candles,
  cellar racks, stairs). Thin seams in the roof where the floor shows through.
- Test yard: three named buildings, well, cart; the hay (at [8, 6] yd, given by the test) landed on the Stables roof.
- Nothing grey, blank or offset by half its size.

## 6. Specific checks
- Wolf import: no dialog (WFRP4e asks "Add Basic Skills?" only for actors with no items). System data identical to the
  compendium; 18 items identical apart from Foundry's HTML clean-up of 3 descriptions.
- Soundscape with a scene id: works. But `mood: null` did not mean "no sound" (fix 1), so a tavern ambience played on
  every client (Gamemaster window sound is unlocked) for a few seconds; and activating a scene with a bound mood restarts
  it (journey "road" for a few seconds in step 7). Both stopped at once.
- v14 console: no errors. Note `global` accepted; tile `video` accepted. `level` on tiles, drawings, notes, lights and walls
  is **silently dropped**: in v14 only tokens have `level`; the others have a `levels` set (empty = all levels), so it is
  harmless on one-level scenes. Warnings only: `CONST.WALL_SENSE_TYPES` deprecated (use `EDGE_SENSE_TYPES`), fa-nexus
  "inactiveScene" noise.
- A page-editor window for the pin's journal page opened on the Claude login (not caused by Scene Maker: Foundry's
  default is no sheet; some module opens it).
- **Lighting gap:** the copied maps keep the source's global illumination (off on the EiS maps), and `open` sets only
  darkness. At 08:00 on an open road the player sees 20 yd of darkvision plus lights; the rest is black. Suggest: for
  outdoor maps set `environment.globalLight.enabled = true` (with a darkness max so it goes at night). Not changed.
- **Ways in:** no catalogue entry has `ways_in` or `spots`, so the macro guesses (edge midpoint or nearest door). It put
  PCs inside the coaching inn and in trees off the road. Needs the by-eye points the brief describes. Not changed.

Fixes made (all in `results/fixes.diff`, `Malus DM\foundry\scene-maker.js`, copied to `dm-helper\`):
1. `mood: null` / `false` now means no sound (open and journey/town show).
2. `find` matches words at word starts in title and says ("room" no longer matches "taproom"), so "dwarf hold throne room"
   now says nothing fits; roadside inn / forest clearing / taproom still rank as before.
3. `build` accepts `in_break: true`; `break` can never be passed through execute-macro (reserved word: Ninjo and Macro#execute
   turn args into variables). The refusal message now names `in_break`.
4. `dress`: a piece's own turn no longer moves it (bedroll ring collapsed onto one spot; crate clusters were scattered).

## 7. Player login
"Dustin (Player)" in a throwaway headless Edge. Test clearing: Wolf 2 and 3 (hidden) not drawn; no notes or drawings.
Journey: only the test pin (note, global) and its label drawn; the pin opens its one line in "Places you've been".
Logged out; Edge closed; user inactive again. `results/player-view.json`, `shots/player-view-*.png`.

## 8. Cleanup
cleanup.js: 42 scenes, 1 actor (Wolf). cleanup2.js: 2 journey scenes, 1 page, the journal. Time back (-321552000), active
scene back. Nothing named "(SM test)"/"(SM sweep)" left. Empty folders kept: Scene "Places", Scene "Journeys and towns",
Actor "Places: cast".

## 9. DM kit
patch_kit.py: all six edits "done", no NOT FOUND. `results/kit.diff`. CRLF kept. CLAUDE.md 93,939 -> 99,410 bytes.

## 10. Rehearsal
See `rehearsal.md`. Beat before each tool call: yes. Maps by find: yes. Foes hidden, revealed when seen: yes. No PC moved:
yes. Longest tool wait about 7 s. Slips: a map feature described before the map was chosen; "Bandit" not a bestiary name
(generic foes are Core "Human" + `label`, which the kit doesn't mention). Cleanup run again; time back. Left: actor "Human"
in "Places: cast" (cleanup.js removes only "Wolf").

## Racooze maps (done later, after Dustin's own yes at 05:13 UTC)
Switched on from the Claude login only and tested: see `racooze/REPORT-racooze.md`. All sources resolve, all 61 battle
maps copy, the real clearing and the winter variant work. New problem: Racooze tiles are drawn half their size up-left
in v14 (forest-clearing canopy and shadow, forest-tavern and shop floors). The rehearsal's "Human" actor and the three
empty Scene Maker folders were removed afterwards, as the coordinator asked.
