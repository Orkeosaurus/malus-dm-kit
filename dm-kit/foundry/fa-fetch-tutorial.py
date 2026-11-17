"""Downloads the Forgotten Adventures free assets the Brennerhof tutorial uses into
Data\\assets\\fa-free\\ (same folder structure FA Nexus uses for its cloud downloads).
Free FA content, personal use. Source list = ASSETS below (FA cloud paths, no extension).
"""
import os, sys, urllib.parse, urllib.request

BASE = "https://r2-public.forgotten-adventures.net/assets/free_assets/"
OUT = os.path.expandvars(r"%LOCALAPPDATA%\FoundryVTT\Data\assets\fa-free")
C = "!Core_Settlements/"
ASSETS = [
    C + "Textures/Stone_Floors/Cobblestone_A_Dirt1",
    C + "Textures/Stone_Floors/Cobblestone_A_01",
    C + "Textures/Stone_Floors/Flat_Stone_Floor_A_Dirt",
    C + "Textures/Stone_Floors/Flat_Stone_Floor_A_01",
    C + "Textures/Roof/Roof_Texture_Tile_Brown_A1",
    C + "Textures/Roof/Roof_Texture_Slate_Black_A1",
    C + "Textures/Roof/Roof_Texture_Hay_01_A1",
    C + "Textures/Roof/Roof_Texture_Slate_Mossy_A1",
    C + "Structures/Water_Structures/Wells/Well_Stone_Earthy_A_2x2",
    C + "Structures/Shelters/Awnings/Awning_Cloths/Pattern_A/Tarp_Awning_Cloth_Red_Pattern_A_A2_2x3",
    C + "Structures/Shelters/Awnings/Awning_Cloths/Pattern_A/Tarp_Awning_Cloth_Beige_Pattern_A_A2_2x3",
    C + "Decor/Storage/Barrels/Barrel_Large_Wood_Light_A_Top_3x3",
    C + "Decor/Storage/Barrels/Barrel_Large_Wood_Dark_A_Top_3x3",
    C + "Decor/Storage/Barrels/Barrel_Lid_Wood_Ashen_A1_1x1",
    C + "Decor/Storage/Boxes_and_Crates/Crates/Crate_Wood_Ashen_A_1x1",
    C + "Decor/Storage/Boxes_and_Crates/Crates/Crate_Wood_Dark_B_1x1",
    C + "Decor/Storage/Boxes_and_Crates/Crates/Crate_Wood_Light_A_1x1",
    C + "Decor/Storage/Sacks/Sack_Black_E1_Food_1x1",
    C + "Decor/Storage/Sacks/Sack_Black_A1_1x1",
    C + "Vehicles/Carts_and_Wagons/Filled/Cart_Wood_Ashen_Filled_A1_2x3",
    C + "Clutter/Glassware/Wine_Racks/Wine_Rack_Wood_Dark_A_2x1",
    C + "Clutter/Glassware/Wine_Racks/Wine_Rack_Wood_Dark_B_2x1",
    C + "Structures/Building/Stairs_and_Ladders/Stairs_Stone/Stairs_Stone_Earthy_A_1x3",
    C + "Structures/Building/Grates/Floor_Grate_Circle_Metal_Black_C1_3x3",
    C + "Decor/Signs_and_Boards/Modular_Notice_Boards/Notice_Board_Wood_Ashen_A1_3x1",
    C + "Structures/Building/Railings_and_Fences/Fence_Wood_A/Fence_Wood_Ashen_A_Corner_In_E_3x3",
    C + "Structures/Rubble/Rubble_Pieces/Brick/Rubble_Brick_Stone_Earthy_A1_1x1",
    C + "Structures/Rubble/Rubble_Pieces/Brick/Rubble_Brick_Stone_Earthy_A10_1x1",
    C + "Structures/Rubble/Rubble_Pieces/Brick/Rubble_Brick_Stone_Earthy_A12_1x1",
    C + "Furniture/Tables/Misc_Tables/Table_Misc_Wood_Ashen_A1_1x1",
    C + "Furniture/Shelves/Filled/Shelf_Wood_Ashen_Filled_A1_2x1",
    C + "Furniture/Shelves/Filled/Shelf_Wood_Ashen_Filled_A3_2x1",
    C + "Lightsources/Lanterns/Fallen/Lantern_Fallen_Metal_Brass_A1_1x1",
    C + "Natural_Decor/Hay/Hay_Bale_01_A1_2x1",
    C + "Structures/Building/Roofs/Chimneys/Chimney_Stone_Earthy_A_1x1",
    # interiors (chandlery, watch house, inn)
    C + "Textures/Wooden_Floors/Wooden_Flooring_A_Dark",
    C + "Textures/Wooden_Floors/Wooden_Flooring_C_Ashen",
    C + "Structures/Building/Walls_and_Curbs/Wall_PlasterWood_A/Wall_PlasterWood_Ashen_A1_Straight_A_3x1",
    C + "Structures/Building/Walls_and_Curbs/Wall_PlasterWood_A/Wall_PlasterWood_Ashen_A1_Straight_B_2x1",
    C + "Structures/Building/Walls_and_Curbs/Wall_PlasterWood_A/Wall_PlasterWood_Ashen_A1_Corner_In_A_1x1",
    C + "Furniture/Tables/Bars_and_Counters/Bar_Wood_Dark_A1_5x1",
    C + "Furniture/Tables/Bars_and_Counters/Bar_Flap_Wood_Dark_A1_2x1",
    C + "Furniture/Shelves/Filled/Shelf_Wood_Dark_Filled_B1_3x1",
    C + "Furniture/Shelves/Filled/Shelf_Wood_Dark_Filled_A2_2x1",
    C + "Furniture/Seating/Benches/Bench_Wood_Dark_A1_2x1",
    C + "Furniture/Seating/Benches/Bench_Wood_Ashen_A1_2x1",
    C + "Furniture/Tables/Round_Tables/Damaged/Table_Round_Damaged_Wood_Ashen_A1_2x2",
    C + "Furniture/Tables/Rectangle_Tables/Damaged/Table_Rectangle_Damaged_Wood_Ashen_A1_2x1",
    C + "Furniture/Cupboards_and_Wardrobes/Cupboard_Wood_Ashen_A1_2x1",
    C + "Furniture/Bedding/Bedrolls_and_Sleeping_Bags/Bedrolls/Bedroll_Brown_A_1x2",
    C + "Structures/Building/Fireplaces/Arranged_Fireplaces/Fireplace_Filled_A1_1x2",
    C + "Lightsources/Candles/Arranged_Candles/Candles_Yellow_Arranged_A1_1x1",
    C + "Lightsources/Candles/Arranged_Candles/Candles_Red_Arranged_A1_1x1",
    C + "Decor/Rugs_and_Carpets/Rugs/Circle/Circle_Medium/Rug_Circle_Medium_DesignA_Red_A1_3x3",
    C + "Decor/Rugs_and_Carpets/Mats/Door_Mats/Door_Mat_Rectangle_Brown_A1_2x1",
    C + "Combat/Weapons/Weapon_Racks/Weapon_Rack_Metal_Gray_A1_1x2",
    C + "Structures/Building/Cells/Broken/Floor_Cell_Broken_Stone_Earthy_Metal_Gray_A1_2x2",
    # stables
    C + "Textures/Hay/Hay_A_01",
    C + "Workplace_Equipment/Farming/Husbandry/Troughs/Trough_Wood_Ashen_Water_A_2x1",
    C + "Workplace_Equipment/Farming/Husbandry/Troughs/Trough_Wood_Dark_Grain_A_2x1",
    C + "Natural_Decor/Hay/Hay_Pile_01_A1_3x2",
    C + "Natural_Decor/Hay/Hay_Pile_01_D1_2x2",
    C + "Natural_Decor/Hay/Hay_Bale_01_A7_2x2",
    C + "Structures/Building/Railings_and_Fences/Fence_Wood_A/Fence_Wood_Ashen_A_Straight_A_1x3",
    C + "Decor/Storage/Buckets/Bucket_Wood_Ashen_A1_1x1",
    C + "Decor/Signs_and_Boards/Fancy_Signs/Hanging_Sign_Stables_Horseshoe_Metal_Gray_A1_1x1",
]
ok = 0
for p in ASSETS:
    # FA ships most assets as webp, floor textures as jpg (roof textures are webp)
    for ext in (".webp", ".jpg"):
        dest = os.path.join(OUT, *p.split("/")) + ext
        if os.path.exists(dest) and os.path.getsize(dest) > 0:
            ok += 1
            break
        try:
            os.makedirs(os.path.dirname(dest), exist_ok=True)
            req = urllib.request.Request(BASE + urllib.parse.quote(p) + ext, headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(req, timeout=60) as r:
                open(dest, "wb").write(r.read())
            ok += 1
            break
        except Exception:
            continue
    else:
        print("FAILED", p)
print(f"{ok}/{len(ASSETS)} assets in {OUT}")
