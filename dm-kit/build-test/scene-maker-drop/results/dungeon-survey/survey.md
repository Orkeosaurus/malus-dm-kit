# Caves and dungeons: art survey and probes (2026-11-18)

Read-only survey of `%LOCALAPPDATA%\FoundryVTT\Data` (assets, modules) plus Foundry's own bundled art, and two probes in Foundry v14.370 on the Claude login. Paths are relative to Data with forward slashes; `core:` paths are Foundry's own files (served at the same URL path). Squares come from the file name: FA art is 200 px a square, Malus maps are 100 px a square (2 yards), so FA pieces go in at half size. Full lists: `survey.json` (textures, every piece, modules, maps, probe results). Contact sheets: `shots/dungeon-survey/`.

## Short answer

**What exists for caves and dungeons (local, usable now)**

- Floors: 7 tiling FA textures (cobblestone, cobblestone with dirt, flat stone, flat stone with dirt, two plank floors, hay), Foundry's own tiling `fire.jpg` (usable as lava), `vines.jpg`, `ice.png`, and the tiling granite / marble journal backgrounds from Monk's Enhanced Journal. Grey noise and wave maps from Token Magic for blending or masks.
- Doors: Foundry core ships 30 FA door pieces (`core:canvas/doors/`): wood, metal, **stone** (earthy, redrock, volcanic) and two **portcullises** (rusty metal, walnut wood), 1x1 and 2x1.
- Bones and death: 17 bone/skull piles, 11 corpses and 16 scorch marks (Monk's Bloodsplats, top-down).
- Light and fire: JB2A animated braziers (wall braziers 1x1, 2x1, 2x2, orange loop), campfires, bonfire, flame loops, fire jets, lava spouts and lava lines, fog, smoke, steam, darkness clouds; FA candles (2), a fallen lantern, a fireplace; Sequencer's 64-frame fire flipbook.
- Webs: JB2A animated webs (2 single webs 400 px, a 5x5 web field). Traps: JB2A spike traps, caltrops, falling rocks, a rolling boulder. Treasure glints (JB2A).
- Structure: FA stone stairs (1x3), a broken floor cell with bars (2x2), a round floor grate (3x3), a stone well (2x2), 3 brick rubble pieces, a filled cart; Sequencer chain and rope sprites; FXMaster bat, rat and spider particles (scene effects, not tiles).
- Cellar dressing: the rest of the 66 FA settlement pieces (barrels, crates, sacks, shelves, wine racks, tables, benches, bedroll).
- Ready-made underground maps already in the Scene Maker catalogue: crypt, sewers, underground cult temple (Enemy in Shadows fan maps) and five Racooze caves/lairs (hill cave, beast lair, rocky hollow, cave mouth, two-chamber cave).

**What is missing locally**

- No cave floor, rock, dirt, mud, sand, grass, gravel or water texture; no rock texture for the space outside a cave (only plain black, granite or noise).
- No cave walls or rock outlines, no stone dungeon wall pieces (the only wall pieces are plaster-and-timber house walls), no stalagmites, boulders (apart from JB2A trap boulders), pillars or columns.
- No coffins, sarcophagi, tombs, altars, statues, mushrooms, crystals, mine rails, mine carts, timber supports, pipes, bridges or ladders; no wall torches or sconces; no pool or water pieces.
- No module that draws or generates dungeons or caves. FA Nexus (installed, enabled, v14) has a Building tool, Paths and texture painting, but only on FA's paid Pro tier, which is not unlocked here; its free tier can browse and place FA's free cloud library (it says 141,000 assets), each placed file downloading into `Data/fa-nexus/assets` (empty now). The 71 `fa-free` files came from `Malus DM/foundry/fa-fetch-tutorial.py`, which fetched named free files from FA's public bucket; the same route could fetch FA's free cave and dungeon art if Dustin wants it (not done: no downloads in this probe).

**Probes**

- Probe 1 worked on v14.370: a 4000x3000 cave drawn in code (6 wobbly chambers, 6 passages, an inner rock island), FA floor texture, soft dark edge, exported as webp (415,052 bytes) and uploaded in **1229 ms** on the Claude login (webp encode 1012 ms of that). The bridge's `execute-macro` runs in the **Gamemaster** window (Dustin's Foundry app), not the Claude login, and the same export works there (1140 ms).
- Walls from the same outline: marching squares plus Douglas-Peucker gave **222 wall segments** (2 loops) at 3 px tolerance; they sit on the drawn edge. With darkness 1 and a torch on a test token, the player login saw only the torch-lit chamber, cut off by the walls.
- Probe 2: 300 walls in one `createEmbeddedDocuments` call **260 ms**; 60 tiles **168 ms** (258 ms until all textures showed). A polygon Drawing with a texture fill shows for players and sits **under** tokens; its texture cannot be scaled (drawn at the file's own pixel size).

## 1. `assets/fa-free` folder tree

Files directly in the folder / files below it. The whole tree is shown (it is small).

```
fa-free/  [0 / 71]
  !Core_Settlements/  [0 / 66]
    Clutter/  [0 / 2]
      Glassware/  [0 / 2]
        Wine_Racks/  [2 / 2]
    Combat/  [0 / 1]
      Weapons/  [0 / 1]
        Weapon_Racks/  [1 / 1]
    Decor/  [0 / 13]
      Rugs_and_Carpets/  [0 / 2]
        Mats/  [0 / 1]
          Door_Mats/  [1 / 1]
        Rugs/  [0 / 1]
          Circle/  [0 / 1]
            Circle_Medium/  [1 / 1]
      Signs_and_Boards/  [0 / 2]
        Fancy_Signs/  [1 / 1]
        Modular_Notice_Boards/  [1 / 1]
      Storage/  [0 / 9]
        Barrels/  [3 / 3]
        Boxes_and_Crates/  [0 / 3]
          Crates/  [3 / 3]
        Buckets/  [1 / 1]
        Sacks/  [2 / 2]
    Furniture/  [0 / 13]
      Bedding/  [0 / 1]
        Bedrolls_and_Sleeping_Bags/  [0 / 1]
          Bedrolls/  [1 / 1]
      Cupboards_and_Wardrobes/  [1 / 1]
      Seating/  [0 / 2]
        Benches/  [2 / 2]
      Shelves/  [0 / 4]
        Filled/  [4 / 4]
      Tables/  [0 / 5]
        Bars_and_Counters/  [2 / 2]
        Misc_Tables/  [1 / 1]
        Rectangle_Tables/  [0 / 1]
          Damaged/  [1 / 1]
        Round_Tables/  [0 / 1]
          Damaged/  [1 / 1]
    Lightsources/  [0 / 3]
      Candles/  [0 / 2]
        Arranged_Candles/  [2 / 2]
      Lanterns/  [0 / 1]
        Fallen/  [1 / 1]
    Natural_Decor/  [0 / 4]
      Hay/  [4 / 4]
    Structures/  [0 / 16]
      Building/  [0 / 10]
        Cells/  [0 / 1]
          Broken/  [1 / 1]
        Fireplaces/  [0 / 1]
          Arranged_Fireplaces/  [1 / 1]
        Grates/  [1 / 1]
        Railings_and_Fences/  [0 / 2]
          Fence_Wood_A/  [2 / 2]
        Roofs/  [0 / 1]
          Chimneys/  [1 / 1]
        Stairs_and_Ladders/  [0 / 1]
          Stairs_Stone/  [1 / 1]
        Walls_and_Curbs/  [0 / 3]
          Wall_PlasterWood_A/  [3 / 3]
      Rubble/  [0 / 3]
        Rubble_Pieces/  [0 / 3]
          Brick/  [3 / 3]
      Shelters/  [0 / 2]
        Awnings/  [0 / 2]
          Awning_Cloths/  [0 / 2]
            Pattern_A/  [2 / 2]
      Water_Structures/  [0 / 1]
        Wells/  [1 / 1]
    Textures/  [0 / 11]
      Hay/  [1 / 1]
      Roof/  [4 / 4]
      Stone_Floors/  [4 / 4]
      Wooden_Floors/  [2 / 2]
    Vehicles/  [0 / 1]
      Carts_and_Wagons/  [0 / 1]
        Filled/  [1 / 1]
    Workplace_Equipment/  [0 / 2]
      Farming/  [0 / 2]
        Husbandry/  [0 / 2]
          Troughs/  [2 / 2]
  tokens/  [5 / 5]
```

## 2. Textures

Every texture-like image under Data/assets, Data/modules and Foundry core. `tiles` is a seam test (the wrap-around edge difference against the image's own pixel-to-pixel difference; under 1.35 = seamless) and was checked by eye on `textures-*.jpg`, where each one is shown tiled 2x2.

| texture | px | tiles | use | path |
|---|---|---|---|---|
| Hay_A_01 | 1200x1200 | yes | hay / straw | `assets/fa-free/!Core_Settlements/Textures/Hay/Hay_A_01.jpg` |
| Wooden_Flooring_A_Dark | 1000x1000 | yes | plank floor | `assets/fa-free/!Core_Settlements/Textures/Wooden_Floors/Wooden_Flooring_A_Dark.jpg` |
| Wooden_Flooring_C_Ashen | 1000x1000 | yes | plank floor | `assets/fa-free/!Core_Settlements/Textures/Wooden_Floors/Wooden_Flooring_C_Ashen.jpg` |
| Roof_Texture_Hay_01_A1 | 800x800 | no | roof (has transparent margin) | `assets/fa-free/!Core_Settlements/Textures/Roof/Roof_Texture_Hay_01_A1.webp` |
| Roof_Texture_Slate_Black_A1 | 800x800 | no | roof (has transparent margin) | `assets/fa-free/!Core_Settlements/Textures/Roof/Roof_Texture_Slate_Black_A1.webp` |
| Roof_Texture_Slate_Mossy_A1 | 800x800 | no | roof (has transparent margin) | `assets/fa-free/!Core_Settlements/Textures/Roof/Roof_Texture_Slate_Mossy_A1.webp` |
| Roof_Texture_Tile_Brown_A1 | 800x800 | no | roof (has transparent margin) | `assets/fa-free/!Core_Settlements/Textures/Roof/Roof_Texture_Tile_Brown_A1.webp` |
| Cobblestone_A_01 | 600x600 | yes | stone floor / rock | `assets/fa-free/!Core_Settlements/Textures/Stone_Floors/Cobblestone_A_01.jpg` |
| Cobblestone_A_Dirt1 | 1800x1800 | yes | stone floor / rock | `assets/fa-free/!Core_Settlements/Textures/Stone_Floors/Cobblestone_A_Dirt1.jpg` |
| Flat_Stone_Floor_A_01 | 600x600 | yes | stone floor / rock | `assets/fa-free/!Core_Settlements/Textures/Stone_Floors/Flat_Stone_Floor_A_01.jpg` |
| Flat_Stone_Floor_A_Dirt | 1800x1800 | yes | stone floor / rock | `assets/fa-free/!Core_Settlements/Textures/Stone_Floors/Flat_Stone_Floor_A_Dirt.jpg` |
| fire | 256x256 | yes | fire / lava-like | `core:ui/tiles/fire.jpg` |
| displacement-map | 400x400 | probably (low detail: seam test weak) | general | `modules/fxmaster/assets/filter-effects/effects/underwater/displacement-map.webp` |
| dots-1 | 512x512 | yes | general | `modules/tokenmagic/fx/assets/dots-1.png` |
| extrusion-1 | 512x512 | yes (low detail: seam test weak) | general | `modules/tokenmagic/fx/assets/extrusion-1.png` |
| hexa-1 | 512x512 | no | general | `modules/tokenmagic/fx/assets/hexa-1.png` |
| symbols-1 | 512x512 | probably | general | `modules/tokenmagic/fx/assets/symbols-1.png` |
| distortion-1 | 400x400 | yes (low detail: seam test weak) | grey noise / mask (for blending, not a floor) | `modules/tokenmagic/fx/assets/distortion-1.png` |
| noise-1 | 512x512 | yes | grey noise / mask (for blending, not a floor) | `modules/tokenmagic/fx/assets/noise-1.png` |
| noise-2 | 225x225 | yes | grey noise / mask (for blending, not a floor) | `modules/tokenmagic/fx/assets/noise-2.jpg` |
| noise-3 | 225x225 | yes | grey noise / mask (for blending, not a floor) | `modules/tokenmagic/fx/assets/noise-3.jpg` |
| noise | 512x512 | yes | grey noise / mask (for blending, not a floor) | `modules/tokenmagic/fx/assets/noise.jpg` |
| noise | 512x512 | yes | grey noise / mask (for blending, not a floor) | `modules/tokenmagic/fx/assets/noise.png` |
| waves-1 | 512x512 | yes | grey noise / mask (for blending, not a floor) | `modules/tokenmagic/fx/assets/waves-1.png` |
| waves-2 | 512x512 | yes | grey noise / mask (for blending, not a floor) | `modules/tokenmagic/fx/assets/waves-2.png` |
| waves-3 | 512x512 | yes | grey noise / mask (for blending, not a floor) | `modules/tokenmagic/fx/assets/waves-3.png` |
| ice | 256x256 | yes | ice | `core:ui/tiles/ice.png` |
| leather | 1024x1024 | yes | journal background (leather) | `modules/monks-enhanced-journal/assets/apsjournal/leather.webp` |
| light-leather | 1024x1024 | yes | journal background (light-leather) | `modules/monks-enhanced-journal/assets/apsjournal/light-leather.webp` |
| metal-brushed | 1250x1250 | no | journal background (metal-brushed) | `modules/monks-enhanced-journal/assets/apsjournal/metal-brushed.webp` |
| metal-galvanized | 1250x1250 | yes | journal background (metal-galvanized) | `modules/monks-enhanced-journal/assets/apsjournal/metal-galvanized.webp` |
| paper-cotton | 1024x1024 | yes | journal background (paper-cotton) | `modules/monks-enhanced-journal/assets/apsjournal/paper-cotton.webp` |
| paper-crumpled | 1200x1000 | yes | journal background (paper-crumpled) | `modules/monks-enhanced-journal/assets/apsjournal/paper-crumpled.webp` |
| paper-crumpled-yellowed | 1024x1024 | yes (low detail: seam test weak) | journal background (paper-crumpled-yellowed) | `modules/monks-enhanced-journal/assets/apsjournal/paper-crumpled-yellowed.webp` |
| paper-recycled | 1200x1000 | yes | journal background (paper-recycled) | `modules/monks-enhanced-journal/assets/apsjournal/paper-recycled.webp` |
| paper-rice | 1024x1024 | yes | journal background (paper-rice) | `modules/monks-enhanced-journal/assets/apsjournal/paper-rice.webp` |
| parchment | 1700x2200 | no | journal background (parchment) | `modules/monks-enhanced-journal/assets/apsjournal/parchment.webp` |
| parchment-bloody | 1700x2200 | no | journal background (parchment-bloody) | `modules/monks-enhanced-journal/assets/apsjournal/parchment-bloody.webp` |
| parchment-medium | 1700x2200 | no | journal background (parchment-medium) | `modules/monks-enhanced-journal/assets/apsjournal/parchment-medium.webp` |
| wood-alpine | 500x500 | no | journal background (wood-alpine) | `modules/monks-enhanced-journal/assets/apsjournal/wood-alpine.webp` |
| wood-cottage-pine | 500x500 | no | journal background (wood-cottage-pine) | `modules/monks-enhanced-journal/assets/apsjournal/wood-cottage-pine.webp` |
| wood-pine | 500x500 | no | journal background (wood-pine) | `modules/monks-enhanced-journal/assets/apsjournal/wood-pine.webp` |
| granite | 1000x698 | yes | stone floor / rock | `modules/monks-enhanced-journal/assets/apsjournal/granite.webp` |
| marble-black | 1024x1024 | yes | stone floor / rock | `modules/monks-enhanced-journal/assets/apsjournal/marble-black.webp` |
| marble-white | 1536x1536 | probably (low detail: seam test weak) | stone floor / rock | `modules/monks-enhanced-journal/assets/apsjournal/marble-white.webp` |
| vines | 256x256 | yes | vines / foliage | `core:ui/tiles/vines.jpg` |

## 3. Pieces that suit underground places

Grouped by kind. JB2A comes in many colour and size variants; the table lists each file family once with its sizes, `survey.json` lists every file. `video` = an animated webm (place as a tile, it loops).

### torches, fire, braziers, candles (52)

| piece | squares | px | kind | path |
|---|---|---|---|---|
| Brazier_01_Wall_Black_05x05ft (+2 variants) | 1x1, 2x1, 2x2 | 200x200, 400x200, 400x400 | still | `modules/JB2A_DnD5e/Library/Generic/Fire/Brazier/` |
| Brazier_01_Wall_Orange_05x05ft_200x200 (+2 variants) | 1x1, 2x1, 2x2 | 200x200, 400x200, 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Fire/Brazier/` |
| Bonfire_01_Regular_Orange_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Fire/Campfire/Bonfire_01_Regular_Orange_400x400.webm` |
| Campfire03_01_Orange_Complete_400x1000 |  | 400x1000 | video | `modules/JB2A_DnD5e/Library/Generic/Fire/Campfire/Campfire03_01_Orange_Complete_400x1000.webm` |
| Campfire03_01_Orange_Loop_400x1000 |  | 400x1000 | video | `modules/JB2A_DnD5e/Library/Generic/Fire/Campfire/Campfire03_01_Orange_Loop_400x1000.webm` |
| Campfire03_02_Orange_Complete_400x600 |  | 400x600 | video | `modules/JB2A_DnD5e/Library/Generic/Fire/Campfire/Campfire03_02_Orange_Complete_400x600.webm` |
| Campfire03_02_Orange_Loop_400x600 |  | 400x600 | video | `modules/JB2A_DnD5e/Library/Generic/Fire/Campfire/Campfire03_02_Orange_Loop_400x600.webm` |
| Campfire_01_Regular_Orange_200x200 |  | 200x200 | video | `modules/JB2A_DnD5e/Library/Generic/Fire/Campfire/Campfire_01_Regular_Orange_200x200.webm` |
| Eruption_01_Regular_Orange_600x600 |  | 600x600 | video | `modules/JB2A_DnD5e/Library/Generic/Fire/Eruption_01_Regular_Orange_600x600.webm` |
| FireJet_01_Orange_15ft_600x200 |  | 600x200 | video | `modules/JB2A_DnD5e/Library/Generic/Fire/FireJet_01_Orange_15ft_600x200.webm` |
| FireJet_01_Orange_30ft_1200x200 |  | 1200x200 | video | `modules/JB2A_DnD5e/Library/Generic/Fire/FireJet_01_Orange_30ft_1200x200.webm` |
| FireRing_01_Circle_Red_500 |  | 500x500 | video | `modules/JB2A_DnD5e/Library/Generic/Fire/FireRing_01_Circle_Red_500.webm` |
| FireRing_01_Circle_Red_900 |  | 900x900 | video | `modules/JB2A_DnD5e/Library/Generic/Fire/FireRing_01_Circle_Red_900.webm` |
| Flames03_01_Regular_Orange_05x05ft_300x300 (+2 variants) | 1x1, 2x1, 2x2 | 300x300, 400x300, 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Fire/Flame/` |
| Flames04_01_Regular_Orange_Complete_400x600 |  | 400x600 | video | `modules/JB2A_DnD5e/Library/Generic/Fire/Flame/Flames04_01_Regular_Orange_Complete_400x600.webm` |
| Flames04_01_Regular_Orange_Loop_400x600 |  | 400x600 | video | `modules/JB2A_DnD5e/Library/Generic/Fire/Flame/Flames04_01_Regular_Orange_Loop_400x600.webm` |
| Flames_01_Regular_Orange_200x200 |  | 200x200 | video | `modules/JB2A_DnD5e/Library/Generic/Fire/Flame/Flames_01_Regular_Orange_200x200.webm` |
| Flames_02_Regular_Orange_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Fire/Flame/Flames_02_Regular_Orange_400x400.webm` |
| GroundCrackLoop_01_Regular_Orange_600x600 |  | 600x600 | video | `modules/JB2A_DnD5e/Library/Generic/Fire/GroundCrackLoop_01_Regular_Orange_600x600.webm` |
| GroundCrackLoop_02_Regular_Orange_600x600 |  | 600x600 | video | `modules/JB2A_DnD5e/Library/Generic/Fire/GroundCrackLoop_02_Regular_Orange_600x600.webm` |
| GroundCrackLoop_03_Regular_Orange_600x600 |  | 600x600 | video | `modules/JB2A_DnD5e/Library/Generic/Fire/GroundCrackLoop_03_Regular_Orange_600x600.webm` |
| ScorchedEarth_01_Black_800x800 |  | 800x800 | video | `modules/JB2A_DnD5e/Library/Generic/Fire/ScorchedEarth_01_Black_800x800.webm` |
| ScorchedEarth_02_Black_800x800 |  | 800x800 | video | `modules/JB2A_DnD5e/Library/Generic/Fire/ScorchedEarth_02_Black_800x800.webm` |
| ShieldFireAbove01_01_Regular_Orange_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Fire/ShieldFireAbove01_01_Regular_Orange_400x400.webm` |
| ShieldFireBelow01_01_Regular_Orange_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Fire/ShieldFireBelow01_01_Regular_Orange_400x400.webm` |
| ShieldMoltenEarthAbove01_01_Regular_Orange_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Fire/ShieldMoltenEarthAbove01_01_Regular_Orange_400x400.webm` |
| ShieldMoltenEarthBelow01_01_Regular_Orange_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Fire/ShieldMoltenEarthBelow01_01_Regular_Orange_400x400.webm` |
| FireTrap01_01_Regular_Orange_1000x1000 |  | 1000x1000 | video | `modules/JB2A_DnD5e/Library/Generic/Traps/FireTrap01_01_Regular_Orange_1000x1000.webm` |
| FireTrap02_01_Regular_Orange_1400x1400 |  | 1400x1400 | video | `modules/JB2A_DnD5e/Library/Generic/Traps/FireTrap02_01_Regular_Orange_1400x1400.webm` |
| FireTrapDual02_01_Regular_Orange_1400x1400 |  | 1400x1400 | video | `modules/JB2A_DnD5e/Library/Generic/Traps/FireTrapDual02_01_Regular_Orange_1400x1400.webm` |
| Candles_Red_Arranged_A1_1x1 | 1x1 | 200x200 | still | `assets/fa-free/!Core_Settlements/Lightsources/Candles/Arranged_Candles/Candles_Red_Arranged_A1_1x1.webp` |
| Candles_Yellow_Arranged_A1_1x1 | 1x1 | 200x200 | still | `assets/fa-free/!Core_Settlements/Lightsources/Candles/Arranged_Candles/Candles_Yellow_Arranged_A1_1x1.webp` |
| Lantern_Fallen_Metal_Brass_A1_1x1 | 1x1 | 200x200 | still | `assets/fa-free/!Core_Settlements/Lightsources/Lanterns/Fallen/Lantern_Fallen_Metal_Brass_A1_1x1.webp` |
| Fireplace_Filled_A1_1x2 | 1x2 | 200x400 | still | `assets/fa-free/!Core_Settlements/Structures/Building/Fireplaces/Arranged_Fireplaces/Fireplace_Filled_A1_1x2.webp` |
| fire |  | 256x256 | still | `core:ui/tiles/fire.jpg` |
| ember |  | 44x44 | still | `modules/fxmaster/assets/particle-effects/effects/embers/ember.webp` |
| Fire |  | 258x51 | still | `modules/fxmaster/assets/particle-effects/effects/unused/Fire.webp` |
| fire_01 (+1 variants) |  | 512x512 | still | `modules/fxmaster/assets/particle-effects/effects/unused/` |
| flame |  | 512x512 | still | `modules/fxmaster/assets/particle-effects/effects/unused/flame.webp` |
| flame_01 (+3 variants) |  | 512x512 | still | `modules/fxmaster/assets/particle-effects/effects/unused/` |
| fire |  |  | video | `modules/sequencer/samples/fire.webm` |
| fire_01c-0 |  | 128x128 | still | `modules/sequencer/samples/flipbooks/fire/fire_01c-0.webp` |

### rocks (17)

| piece | squares | px | kind | path |
|---|---|---|---|---|
| FallingRocks01Side_01_Regular_Grey_05x05ft_600x600 (+1 variants) | 1x1, 2x1 | 600x600, 800x600 | video | `modules/JB2A_DnD5e/Library/Generic/Traps/Falling_Rocks/` |
| FallingRocks01Side_01_Regular_Grey_05x05ft_Endframe | 1x1 | 600x600 | still | `modules/JB2A_DnD5e/Library/Generic/Traps/Falling_Rocks/FallingRocks01Side_01_Regular_Grey_05x05ft_Endframe.webp` |
| FallingRocks01Side_01_Regular_Grey_10x05ft_Endframe | 2x1 | 800x600 | still | `modules/JB2A_DnD5e/Library/Generic/Traps/Falling_Rocks/FallingRocks01Side_01_Regular_Grey_10x05ft_Endframe.webp` |
| FallingRocks01Side_02_Regular_Grey_05x05ft_600x600 (+1 variants) | 1x1, 2x1 | 600x600, 800x600 | video | `modules/JB2A_DnD5e/Library/Generic/Traps/Falling_Rocks/` |
| FallingRocks01Side_02_Regular_Grey_05x05ft_Endframe | 1x1 | 600x600 | still | `modules/JB2A_DnD5e/Library/Generic/Traps/Falling_Rocks/FallingRocks01Side_02_Regular_Grey_05x05ft_Endframe.webp` |
| FallingRocks01Side_02_Regular_Grey_10x05ft_Endframe | 2x1 | 800x600 | still | `modules/JB2A_DnD5e/Library/Generic/Traps/Falling_Rocks/FallingRocks01Side_02_Regular_Grey_10x05ft_Endframe.webp` |
| FallingRocks01Top_01_Regular_Grey_05x05ft_600x600 (+1 variants) | 1x1, 2x1 | 600x600, 800x600 | video | `modules/JB2A_DnD5e/Library/Generic/Traps/Falling_Rocks/` |
| FallingRocks01Top_01_Regular_Grey_05x05ft_Endframe | 1x1 | 600x600 | still | `modules/JB2A_DnD5e/Library/Generic/Traps/Falling_Rocks/FallingRocks01Top_01_Regular_Grey_05x05ft_Endframe.webp` |
| FallingRocks01Top_01_Regular_Grey_10x05ft_Endframe | 2x1 | 800x600 | still | `modules/JB2A_DnD5e/Library/Generic/Traps/Falling_Rocks/FallingRocks01Top_01_Regular_Grey_10x05ft_Endframe.webp` |
| FallingRocks01Top_02_Regular_Grey_05x05ft_600x600 (+1 variants) | 1x1, 2x1 | 600x600, 800x600 | video | `modules/JB2A_DnD5e/Library/Generic/Traps/Falling_Rocks/` |
| FallingRocks01Top_02_Regular_Grey_05x05ft_Endframe | 1x1 | 600x600 | still | `modules/JB2A_DnD5e/Library/Generic/Traps/Falling_Rocks/FallingRocks01Top_02_Regular_Grey_05x05ft_Endframe.webp` |
| FallingRocks01Top_02_Regular_Grey_10x05ft_Endframe | 2x1 | 800x600 | still | `modules/JB2A_DnD5e/Library/Generic/Traps/Falling_Rocks/FallingRocks01Top_02_Regular_Grey_10x05ft_Endframe.webp` |
| RollingBoulderRockLoop01_01_Regular_Brown_600x600 |  | 600x600 | video | `modules/JB2A_DnD5e/Library/Generic/Traps/RollingBoulderRockLoop01_01_Regular_Brown_600x600.webm` |

### cave walls / stone walls (3)

| piece | squares | px | kind | path |
|---|---|---|---|---|
| Wall_PlasterWood_Ashen_A1_Corner_In_A_1x1 | 1x1 | 200x200 | still | `assets/fa-free/!Core_Settlements/Structures/Building/Walls_and_Curbs/Wall_PlasterWood_A/Wall_PlasterWood_Ashen_A1_Corner_In_A_1x1.webp` |
| Wall_PlasterWood_Ashen_A1_Straight_A_3x1 | 3x1 | 600x200 | still | `assets/fa-free/!Core_Settlements/Structures/Building/Walls_and_Curbs/Wall_PlasterWood_A/Wall_PlasterWood_Ashen_A1_Straight_A_3x1.webp` |
| Wall_PlasterWood_Ashen_A1_Straight_B_2x1 | 2x1 | 400x200 | still | `assets/fa-free/!Core_Settlements/Structures/Building/Walls_and_Curbs/Wall_PlasterWood_A/Wall_PlasterWood_Ashen_A1_Straight_B_2x1.webp` |

### doors, gates, portcullis, bars (30)

| piece | squares | px | kind | path |
|---|---|---|---|---|
| Door_Large_Wood_Ashen_C_2x1 | 2x1 | 400x200 | still | `core:canvas/doors/large/Door_Large_Wood_Ashen_C_2x1.webp` |
| Door_Large_Wood_Dark_D_2x1 | 2x1 | 400x200 | still | `core:canvas/doors/large/Door_Large_Wood_Dark_D_2x1.webp` |
| Door_Large_Wood_Light_F_2x1 | 2x1 | 400x200 | still | `core:canvas/doors/large/Door_Large_Wood_Light_F_2x1.webp` |
| Portcullis_Metal_Rusty_A_2x1 | 2x1 | 400x200 | still | `core:canvas/doors/large/Portcullis_Metal_Rusty_A_2x1.webp` |
| Portcullis_Wood_Walnut_A_2x1 | 2x1 | 400x200 | still | `core:canvas/doors/large/Portcullis_Wood_Walnut_A_2x1.webp` |
| Door_Metal_Gray_E1_1x1 | 1x1 | 200x200 | still | `core:canvas/doors/small/Door_Metal_Gray_E1_1x1.webp` |
| Door_Metal_Rusty_D_1x1 | 1x1 | 200x200 | still | `core:canvas/doors/small/Door_Metal_Rusty_D_1x1.webp` |
| Door_Metal_Rusty_F_1x1 | 1x1 | 200x200 | still | `core:canvas/doors/small/Door_Metal_Rusty_F_1x1.webp` |
| Door_Stone_Earthy_A_1x1 | 1x1 | 200x200 | still | `core:canvas/doors/small/Door_Stone_Earthy_A_1x1.webp` |
| Door_Stone_Earthy_B1_1x1 | 1x1 | 200x200 | still | `core:canvas/doors/small/Door_Stone_Earthy_B1_1x1.webp` |
| Door_Stone_Redrock_A_Rusty_1x1 | 1x1 | 200x200 | still | `core:canvas/doors/small/Door_Stone_Redrock_A_Rusty_1x1.webp` |
| Door_Stone_Redrock_B1_1x1 | 1x1 | 200x200 | still | `core:canvas/doors/small/Door_Stone_Redrock_B1_1x1.webp` |
| Door_Stone_Volcanic_A_1x1 | 1x1 | 200x200 | still | `core:canvas/doors/small/Door_Stone_Volcanic_A_1x1.webp` |
| Door_Stone_Volcanic_B1_1x1 | 1x1 | 200x200 | still | `core:canvas/doors/small/Door_Stone_Volcanic_B1_1x1.webp` |
| Door_Wood_Ashen_A_1x1 | 1x1 | 200x200 | still | `core:canvas/doors/small/Door_Wood_Ashen_A_1x1.webp` |
| Door_Wood_Ashen_D_1x1 | 1x1 | 200x200 | still | `core:canvas/doors/small/Door_Wood_Ashen_D_1x1.webp` |
| Door_Wood_Ashen_E_1x1 | 1x1 | 200x200 | still | `core:canvas/doors/small/Door_Wood_Ashen_E_1x1.webp` |
| Door_Wood_Ashen_L_1x1 | 1x1 | 200x200 | still | `core:canvas/doors/small/Door_Wood_Ashen_L_1x1.webp` |
| Door_Wood_Dark_C_1x1 | 1x1 | 200x200 | still | `core:canvas/doors/small/Door_Wood_Dark_C_1x1.webp` |
| Door_Wood_Dark_H_1x1 | 1x1 | 200x200 | still | `core:canvas/doors/small/Door_Wood_Dark_H_1x1.webp` |
| Door_Wood_Dark_P_1x1 | 1x1 | 200x200 | still | `core:canvas/doors/small/Door_Wood_Dark_P_1x1.webp` |
| Door_Wood_Light_B_1x1 | 1x1 | 200x200 | still | `core:canvas/doors/small/Door_Wood_Light_B_1x1.webp` |
| Door_Wood_Light_G_1x1 | 1x1 | 200x200 | still | `core:canvas/doors/small/Door_Wood_Light_G_1x1.webp` |
| Door_Wood_Light_I_1x1 | 1x1 | 200x200 | still | `core:canvas/doors/small/Door_Wood_Light_I_1x1.webp` |
| Door_Wood_Red_D_1x1 | 1x1 | 200x200 | still | `core:canvas/doors/small/Door_Wood_Red_D_1x1.webp` |
| Door_Wood_Red_J_1x1 | 1x1 | 200x200 | still | `core:canvas/doors/small/Door_Wood_Red_J_1x1.webp` |
| Door_Wood_Red_K2_1x1 | 1x1 | 200x200 | still | `core:canvas/doors/small/Door_Wood_Red_K2_1x1.webp` |
| Door_Wood_Walnut_F_1x1 | 1x1 | 200x200 | still | `core:canvas/doors/small/Door_Wood_Walnut_F_1x1.webp` |
| Door_Wood_Walnut_H_1x1 | 1x1 | 200x200 | still | `core:canvas/doors/small/Door_Wood_Walnut_H_1x1.webp` |
| Door_Wood_Walnut_R_1x1 | 1x1 | 200x200 | still | `core:canvas/doors/small/Door_Wood_Walnut_R_1x1.webp` |

### stairs, ladders (1)

| piece | squares | px | kind | path |
|---|---|---|---|---|
| Stairs_Stone_Earthy_A_1x3 | 1x3 | 200x600 | still | `assets/fa-free/!Core_Settlements/Structures/Building/Stairs_and_Ladders/Stairs_Stone/Stairs_Stone_Earthy_A_1x3.webp` |

### bones, skulls, corpses (28)

| piece | squares | px | kind | path |
|---|---|---|---|---|
| 17 decals |  | 158x142, 160x180, 166x141, 167x144, 181x151, 187x145, 189x16 | still | `modules/monks-bloodsplats/images/bones/` |
| 11 decals |  | 106x145, 114x51, 63x70, 73x71, 77x75, 77x90, 80x72, 87x65, 8 | still | `modules/monks-bloodsplats/images/corpse/` |

### webs (4)

| piece | squares | px | kind | path |
|---|---|---|---|---|
| Web_01_White_01_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/2nd_Level/Web/Web_01_White_01_400x400.webm` |
| Web_01_White_02_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/2nd_Level/Web/Web_01_White_02_400x400.webm` |
| Template_Circle_WebComplete_002_001_White_5x5_1000 | 5x5 | 1000x1000 | video | `modules/JB2A_DnD5e/Library/Generic/Template/Circle/Web/002/Template_Circle_WebComplete_002_001_White_5x5_1000.webm` |
| Template_Circle_WebLoop_002_001_White_5x5_1000 | 5x5 | 1000x1000 | video | `modules/JB2A_DnD5e/Library/Generic/Template/Circle/Web/002/Template_Circle_WebLoop_002_001_White_5x5_1000.webm` |

### chains, cages, cells (2)

| piece | squares | px | kind | path |
|---|---|---|---|---|
| Floor_Cell_Broken_Stone_Earthy_Metal_Gray_A1_2x2 | 2x2 | 400x400 | still | `assets/fa-free/!Core_Settlements/Structures/Building/Cells/Broken/Floor_Cell_Broken_Stone_Earthy_Metal_Gray_A1_2x2.webp` |
| chain |  | 871x50 | still | `modules/sequencer/samples/Bindings/chain.png` |

### rails, mine carts, timber (1)

| piece | squares | px | kind | path |
|---|---|---|---|---|
| Cart_Wood_Ashen_Filled_A1_2x3 | 2x3 | 400x600 | still | `assets/fa-free/!Core_Settlements/Vehicles/Carts_and_Wagons/Filled/Cart_Wood_Ashen_Filled_A1_2x3.webp` |

### pipes, grates (1)

| piece | squares | px | kind | path |
|---|---|---|---|---|
| Floor_Grate_Circle_Metal_Black_C1_3x3 | 3x3 | 600x600 | still | `assets/fa-free/!Core_Settlements/Structures/Building/Grates/Floor_Grate_Circle_Metal_Black_C1_3x3.webp` |

### water, pools, wells (18)

| piece | squares | px | kind | path |
|---|---|---|---|---|
| BubbleComplete001_001_Blue_2x2_400x400 | 2x2 | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Liquid/Bubble/BubbleComplete001_001_Blue_2x2_400x400.webm` |
| BubbleComplete001_002_Blue_3x3_600x600 | 3x3 | 600x600 | video | `modules/JB2A_DnD5e/Library/Generic/Liquid/Bubble/BubbleComplete001_002_Blue_3x3_600x600.webm` |
| BubbleComplete002_001_Blue_3x3_600x600 | 3x3 | 600x600 | video | `modules/JB2A_DnD5e/Library/Generic/Liquid/Bubble/BubbleComplete002_001_Blue_3x3_600x600.webm` |
| BubbleComplete002_002_Blue_3x3_600x600 | 3x3 | 600x600 | video | `modules/JB2A_DnD5e/Library/Generic/Liquid/Bubble/BubbleComplete002_002_Blue_3x3_600x600.webm` |
| BubbleLoop001_001_Blue_2x2_400x400 | 2x2 | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Liquid/Bubble/BubbleLoop001_001_Blue_2x2_400x400.webm` |
| BubbleLoop001_002_Blue_3x3_600x600 | 3x3 | 600x600 | video | `modules/JB2A_DnD5e/Library/Generic/Liquid/Bubble/BubbleLoop001_002_Blue_3x3_600x600.webm` |
| BubbleLoop002_001_Blue_3x3_600x600 | 3x3 | 600x600 | video | `modules/JB2A_DnD5e/Library/Generic/Liquid/Bubble/BubbleLoop002_001_Blue_3x3_600x600.webm` |
| BubbleLoop002_002_Blue_3x3_600x600 | 3x3 | 600x600 | video | `modules/JB2A_DnD5e/Library/Generic/Liquid/Bubble/BubbleLoop002_002_Blue_3x3_600x600.webm` |
| LiquidBlob01_01_Regular_Blue_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Liquid/LiquidBlob01_01_Regular_Blue_400x400.webm` |
| LiquidSplash01_Regular_Blue_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Liquid/LiquidSplash01_Regular_Blue_400x400.webm` |
| LiquidSplash02_01_Regular_Red_500x500 |  | 500x500 | video | `modules/JB2A_DnD5e/Library/Generic/Liquid/LiquidSplash02_01_Regular_Red_500x500.webm` |
| LiquidSplashSide01_Regular_Blue_600x600 |  | 600x600 | video | `modules/JB2A_DnD5e/Library/Generic/Liquid/LiquidSplashSide01_Regular_Blue_600x600.webm` |
| LiquidSplashSide02_01_Regular_Red_600x600 |  | 600x600 | video | `modules/JB2A_DnD5e/Library/Generic/Liquid/LiquidSplashSide02_01_Regular_Red_600x600.webm` |
| WaterSplashConeLoop_01_01_Regular_Blue_600x600 |  | 600x600 | video | `modules/JB2A_DnD5e/Library/Generic/Liquid/WaterSplashConeLoop_01_01_Regular_Blue_600x600.webm` |
| WaterSplashLoop_01_01_Regular_Blue_600x600 |  | 600x600 | video | `modules/JB2A_DnD5e/Library/Generic/Liquid/WaterSplashLoop_01_01_Regular_Blue_600x600.webm` |
| Well_Stone_Earthy_A_2x2 | 2x2 | 400x400 | still | `assets/fa-free/!Core_Settlements/Structures/Water_Structures/Wells/Well_Stone_Earthy_A_2x2.webp` |
| Trough_Wood_Ashen_Water_A_2x1 | 2x1 | 400x200 | still | `assets/fa-free/!Core_Settlements/Workplace_Equipment/Farming/Husbandry/Troughs/Trough_Wood_Ashen_Water_A_2x1.webp` |
| Trough_Wood_Dark_Grain_A_2x1 | 2x1 | 400x200 | still | `assets/fa-free/!Core_Settlements/Workplace_Equipment/Farming/Husbandry/Troughs/Trough_Wood_Dark_Grain_A_2x1.webp` |

### lava (8)

| piece | squares | px | kind | path |
|---|---|---|---|---|
| LavaSpoutComplete001_001_OrangeYellow_600x600 |  | 600x600 | video | `modules/JB2A_DnD5e/Library/Generic/Lava/Spout001/LavaSpoutComplete001_001_OrangeYellow_600x600.webm` |
| LavaSpoutLoop001_001_OrangeYellow_600x600 |  | 600x600 | video | `modules/JB2A_DnD5e/Library/Generic/Lava/Spout001/LavaSpoutLoop001_001_OrangeYellow_600x600.webm` |
| TemplateLineLavaSpoutComplete001_001_OrangeYellow_15ft_1000x600 |  | 1000x600 | video | `modules/JB2A_DnD5e/Library/Generic/Template/Line/Lava/Spout001/TemplateLineLavaSpoutComplete001_001_OrangeYellow_15ft_1000x600.webm` |
| TemplateLineLavaSpoutComplete001_001_OrangeYellow_20ft_1200x600 |  | 1200x600 | video | `modules/JB2A_DnD5e/Library/Generic/Template/Line/Lava/Spout001/TemplateLineLavaSpoutComplete001_001_OrangeYellow_20ft_1200x600.webm` |
| TemplateLineLavaSpoutComplete001_001_OrangeYellow_30ft_1600x600 |  | 1600x600 | video | `modules/JB2A_DnD5e/Library/Generic/Template/Line/Lava/Spout001/TemplateLineLavaSpoutComplete001_001_OrangeYellow_30ft_1600x600.webm` |
| TemplateLineLavaSpoutLoop001_001_OrangeYellow_15ft_1000x600 |  | 1000x600 | video | `modules/JB2A_DnD5e/Library/Generic/Template/Line/Lava/Spout001/TemplateLineLavaSpoutLoop001_001_OrangeYellow_15ft_1000x600.webm` |
| TemplateLineLavaSpoutLoop001_001_OrangeYellow_20ft_1200x600 |  | 1200x600 | video | `modules/JB2A_DnD5e/Library/Generic/Template/Line/Lava/Spout001/TemplateLineLavaSpoutLoop001_001_OrangeYellow_20ft_1200x600.webm` |
| TemplateLineLavaSpoutLoop001_001_OrangeYellow_30ft_1600x600 |  | 1600x600 | video | `modules/JB2A_DnD5e/Library/Generic/Template/Line/Lava/Spout001/TemplateLineLavaSpoutLoop001_001_OrangeYellow_30ft_1600x600.webm` |

### rubble, cracks, scorch (24)

| piece | squares | px | kind | path |
|---|---|---|---|---|
| Rubble_Brick_Stone_Earthy_A10_1x1 | 1x1 | 200x200 | still | `assets/fa-free/!Core_Settlements/Structures/Rubble/Rubble_Pieces/Brick/Rubble_Brick_Stone_Earthy_A10_1x1.webp` |
| Rubble_Brick_Stone_Earthy_A12_1x1 | 1x1 | 200x200 | still | `assets/fa-free/!Core_Settlements/Structures/Rubble/Rubble_Pieces/Brick/Rubble_Brick_Stone_Earthy_A12_1x1.webp` |
| Rubble_Brick_Stone_Earthy_A1_1x1 | 1x1 | 200x200 | still | `assets/fa-free/!Core_Settlements/Structures/Rubble/Rubble_Pieces/Brick/Rubble_Brick_Stone_Earthy_A1_1x1.webp` |
| crack1 (+3 variants) |  | 347x578, 362x645, 409x588, 520x641 | still | `modules/fxmaster/assets/particle-effects/effects/unused/` |
| scorch |  | 512x512 | still | `modules/fxmaster/assets/particle-effects/effects/unused/scorch.webp` |
| 16 decals |  | 121x123, 122x131, 124x122, 124x124, 124x126, 125x125, 126x12 | still | `modules/monks-bloodsplats/images/scorch/` |

### traps (42)

| piece | squares | px | kind | path |
|---|---|---|---|---|
| Caltrops01_01_Regular_Grey_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Traps/Caltrops01_01_Regular_Grey_400x400.webm` |
| Caltrops01_01_Regular_Grey_Endframe |  | 400x400 | still | `modules/JB2A_DnD5e/Library/Generic/Traps/Caltrops01_01_Regular_Grey_Endframe.webp` |
| Caltrops01_02_Regular_Grey_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Traps/Caltrops01_02_Regular_Grey_400x400.webm` |
| Caltrops01_02_Regular_Grey_Endframe |  | 400x400 | still | `modules/JB2A_DnD5e/Library/Generic/Traps/Caltrops01_02_Regular_Grey_Endframe.webp` |
| Caltrops01_03_Regular_Grey_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Traps/Caltrops01_03_Regular_Grey_400x400.webm` |
| Caltrops01_03_Regular_Grey_Endframe |  | 400x400 | still | `modules/JB2A_DnD5e/Library/Generic/Traps/Caltrops01_03_Regular_Grey_Endframe.webp` |
| SpikeTrapSideHoles01_01_Regular_Grey_05x05ft_400x300 (+2 variants) | 1x1, 2x1, 2x2 | 400x300, 600x300 | video | `modules/JB2A_DnD5e/Library/Generic/Traps/Spike_Trap/` |
| SpikeTrapSideHoles01_02_Regular_Grey_05x05ft_400x300 (+2 variants) | 1x1, 2x1, 2x2 | 400x300, 600x300 | video | `modules/JB2A_DnD5e/Library/Generic/Traps/Spike_Trap/` |
| SpikeTrapSideHolesRearm01_01_Regular_Grey_05x05ft_400x300 (+2 variants) | 1x1, 2x1, 2x2 | 400x300, 600x300 | video | `modules/JB2A_DnD5e/Library/Generic/Traps/Spike_Trap/` |
| SpikeTrapSideHolesRearm01_02_Regular_Grey_05x05ft_400x300 (+2 variants) | 1x1, 2x1, 2x2 | 400x300, 600x300 | video | `modules/JB2A_DnD5e/Library/Generic/Traps/Spike_Trap/` |
| SpikeTrapTopHoles01_01_Regular_Grey_05x05ft_400x400 (+2 variants) | 1x1, 2x1, 2x2 | 400x400, 600x400, 600x600 | video | `modules/JB2A_DnD5e/Library/Generic/Traps/Spike_Trap/` |
| SpikeTrapTopHoles01_02_Regular_Grey_05x05ft_400x400 (+2 variants) | 1x1, 2x1, 2x2 | 400x400, 600x400, 600x600 | video | `modules/JB2A_DnD5e/Library/Generic/Traps/Spike_Trap/` |
| SpikeTrapTopHolesRearm01_01_Regular_Grey_05x05ft_400x400 (+2 variants) | 1x1, 2x1, 2x2 | 400x400, 600x400, 600x600 | video | `modules/JB2A_DnD5e/Library/Generic/Traps/Spike_Trap/` |
| SpikeTrapTopHolesRearm01_02_Regular_Grey_05x05ft_400x400 (+2 variants) | 1x1, 2x1, 2x2 | 400x400, 600x400, 600x600 | video | `modules/JB2A_DnD5e/Library/Generic/Traps/Spike_Trap/` |
| SpikeTrapSideHolesDeployed01_Regular_Grey_05x05ft_400x300_StillFrame | 1x1 | 400x300 | still | `modules/JB2A_DnD5e/Library/Generic/Traps/Spike_Trap/Stills/SpikeTrapSideHolesDeployed01_Regular_Grey_05x05ft_400x300_StillFrame.webp` |
| SpikeTrapSideHolesDeployed01_Regular_Grey_10x05ft_600x300_StillFrame | 2x1 | 600x300 | still | `modules/JB2A_DnD5e/Library/Generic/Traps/Spike_Trap/Stills/SpikeTrapSideHolesDeployed01_Regular_Grey_10x05ft_600x300_StillFrame.webp` |
| SpikeTrapSideHolesDeployed01_Regular_Grey_10x10ft_600x300_StillFrame | 2x2 | 600x300 | still | `modules/JB2A_DnD5e/Library/Generic/Traps/Spike_Trap/Stills/SpikeTrapSideHolesDeployed01_Regular_Grey_10x10ft_600x300_StillFrame.webp` |
| SpikeTrapSideHolesHidden01_Dark_Black_05x05ft_400x300_StillFrame | 1x1 | 400x300 | still | `modules/JB2A_DnD5e/Library/Generic/Traps/Spike_Trap/Stills/SpikeTrapSideHolesHidden01_Dark_Black_05x05ft_400x300_StillFrame.webp` |
| SpikeTrapSideHolesHidden01_Dark_Black_10x05ft_600x300_StillFrame | 2x1 | 600x300 | still | `modules/JB2A_DnD5e/Library/Generic/Traps/Spike_Trap/Stills/SpikeTrapSideHolesHidden01_Dark_Black_10x05ft_600x300_StillFrame.webp` |
| SpikeTrapSideHolesHidden01_Dark_Black_10x10ft_600x300_StillFrame | 2x2 | 600x300 | still | `modules/JB2A_DnD5e/Library/Generic/Traps/Spike_Trap/Stills/SpikeTrapSideHolesHidden01_Dark_Black_10x10ft_600x300_StillFrame.webp` |
| SpikeTrapTopHolesDeployed01_Regular_Grey_05x05ft_400x400_StillFrame | 1x1 | 400x400 | still | `modules/JB2A_DnD5e/Library/Generic/Traps/Spike_Trap/Stills/SpikeTrapTopHolesDeployed01_Regular_Grey_05x05ft_400x400_StillFrame.webp` |
| SpikeTrapTopHolesDeployed01_Regular_Grey_10x05ft_600x400_StillFrame | 2x1 | 600x400 | still | `modules/JB2A_DnD5e/Library/Generic/Traps/Spike_Trap/Stills/SpikeTrapTopHolesDeployed01_Regular_Grey_10x05ft_600x400_StillFrame.webp` |
| SpikeTrapTopHolesDeployed01_Regular_Grey_10x10ft_600x600_StillFrame | 2x2 | 600x600 | still | `modules/JB2A_DnD5e/Library/Generic/Traps/Spike_Trap/Stills/SpikeTrapTopHolesDeployed01_Regular_Grey_10x10ft_600x600_StillFrame.webp` |
| SpikeTrapTopHolesHidden01_Dark_Black_05x05ft_400x400_StillFrame | 1x1 | 400x400 | still | `modules/JB2A_DnD5e/Library/Generic/Traps/Spike_Trap/Stills/SpikeTrapTopHolesHidden01_Dark_Black_05x05ft_400x400_StillFrame.webp` |
| SpikeTrapTopHolesHidden01_Dark_Black_10x05ft_600x400_StillFrame | 2x1 | 600x400 | still | `modules/JB2A_DnD5e/Library/Generic/Traps/Spike_Trap/Stills/SpikeTrapTopHolesHidden01_Dark_Black_10x05ft_600x400_StillFrame.webp` |
| SpikeTrapTopHolesHidden01_Dark_Black_10x10ft_600x600_StillFrame | 2x2 | 600x600 | still | `modules/JB2A_DnD5e/Library/Generic/Traps/Spike_Trap/Stills/SpikeTrapTopHolesHidden01_Dark_Black_10x10ft_600x600_StillFrame.webp` |

### fog, smoke, darkness (35)

| piece | squares | px | kind | path |
|---|---|---|---|---|
| Darkness_01_Black_600x600 |  | 600x600 | video | `modules/JB2A_DnD5e/Library/2nd_Level/Darkness/Darkness_01_Black_600x600.webm` |
| Darkness_01_Green_600x600 |  | 600x600 | video | `modules/JB2A_DnD5e/Library/2nd_Level/Darkness/Darkness_01_Green_600x600.webm` |
| AmbientFog001_001_Complete_White_1200x1200 (+1 variants) |  | 1200x1200, 500x500 | video | `modules/JB2A_DnD5e/Library/Generic/Fog/` |
| AmbientFog001_001_Loop_White_1200x1200 (+1 variants) |  | 1200x1200, 500x500 | video | `modules/JB2A_DnD5e/Library/Generic/Fog/` |
| Fumes04_01_Grey_Complete_400x600 |  | 400x600 | video | `modules/JB2A_DnD5e/Library/Generic/Smoke/Fumes04_01_Grey_Complete_400x600.webm` |
| Fumes04_01_Grey_Loop_400x600 |  | 400x600 | video | `modules/JB2A_DnD5e/Library/Generic/Smoke/Fumes04_01_Grey_Loop_400x600.webm` |
| Fumes04_02_Grey_Complete_400x600 |  | 400x600 | video | `modules/JB2A_DnD5e/Library/Generic/Smoke/Fumes04_02_Grey_Complete_400x600.webm` |
| Fumes04_02_Grey_Loop_400x600 |  | 400x600 | video | `modules/JB2A_DnD5e/Library/Generic/Smoke/Fumes04_02_Grey_Loop_400x600.webm` |
| Fumes_02_Steam_White_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Smoke/Fumes_02_Steam_White_400x400.webm` |
| SmokeLine_01_Regular_LightBlue_05x05ft_400x400 (+3 variants) | 1x1, 2x1, 3x1, 5x1 | 1000x400, 1400x400, 400x400, 800x400 | video | `modules/JB2A_DnD5e/Library/Generic/Smoke/` |
| SmokePlumes01_01_Regular_Grey_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Smoke/SmokePlumes01_01_Regular_Grey_400x400.webm` |
| SmokePlumes01_02_Regular_Grey_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Smoke/SmokePlumes01_02_Regular_Grey_400x400.webm` |
| SmokePlumes01_03_Regular_Grey_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Smoke/SmokePlumes01_03_Regular_Grey_400x400.webm` |
| SmokePlumesLoop01_01_Regular_Grey_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Smoke/SmokePlumesLoop01_01_Regular_Grey_400x400.webm` |
| SmokePlumesLoop01_02_Regular_Grey_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Smoke/SmokePlumesLoop01_02_Regular_Grey_400x400.webm` |
| SmokePlumesLoop01_03_Regular_Grey_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Smoke/SmokePlumesLoop01_03_Regular_Grey_400x400.webm` |
| SmokePuff01_01_Regular_Grey_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Smoke/SmokePuff01_01_Regular_Grey_400x400.webm` |
| SmokePuff01_02_Regular_Grey_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Smoke/SmokePuff01_02_Regular_Grey_400x400.webm` |
| SmokePuff01_03_Regular_Grey_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Smoke/SmokePuff01_03_Regular_Grey_400x400.webm` |
| SmokePuffRing01_01_Regular_White_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Smoke/SmokePuffRing01_01_Regular_White_400x400.webm` |
| SmokePuffRing01_02_Regular_White_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Smoke/SmokePuffRing01_02_Regular_White_400x400.webm` |
| SmokePuffRing01_03_Regular_White_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Smoke/SmokePuffRing01_03_Regular_White_400x400.webm` |
| SmokePuffSide01_01_Regular_Grey_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Smoke/SmokePuffSide01_01_Regular_Grey_400x400.webm` |
| SmokePuffSide01_02_Regular_Grey_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Smoke/SmokePuffSide01_02_Regular_Grey_400x400.webm` |
| SmokePuffSide01_03_Regular_Grey_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Smoke/SmokePuffSide01_03_Regular_Grey_400x400.webm` |
| SmokePuffSide01_04_Regular_Grey_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Smoke/SmokePuffSide01_04_Regular_Grey_400x400.webm` |
| SmokePuffSide01_05_Regular_Grey_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Smoke/SmokePuffSide01_05_Regular_Grey_400x400.webm` |
| SmokePuffSide02_01_Regular_White_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Smoke/SmokePuffSide02_01_Regular_White_400x400.webm` |
| SmokePuffSide02_02_Regular_White_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Smoke/SmokePuffSide02_02_Regular_White_400x400.webm` |
| SmokePuffSide02_03_Regular_White_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Smoke/SmokePuffSide02_03_Regular_White_400x400.webm` |

### rope (1)

| piece | squares | px | kind | path |
|---|---|---|---|---|
| rope |  | 834x50 | still | `modules/sequencer/samples/Bindings/rope.png` |

### creature particles (35)

| piece | squares | px | kind | path |
|---|---|---|---|---|
| bat1 (+4 variants) |  | 400x400 | still | `modules/fxmaster/assets/particle-effects/effects/bats/` |
| rat1 (+4 variants) |  | 400x400 | still | `modules/fxmaster/assets/particle-effects/effects/rats/` |
| spider01 (+24 variants) |  | 480x270 | still | `modules/fxmaster/assets/particle-effects/effects/spiders/` |

### other (10)

| piece | squares | px | kind | path |
|---|---|---|---|---|
| Fireflies_01_Green_Few01_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Fireflies/Fireflies_01_Green_Few01_400x400.webm` |
| Fireflies_01_Green_Few02_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Fireflies/Fireflies_01_Green_Few02_400x400.webm` |
| Fireflies_01_Green_Many01_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Fireflies/Fireflies_01_Green_Many01_400x400.webm` |
| Fireflies_01_Green_Many02_400x400 |  | 400x400 | video | `modules/JB2A_DnD5e/Library/Generic/Fireflies/Fireflies_01_Green_Many02_400x400.webm` |
| Template_Circle_BallBearings_001_001_Grey_1x1_300 | 1x1 | 300x300 | video | `modules/JB2A_DnD5e/Library/Generic/Traps/Ball_Bearing/001/Template_Circle_BallBearings_001_001_Grey_1x1_300.webm` |
| Template_Circle_BallBearings_001_001_Grey_1x1_300_Endframe | 1x1 | 300x300 | still | `modules/JB2A_DnD5e/Library/Generic/Traps/Ball_Bearing/001/Template_Circle_BallBearings_001_001_Grey_1x1_300_Endframe.webp` |
| Template_Circle_BallBearings_001_001_Grey_2x2_600 | 2x2 | 600x600 | video | `modules/JB2A_DnD5e/Library/Generic/Traps/Ball_Bearing/001/Template_Circle_BallBearings_001_001_Grey_2x2_600.webm` |
| Template_Circle_BallBearings_001_001_Grey_2x2_600_Endframe | 2x2 | 600x600 | still | `modules/JB2A_DnD5e/Library/Generic/Traps/Ball_Bearing/001/Template_Circle_BallBearings_001_001_Grey_2x2_600_Endframe.webp` |
| ice |  | 256x256 | still | `core:ui/tiles/ice.png` |
| vines |  | 256x256 | still | `core:ui/tiles/vines.jpg` |

### treasure glint (8)

| piece | squares | px | kind | path |
|---|---|---|---|---|
| GlintFew01_01_Regular_Yellow_200x200 |  | 200x200 | video | `modules/JB2A_DnD5e/Library/Generic/Item/GlintFew01_01_Regular_Yellow_200x200.webm` |
| GlintFew01_02_Regular_Yellow_200x200 |  | 200x200 | video | `modules/JB2A_DnD5e/Library/Generic/Item/GlintFew01_02_Regular_Yellow_200x200.webm` |
| GlintFew01_03_Regular_Yellow_200x200 |  | 200x200 | video | `modules/JB2A_DnD5e/Library/Generic/Item/GlintFew01_03_Regular_Yellow_200x200.webm` |
| GlintFew01_04_Regular_Yellow_200x200 |  | 200x200 | video | `modules/JB2A_DnD5e/Library/Generic/Item/GlintFew01_04_Regular_Yellow_200x200.webm` |
| GlintMany01_01_Regular_Yellow_200x200 |  | 200x200 | video | `modules/JB2A_DnD5e/Library/Generic/Item/GlintMany01_01_Regular_Yellow_200x200.webm` |
| GlintMany01_02_Regular_Yellow_200x200 |  | 200x200 | video | `modules/JB2A_DnD5e/Library/Generic/Item/GlintMany01_02_Regular_Yellow_200x200.webm` |
| GlintMany01_03_Regular_Yellow_200x200 |  | 200x200 | video | `modules/JB2A_DnD5e/Library/Generic/Item/GlintMany01_03_Regular_Yellow_200x200.webm` |
| GlintMany01_04_Regular_Yellow_200x200 |  | 200x200 | video | `modules/JB2A_DnD5e/Library/Generic/Item/GlintMany01_04_Regular_Yellow_200x200.webm` |

### dressing (cellar/storeroom) (49)

| piece | squares | px | kind | path |
|---|---|---|---|---|
| Wine_Rack_Wood_Dark_A_2x1 | 2x1 | 400x200 | still | `assets/fa-free/!Core_Settlements/Clutter/Glassware/Wine_Racks/Wine_Rack_Wood_Dark_A_2x1.webp` |
| Wine_Rack_Wood_Dark_B_2x1 | 2x1 | 400x200 | still | `assets/fa-free/!Core_Settlements/Clutter/Glassware/Wine_Racks/Wine_Rack_Wood_Dark_B_2x1.webp` |
| Weapon_Rack_Metal_Gray_A1_1x2 | 1x2 | 200x400 | still | `assets/fa-free/!Core_Settlements/Combat/Weapons/Weapon_Racks/Weapon_Rack_Metal_Gray_A1_1x2.webp` |
| Door_Mat_Rectangle_Brown_A1_2x1 | 2x1 | 400x200 | still | `assets/fa-free/!Core_Settlements/Decor/Rugs_and_Carpets/Mats/Door_Mats/Door_Mat_Rectangle_Brown_A1_2x1.webp` |
| Rug_Circle_Medium_DesignA_Red_A1_3x3 | 3x3 | 600x600 | still | `assets/fa-free/!Core_Settlements/Decor/Rugs_and_Carpets/Rugs/Circle/Circle_Medium/Rug_Circle_Medium_DesignA_Red_A1_3x3.webp` |
| Hanging_Sign_Stables_Horseshoe_Metal_Gray_A1_1x1 | 1x1 | 200x200 | still | `assets/fa-free/!Core_Settlements/Decor/Signs_and_Boards/Fancy_Signs/Hanging_Sign_Stables_Horseshoe_Metal_Gray_A1_1x1.webp` |
| Notice_Board_Wood_Ashen_A1_3x1 | 3x1 | 600x200 | still | `assets/fa-free/!Core_Settlements/Decor/Signs_and_Boards/Modular_Notice_Boards/Notice_Board_Wood_Ashen_A1_3x1.webp` |
| Barrel_Large_Wood_Dark_A_Top_3x3 | 3x3 | 600x600 | still | `assets/fa-free/!Core_Settlements/Decor/Storage/Barrels/Barrel_Large_Wood_Dark_A_Top_3x3.webp` |
| Barrel_Large_Wood_Light_A_Top_3x3 | 3x3 | 600x600 | still | `assets/fa-free/!Core_Settlements/Decor/Storage/Barrels/Barrel_Large_Wood_Light_A_Top_3x3.webp` |
| Barrel_Lid_Wood_Ashen_A1_1x1 | 1x1 | 200x200 | still | `assets/fa-free/!Core_Settlements/Decor/Storage/Barrels/Barrel_Lid_Wood_Ashen_A1_1x1.webp` |
| Crate_Wood_Ashen_A_1x1 | 1x1 | 200x200 | still | `assets/fa-free/!Core_Settlements/Decor/Storage/Boxes_and_Crates/Crates/Crate_Wood_Ashen_A_1x1.webp` |
| Crate_Wood_Dark_B_1x1 | 1x1 | 200x200 | still | `assets/fa-free/!Core_Settlements/Decor/Storage/Boxes_and_Crates/Crates/Crate_Wood_Dark_B_1x1.webp` |
| Crate_Wood_Light_A_1x1 | 1x1 | 200x200 | still | `assets/fa-free/!Core_Settlements/Decor/Storage/Boxes_and_Crates/Crates/Crate_Wood_Light_A_1x1.webp` |
| Bucket_Wood_Ashen_A1_1x1 | 1x1 | 200x200 | still | `assets/fa-free/!Core_Settlements/Decor/Storage/Buckets/Bucket_Wood_Ashen_A1_1x1.webp` |
| Sack_Black_A1_1x1 | 1x1 | 200x200 | still | `assets/fa-free/!Core_Settlements/Decor/Storage/Sacks/Sack_Black_A1_1x1.webp` |
| Sack_Black_E1_Food_1x1 | 1x1 | 200x200 | still | `assets/fa-free/!Core_Settlements/Decor/Storage/Sacks/Sack_Black_E1_Food_1x1.webp` |
| Bedroll_Brown_A_1x2 | 1x2 | 200x400 | still | `assets/fa-free/!Core_Settlements/Furniture/Bedding/Bedrolls_and_Sleeping_Bags/Bedrolls/Bedroll_Brown_A_1x2.webp` |
| Cupboard_Wood_Ashen_A1_2x1 | 2x1 | 400x200 | still | `assets/fa-free/!Core_Settlements/Furniture/Cupboards_and_Wardrobes/Cupboard_Wood_Ashen_A1_2x1.webp` |
| Bench_Wood_Ashen_A1_2x1 | 2x1 | 400x200 | still | `assets/fa-free/!Core_Settlements/Furniture/Seating/Benches/Bench_Wood_Ashen_A1_2x1.webp` |
| Bench_Wood_Dark_A1_2x1 | 2x1 | 400x200 | still | `assets/fa-free/!Core_Settlements/Furniture/Seating/Benches/Bench_Wood_Dark_A1_2x1.webp` |
| Shelf_Wood_Ashen_Filled_A1_2x1 | 2x1 | 400x200 | still | `assets/fa-free/!Core_Settlements/Furniture/Shelves/Filled/Shelf_Wood_Ashen_Filled_A1_2x1.webp` |
| Shelf_Wood_Ashen_Filled_A3_2x1 | 2x1 | 400x200 | still | `assets/fa-free/!Core_Settlements/Furniture/Shelves/Filled/Shelf_Wood_Ashen_Filled_A3_2x1.webp` |
| Shelf_Wood_Dark_Filled_A2_2x1 | 2x1 | 400x200 | still | `assets/fa-free/!Core_Settlements/Furniture/Shelves/Filled/Shelf_Wood_Dark_Filled_A2_2x1.webp` |
| Shelf_Wood_Dark_Filled_B1_3x1 | 3x1 | 600x200 | still | `assets/fa-free/!Core_Settlements/Furniture/Shelves/Filled/Shelf_Wood_Dark_Filled_B1_3x1.webp` |
| Bar_Flap_Wood_Dark_A1_2x1 | 2x1 | 400x200 | still | `assets/fa-free/!Core_Settlements/Furniture/Tables/Bars_and_Counters/Bar_Flap_Wood_Dark_A1_2x1.webp` |
| Bar_Wood_Dark_A1_5x1 | 5x1 | 1000x200 | still | `assets/fa-free/!Core_Settlements/Furniture/Tables/Bars_and_Counters/Bar_Wood_Dark_A1_5x1.webp` |
| Table_Misc_Wood_Ashen_A1_1x1 | 1x1 | 200x200 | still | `assets/fa-free/!Core_Settlements/Furniture/Tables/Misc_Tables/Table_Misc_Wood_Ashen_A1_1x1.webp` |
| Table_Rectangle_Damaged_Wood_Ashen_A1_2x1 | 2x1 | 400x200 | still | `assets/fa-free/!Core_Settlements/Furniture/Tables/Rectangle_Tables/Damaged/Table_Rectangle_Damaged_Wood_Ashen_A1_2x1.webp` |
| Table_Round_Damaged_Wood_Ashen_A1_2x2 | 2x2 | 400x400 | still | `assets/fa-free/!Core_Settlements/Furniture/Tables/Round_Tables/Damaged/Table_Round_Damaged_Wood_Ashen_A1_2x2.webp` |
| Hay_Bale_01_A1_2x1 | 2x1 | 400x200 | still | `assets/fa-free/!Core_Settlements/Natural_Decor/Hay/Hay_Bale_01_A1_2x1.webp` |
| Hay_Bale_01_A7_2x2 | 2x2 | 400x400 | still | `assets/fa-free/!Core_Settlements/Natural_Decor/Hay/Hay_Bale_01_A7_2x2.webp` |
| Hay_Pile_01_A1_3x2 | 3x2 | 600x400 | still | `assets/fa-free/!Core_Settlements/Natural_Decor/Hay/Hay_Pile_01_A1_3x2.webp` |
| Hay_Pile_01_D1_2x2 | 2x2 | 400x400 | still | `assets/fa-free/!Core_Settlements/Natural_Decor/Hay/Hay_Pile_01_D1_2x2.webp` |
| Fence_Wood_Ashen_A_Corner_In_E_3x3 | 3x3 | 600x600 | still | `assets/fa-free/!Core_Settlements/Structures/Building/Railings_and_Fences/Fence_Wood_A/Fence_Wood_Ashen_A_Corner_In_E_3x3.webp` |
| Fence_Wood_Ashen_A_Straight_A_1x3 | 1x3 | 200x600 | still | `assets/fa-free/!Core_Settlements/Structures/Building/Railings_and_Fences/Fence_Wood_A/Fence_Wood_Ashen_A_Straight_A_1x3.webp` |
| Chimney_Stone_Earthy_A_1x1 | 1x1 | 200x200 | still | `assets/fa-free/!Core_Settlements/Structures/Building/Roofs/Chimneys/Chimney_Stone_Earthy_A_1x1.webp` |
| Tarp_Awning_Cloth_Beige_Pattern_A_A2_2x3 | 2x3 | 400x600 | still | `assets/fa-free/!Core_Settlements/Structures/Shelters/Awnings/Awning_Cloths/Pattern_A/Tarp_Awning_Cloth_Beige_Pattern_A_A2_2x3.webp` |
| Tarp_Awning_Cloth_Red_Pattern_A_A2_2x3 | 2x3 | 400x600 | still | `assets/fa-free/!Core_Settlements/Structures/Shelters/Awnings/Awning_Cloths/Pattern_A/Tarp_Awning_Cloth_Red_Pattern_A_A2_2x3.webp` |
| Hay_A_01 |  | 1200x1200 | still | `assets/fa-free/!Core_Settlements/Textures/Hay/Hay_A_01.jpg` |
| Roof_Texture_Hay_01_A1 |  | 800x800 | still | `assets/fa-free/!Core_Settlements/Textures/Roof/Roof_Texture_Hay_01_A1.webp` |
| Roof_Texture_Slate_Black_A1 |  | 800x800 | still | `assets/fa-free/!Core_Settlements/Textures/Roof/Roof_Texture_Slate_Black_A1.webp` |
| Roof_Texture_Slate_Mossy_A1 |  | 800x800 | still | `assets/fa-free/!Core_Settlements/Textures/Roof/Roof_Texture_Slate_Mossy_A1.webp` |
| Roof_Texture_Tile_Brown_A1 |  | 800x800 | still | `assets/fa-free/!Core_Settlements/Textures/Roof/Roof_Texture_Tile_Brown_A1.webp` |
| Cobblestone_A_01 |  | 600x600 | still | `assets/fa-free/!Core_Settlements/Textures/Stone_Floors/Cobblestone_A_01.jpg` |
| Cobblestone_A_Dirt1 |  | 1800x1800 | still | `assets/fa-free/!Core_Settlements/Textures/Stone_Floors/Cobblestone_A_Dirt1.jpg` |
| Flat_Stone_Floor_A_01 |  | 600x600 | still | `assets/fa-free/!Core_Settlements/Textures/Stone_Floors/Flat_Stone_Floor_A_01.jpg` |
| Flat_Stone_Floor_A_Dirt |  | 1800x1800 | still | `assets/fa-free/!Core_Settlements/Textures/Stone_Floors/Flat_Stone_Floor_A_Dirt.jpg` |
| Wooden_Flooring_A_Dark |  | 1000x1000 | still | `assets/fa-free/!Core_Settlements/Textures/Wooden_Floors/Wooden_Flooring_A_Dark.jpg` |
| Wooden_Flooring_C_Ashen |  | 1000x1000 | still | `assets/fa-free/!Core_Settlements/Textures/Wooden_Floors/Wooden_Flooring_C_Ashen.jpg` |

## 4. Modules

Every installed module. None draws or generates caves or dungeons. `v14` from the module's own compatibility block.

| id | version | enabled in Malus | v14 | cave/dungeon relevance |
|---|---|---|---|---|
| 3d-to-iso | 0.5.0 | yes | verified 14 | Isometric helper - not a generator. |
| 3ds-atlas | 1.6.2 | yes | verified 14 |  |
| autoanimations | 8.0.6 | yes | verified 14 |  |
| calendaria | 1.4.10 | yes | verified 14 |  |
| chat-commander-wfrp4e | 1.0.0 | yes | allowed (verified 13.342) |  |
| combat-tracker-dock | 5.0.5 | yes | verified 14 |  |
| dice-so-nice | 6.4.5 | yes | verified 14.370 |  |
| did-you-hear-that | 1.1.2 | yes | verified 14 |  |
| fa-nexus | 0.6.2 | yes | verified 14 | Map-making hub (Forgotten Adventures). FREE tier: browse/place FA's free cloud library (141k assets; downloads each placed file to Data/fa-nexus/assets), scatter brush, drop shadows, Layer Manager, Flatten & Scene Export, Scene Groups, Prefabs. PRO tier only (Patreon, not unlocked here): texture painting, tile masking, Paths, Building tool (walls+doors+fill). No dungeon/cave generator. |
| find-the-culprit | 3.3.0 | yes | verified 14.360 |  |
| foundry-mcp-bridge | 0.8.6 | no | verified 14 |  |
| foundry-tube | 1.5.0 | yes | verified 14 |  |
| fxmaster | 8.4.2 | yes | verified 14 | Scene particle/filter effects (bats, rats, spiders, embers, fog, underwater) - no tiles. |
| global-progress-clocks | 1.3.3 | yes | verified 14 |  |
| isometric-perspective | 14.0.6 | yes | verified 14 | Isometric view mode - not a generator. |
| item-piles | 3.3.4 | yes | verified 14 |  |
| item-piles-wfrp4e | 1.0.1 | yes | allowed (verified 13) |  |
| JB2A_DnD5e | 0.9.4 | yes | verified 14 | Animated effects (free JB2A): braziers, campfires, flames, fog, smoke, lava spout, webs, water bubbles/splashes, traps, glints. Usable as animated tiles. |
| lib-wrapper | 1.13.5.1 | yes | verified 14 |  |
| malus-narrator | 1.0.0 | yes | verified 14 |  |
| monks-active-tiles | 14.01 | yes | verified 14 | Tile triggers (traps, doors, teleports between levels) - no art. |
| monks-bloodsplats | 14.01 | yes | verified 14 | Top-down bone, corpse, scorch and blood decals. |
| monks-common-display | 14.01 | yes | verified 14 |  |
| monks-enhanced-journal | 14.02 | yes | verified 14 | Journal backgrounds include granite/marble textures (tileable). |
| monks-little-details | 14.01 | yes | verified 14 |  |
| monks-sound-enhancements | 14.01 | yes | verified 14 |  |
| multi-token-edit | 3.3.9 | yes | verified 14.367 | Mass edit placeables (Baileywiki MATT-style bulk changes). |
| narrator-tools | 2.0.6 | yes | verified 14 |  |
| ninjos-foundry-mcp | 14.2611.1 | yes | verified 14 |  |
| pdf-pager | 14.1.0 | yes | verified 14.362 |  |
| polyglot | 2.10.4 | yes | verified 14 |  |
| quick-insert | 3.8.0 | yes | verified 14.369 |  |
| racooze-map-library | 1.2.50 | no | verified 14 | Racooze map browser; installed but NOT enabled in Malus. |
| racoozes-free-battlemaps | 1.2.0 | yes | verified 14 | Premade battle maps (64 scenes) incl. caves/lairs used by Scene Maker; no tile kit. |
| scene-transitions | 14.0.0 | yes | allowed (verified 13) |  |
| sequencer | 4.3.0 | yes | verified 14 | Effect player; ships fire flipbook, chain and rope sample sprites. |
| simple-weather | 2.3.0 | yes | verified 14.370 |  |
| smart-doors | 1.8.1 | yes | verified 14 | Door UX (locked-door sounds, synced doors) - no art. |
| socketlib | v1.1.4 | yes | verified 14 |  |
| tagger | 1.6.0 | yes | verified 14 | Tags on placeables (useful for finding generated pieces). |
| theatre | v3.4.2 | yes | verified 14 |  |
| token-action-hud-core | 2.1.2 | yes | verified 14.368 |  |
| token-action-hud-wfrp4e | 3.3.0 | yes | verified 14.360 |  |
| tokenmagic | 0.8.4 | yes | verified 14.363 | Shader FX; grey noise/wave maps usable as blend masks. |
| warhammer-lib | 3.5.1 | yes | verified 14 |  |
| wfrp4e-core | 8.0.1 | yes | verified 14 |  |
| wfrp4e-dwarfs | 7.2.0 | yes | verified 14 |  |
| wfrp4e-eis | 7.3.0 | yes | verified 14 |  |
| wfrp4e-eis-maps | 14.0.0 | yes | verified 14 | Premade fan maps (71 scenes) incl. sewers, crypt, cult temple; no tile kit. |
| wfrp4e-generators | 2.2.0 | yes | verified 14 |  |
| wfrp4e-gm-toolkit | v9.2.0 | yes | verified 14.363 |  |
| wfrp4e-middenheim | 7.2.0 | yes | verified 14 |  |
| wfrp4e-night-vision | 1.3.2 | yes | verified 14 | Night Vision/Dark Vision vision modes for WFRP4e tokens (matters for dark caves). |
| wfrp4e-pursuits | 1.0.1 | yes | verified 14 |  |
| wfrp4e-tribes | 7.2.0 | yes | verified 14 |  |
| wfrp4e-up-in-arms | 7.2.0 | yes | verified 14 |  |
| wfrp4e-wom | 8.0.0 | yes | verified 14 |  |
| _chatcommands | 2.0.6 | yes | verified 14.360 |  |

FA Nexus detail: installed: True; version: 0.6.2; enabled_in_malus: True; tier_unlocked: free only (no Patreon auth on the Claude login); cloud_download_dir_assets: fa-nexus/assets (empty now); local_catalog_cache_on_claude_login: empty (IndexedDB fa-nexus-cloud-assets-v2 has 0 rows); how_fa_free_got_here: Malus DM/foundry/fa-fetch-tutorial.py downloaded 71 named free files from FA's public bucket for the Brennerhof tutorial.

## 5. Ready-made underground maps (Scene Maker catalogue)

| id | title | source pack |
|---|---|---|
| old-monastery | Old monastery | wfrp4e-eis-maps.ennemy-in-shadows-maps |
| crypt | Crypt with tombs | wfrp4e-eis-maps.ennemy-in-shadows-maps |
| sewers | Sewer tunnels | wfrp4e-eis-maps.ennemy-in-shadows-maps |
| canal-tavern | Canal-side tavern | wfrp4e-eis-maps.ennemy-in-shadows-maps |
| cult-temple | Underground cult temple | wfrp4e-eis-maps.ennemy-in-shadows-maps |
| hill-cave | Cave in a hillside | racoozes-free-battlemaps.racoozes-free-battlemaps |
| beast-lair | Beast lair by a rock face | racoozes-free-battlemaps.racoozes-free-battlemaps |
| spider-den | Rocky hollow at the forest edge | racoozes-free-battlemaps.racoozes-free-battlemaps |
| cave-mouth | Cave mouth by the forest | racoozes-free-battlemaps.racoozes-free-battlemaps |
| twin-caves | Two-chamber cave above the woods | racoozes-free-battlemaps.racoozes-free-battlemaps |

(Taverns and shops with a cellar tag are left out; they are in `survey.json`.)

## 6. Foundry core place icons (for pins, not top-down)

`core:icons/environment/...`: bug-worm-spiked, archer, graveyard-tombstone-night, graveyard, lighthouse-rock-blue, lighthouse-rock-red, mine-cart-rocks-red, quarry, sewer-entrance, stone-stairs, cage-grey-steel, cage-simple-wood, cage-steel, cage-wooden-yellow, grate-chainlink, grate-steel, metal-spikes, spike-skull-white-brown, spiked-wall, trap-jaw-green, trap-jaw-steel, trap-jaw-tan, minecart-coal, altar-hidden, arch-stone, cave-entrance-dwarven-hill, cave-entrance-island, cave-entrance-mountain-blue, cave-entrance-mountain, cave-entrance-rocky, cave-entrance-vulcano, cave-entrance, mine-exterior-entrance, mine-interior-dungeon-door, portal, statue-hound-horned, terrain-rocks-brown, terrain-rocky-ground, terrain-stone-stalagtite, tomb-entrance, wall-ruins.

## 7. Probe 1: a cave picture made by code

Throwaway script macro "SM probe (throwaway)" (deleted after), run once on the Claude login (CDP) and once through the bridge's `execute-macro`.

Steps and APIs:

- OffscreenCanvas(4000, 3000) + getContext('2d') (falls back to document.createElement('canvas'))
- Path2D (moveTo/lineTo/closePath per loop), ctx.clip(path, 'evenodd')
- new Image() + foundry.utils.getRoute(path) to load the texture; ctx.createPattern(img, 'repeat') + pattern.setTransform(new DOMMatrix().scale(0.5))
- ctx.shadowColor/shadowBlur + ctx.stroke(path) inside the clip for the soft dark edge; a 5 px rim stroke outside
- OffscreenCanvas.convertToBlob({type: 'image/webp', quality: 0.82}) (canvas.toBlob(cb, 'image/webp', 0.82) on the fallback)
- foundry.applications.apps.FilePicker.implementation.createDirectory('data', dir, {}) then .upload('data', dir, new File([blob], name, {type: 'image/webp'}), {}, {notify: false})
- Scene.create({... levels: [{name: 'Ground', background: {src, color}}]}) (v14: the background lives on the level, scene.background.src stays null)

| step | Claude login (headless Edge) | bridge execute-macro (Gamemaster window) |
|---|---|---|
| shape: field + marching squares on a 401x301 grid | 190 ms | 215 ms |
| simplify (Douglas-Peucker) | 2 ms | 2 ms |
| load floor texture | 12 ms | 7 ms |
| draw calls (deferred) | 2 ms | 6 ms |
| rasterise + encode webp | 1012 ms | 904 ms |
| upload (FilePicker) | 12 ms | 6 ms |
| total | 1229 ms | 1140 ms |

- File: `worlds/malus/scene-maker/probe/probe-cave.webp`, 415,052 bytes, 4000x3000 webp (q 0.82). The bridge run wrote an identical `probe-cave-bridge.webp` next to it.
- Bridge: Gamemaster (user i8fawvtZExmAeyYy) = Dustin's Foundry desktop app (Electron, Chrome), NOT the headless Claude login. A canvas export works there. Anything the Scene Maker does through `execute-macro` therefore runs in Dustin's own window.
- Walls: outer loop 145 + inner rock island 77; marching squares on a 10 px grid, Douglas-Peucker until < 300. Scene steps: scene 178 ms, 222 walls 89 ms, actor 20 ms (`{skipItems: true}` avoids WFRP4e's Add Basic Skills dialog), token 40 ms.
- Scene: 4000x3000, padding 0, gridless 100 px = 2 yd, tokenVision true, darkness 1, global light off, fog exploration off. Token: 1x1, sight basic range 0, light bright 5 / dim 12 yd, torch animation, actor ownership: Dustin (Player) OBSERVER.
- What was seen: GM (Claude login, CDP screenshot): whole cave dim, lit chamber round the token, walls trace the edge. Player (test login 'Dustin (Player)', headless Edge): only the torch-lit chamber, light stopped by the walls, the rest black. get-scene-image used the composed path (background only) because the Gamemaster window was on another scene.
- Pictures: `probe1-gm-get-scene-image.jpg` (bridge get-scene-image, composed), `probe1-gm-claude-login-lit.jpg` and `probe1-gm-claude-login-walls.jpg` (GM canvas with lighting; walls layer), `probe1-player-view.jpg` (player login).

## 8. Probe 2: bulk walls and tiles, textured drawing

- 300 walls, one `createEmbeddedDocuments` call: 260 ms (drawn on the Claude canvas by 261 ms).
- 60 FA tiles, one call: 168 ms; all textures showing by 258 ms.
- Polygon Drawing with texture fill: created in 235 ms. fillType PATTERN (2) + texture path; visible to the player login; drawn UNDER the token (drawing sortLayer 600, token 700, both elevation 0). The texture is drawn at its own pixel size: a Drawing has no texture scale, so a FA 200-px-a-square texture comes out twice too big on a 100-px map unless a pre-scaled copy is used.
- Deleting both test scenes (522 walls, 60 tiles, 1 drawing, 2 tokens): 308 ms.
- Gotcha: Scene.create backgroundColor is ignored in v14: the level's background.color (#999999 default) shows. Set levels[0].background.color.
- Pictures: `probe2-gm-overview.jpg`, `probe2-player-overview.jpg`, `probe2-player-drawing-under-token.jpg`.

## 9. Left behind and cleaned up

- Left in place: `worlds/malus/scene-maker/probe/probe-cave.webp`; `worlds/malus/scene-maker/probe/probe-cave-bridge.webp`; `worlds/malus/assets/scenes/thumb-ZrxjAB4R-KJLm38YPmBPnA.webp (thumbnail Foundry made for the probe scene; now unused)`.
- Deleted: both '(SM test)' scenes with their walls, tiles, drawing and tokens; the throwaway actor 'Probe torchbearer (SM test)'; the throwaway macro 'SM probe (throwaway)'. Test player login closed.
- The Claude login is back on the scene it was viewing (Tutorial 1: Brennerhof market). Dustin's Gamemaster window was not reloaded; it ran the bridge's copy of the probe macro once (about 1 s).

## Files

- `results/dungeon-survey/survey.md` (this), `survey.json` (everything, incl. probe results), `contact-sheets.json`.
- `shots/dungeon-survey/`: `textures-1.jpg` (576 KB), `textures-2.jpg` (60 KB), `pieces-structure.jpg` (385 KB), `pieces-crypt.jpg` (329 KB), `pieces-light-fx-1.jpg` (412 KB), `pieces-light-fx-2.jpg` (205 KB), `pieces-dressing-1.jpg` (433 KB), `pieces-dressing-2.jpg` (51 KB), `pins-core-icons.jpg` (249 KB), plus the probe pictures above.
