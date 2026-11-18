# FA free art fetch for caves, dungeons and the north (2026-11-18)

Asked for by Dustin on 2026-11-18 at 06:30 UTC ("Yes, fetch the free art"). The coordinator sent the list and the rules.

## What was done

- **Route:** I used the same public route as `fa-fetch-tutorial.py`. The file list is FA's own public inventory, the manifest FA Nexus syncs from (`n8n.forgotten-adventures.net/webhook/foundry-nexus-assets-update-v2`, inventory dated 2026-11-13T19:44Z). The files come from FA's public `free_assets` bucket. Only items the inventory marks `tier: "free"` were taken. There was no sign-in, no licence click and no payment. Each file was checked against FA's sha256.
- **Script:** `Malus DM\foundry\fa-fetch-dungeon.py`, a copy of the tutorial fetch extended to this list. You can re-run it: it skips files already on disk, deletes nothing and stops at 450 MB. `--dry-run` totals the list without downloading anything.
- **Where the files went:** `Data\assets\fa-free\`, in FA's own folder layout (for example `assets/fa-free/Mountain/!Wilderness/Textures/Rock/Cave_Floor_01_A.jpg`). All 4,682 pieces are .webp. Of the 566 textures, 520 are .jpg (FA's "webp" source for a texture is a .jpg) and 46 transparent overlays are .webp. Use the extension given in `fa-fetch.json`.
- **Totals:** 5,248 files picked, 375.6 MB. 5,242 were downloaded and 6 were already there from the tutorial fetch. None failed and none are missing. The fa-free folder now holds 5,313 files, 378.4 MB.
- **What I left alone:** nothing changed in Foundry, Dustin's window was not reloaded and nothing was deleted. The art is not in the repo: the repo links only `Malus DM` and `Malus Rules`, and `deploy-map.json` has no fa-free entry. Only this report, `fa-fetch.json`, the two scripts and the drop's `new\scene-maker.js` are inside the kit. The contact sheets sit in the git-ignored `shots\` folder.
- **Drop's `new\` folder:** the live `foundry\scene-maker.js` (73,466 bytes, 01:23) was newer than the drop's copy, so I copied it in. The old copy is kept as `new\scene-maker.js.pre-live-2026-11-18.bak`. `map-catalogue.json` and `prop-library.json` were already identical, so they were not copied.

## How the files were chosen

- FA ships each piece in many colours. I kept the stone colours Earthy and Slate, and the wood colours Dark and Ashen. I dropped Redrock, Sandstone, Volcanic, Orange, white marble, and Light, Red and Walnut wood.
- Each piece family (one name without its variant letter, number and size) was capped at 2 to 10 variants, picked evenly across the range. Textures were not capped.
- Textures over 8 MB were skipped. These are the 16x16-square sheets (Grass_C, Gravel_A, Water_Calm_A_02 and _04), at 12 to 17 MB each.
- FA art is 200 px per square. A 5x5 texture is 1000 px. Malus maps are 100 px per 2 yards, so a square drawn at scale 0.5 is 2 yards.

## What was fetched (best first, as asked)

| Kind | What | Files | MB | Sheets (`shots\dungeon-survey\`) |
|---|---|---:|---:|---|
| texture | cave and rock floor (Mountain/Underdark/Woodlands rock, Cave_Floor 01/02/05/06) | 61 | 36.5 | fetched-tex-cave-and-rock-floor-1..2 |
| texture | gravel | 19 | 10.0 | fetched-tex-gravel-1 |
| texture | dirt and earth (Dirt, Cracked, Rocky, Grassy, Gravel) | 73 | 26.3 | fetched-tex-dirt-and-earth-1..2 |
| texture | mud and marsh | 37 | 13.1 | fetched-tex-mud-and-marsh-1 |
| texture | sand (Volcanic Sand_06 only) | 10 | 4.4 | fetched-tex-sand-1 |
| texture | grass and grass overlays | 75 | 72.8 | fetched-tex-grass-1..2 |
| texture | forest floor (leaves, needles, twigs, weeds, clover) | 41 | 23.4 | fetched-tex-forest-floor-1 |
| texture | still water (still, calm, opaque, overlays) | 40 | 41.0 | fetched-tex-water-still-1 |
| texture | dressed stone floor (flagstone, cobble, stone tiles, cracked tiles, dwarf stone) | 138 | 58.2 | fetched-tex-dressed-stone-floor-1..3 |
| texture | brick floors | 33 | 13.7 | fetched-tex-brick-1 |
| texture | bones in dirt, spider webs, mycelial roots | 34 | 14.4 | fetched-tex-bones-webs-and-roots-1 |
| texture | wood shingle roof (Ashen, Dark) | 4 | 0.7 | fetched-tex-roof-wood-shingle-1 |
| texture | falling snow overlay (the only free snow) | 1 | 1.2 | fetched-tex-snow-overlay-1 |
| piece | cave wall and rock edge strips (cliff, cliff top, under cliff, burrow cave, stalagmite cave, bank, ridge; 4x1 and 4x2 sq) | 427 | 19.5 | fetched-pcs-cave-wall-and-rock-edge-1..4 |
| piece | stone and brick dungeon walls (Wall_Stone A-G, Wall_Brick A-C, broken ends) | 372 | 1.6 | fetched-pcs-stone-dungeon-wall-1..3 |
| piece | rocks and boulders | 130 | 0.8 | fetched-pcs-rocks-and-boulders-1 |
| piece | stalagmites | 192 | 1.0 | fetched-pcs-stalagmites-1..2 |
| piece | ore | 102 | 0.2 | fetched-pcs-ore-1 |
| piece | pillars and columns (stone, broken, wood, dwarf) | 132 | 1.1 | fetched-pcs-pillars-and-columns-1 |
| piece | coffins, sarcophagi and graves (incl. dwarf) | 226 | 3.6 | fetched-pcs-coffins-sarcophagi-and-graves-1..2 |
| piece | altars | 48 | 0.4 | fetched-pcs-altars-1 |
| piece | statues (incl. dwarf) | 118 | 1.8 | fetched-pcs-statues-1 |
| piece | mushrooms and fungus | 105 | 0.7 | fetched-pcs-mushrooms-and-fungus-1 |
| piece | crystals (green, purple, white, stone) | 99 | 0.6 | fetched-pcs-crystals-1 |
| piece | bones and skulls (humanoid bones and skeletons, bone piles, ribs, beast skeletons) | 477 | 3.0 | fetched-pcs-bones-and-skulls-1..4 |
| piece | webs and cocoons | 220 | 1.3 | fetched-pcs-webs-1..2 |
| piece | mine rails, tracks, carts, winches, tools | 415 | 5.4 | fetched-pcs-mine-rails-and-carts-1..3 |
| piece | timber supports and beams | 219 | 0.8 | fetched-pcs-timber-supports-1..2 |
| piece | ladders (wood, rope, broken) | 106 | 0.8 | fetched-pcs-ladders-1 |
| piece | stone stairs | 40 | 0.2 | fetched-pcs-stairs-1 |
| piece | bridges (rope, plank, log, draw) | 43 | 4.4 | fetched-pcs-bridges-1 |
| piece | torches, sconces and braziers | 151 | 1.2 | fetched-pcs-torches-sconces-and-braziers-1..2 |
| piece | chains and restraints | 234 | 1.1 | fetched-pcs-chains-1..2 |
| piece | cages | 157 | 2.4 | fetched-pcs-cages-1..2 |
| piece | rubble pieces and piles | 100 | 0.8 | fetched-pcs-rubble-1 |
| piece | flowing water (cascades, foam, ripples, waterfalls) | 29 | 0.4 | fetched-pcs-flowing-water-1 |
| piece | timber walls (plank Wall_Wood A-G, shack walls) | 291 | 1.0 | fetched-pcs-timber-walls-1..3 |
| piece | palisade (walls, gates, walkways, pillars) | 168 | 2.2 | fetched-pcs-palisade-1..2 |
| piece | trees, logs and bushes (fir trees, bare trees, logs, stumps, bushes) | 81 | 3.5 | fetched-pcs-trees-logs-and-bushes-1 |

The sheets are JPEG, all under 600 KB, 64 in total. Each cell shows the picture, the file name, the size in squares and the pixel size. Pieces sit on a checker so you can see transparent edges. Textures show one square corner at true grain.

## Missing from FA's free set

- **Snow and ice for the north:** snow-covered ground, ice, frozen earth, snowy roofs and snow-covered trees and bushes are all missing. All of FA's snow art is in its premium Arctic biome: 654 premium files with snow, ice or frost in the name, plus Arctic textures, flora and settlement pieces. The only free snow is `!Effects/Texture_Overlays/Falling_Snow_Overlay_A`, which I fetched.
- **Kislev and Slavic style:** Dustin wrote on 2026-11-18 at 06:17 UTC that "a town in kislev would have snow covering the ground and be more slavic style". FA has no round-log cabin walls, no onion domes and no carved wood, free or premium. FA's domes are premium desert domes. The nearest free pieces are plank timber walls, shack walls, palisades, wood shingle roofs, fir trees and bare trees, all without snow.
- **Flowing water:** FA has no tiling river or flowing-water texture, free or premium. The free set has still, calm and opaque water textures, plus cascades, foam, ripples and waterfalls as pieces.
- **Sand:** the only free sand is Volcanic Sand_06. FA's Desert biome is premium.
- **Cave walls:** there is no solid cave-rock mass. Free cave walls are edge strips 4 squares long (FA's "path" class). FA Nexus's Paths tool is Pro-only, but the strips are plain images. The Scene Maker could lay them as rotated tiles along a wall line, over a rock texture.
- **Doors:** none fetched. Foundry core already ships 30 FA doors (see survey.md).

For the design thread (not decided here): the art rule says Foundry's own tools come before generated art. For Kislev snow that means FXMaster snow or blizzard (installed), the fetched falling-snow overlay, core `ui/tiles` ice, or a pale tint or drawing over the ground textures. Generated art would only fill what those can't.

## Files

- `fa-fetch.json` lists every file. Fields: `file` (relative to Data, forward slashes), `category`, `label`, `squares` (from the file name; null when the name has none, as with textures and edge strips), `fa_grid` (FA's own size in squares), `px` (width and height in pixels), `tiles` (true for a seamless tiling texture, false for a piece placed on its own), `bytes`, `fa_class` (asset, texture or path), `sheet` and `cell` (where the file is on the contact sheets). There is also a per-category `summary` and the list of sheets.
- `scripts\fa_fetch_report.py` builds the JSON and the sheets from the script's `--list` output.
