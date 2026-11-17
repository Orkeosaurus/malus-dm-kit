// Dresses the Brennerhof tutorial scenes with Forgotten Adventures' free mapmaking assets
// (downloaded by fa-fetch-tutorial.py into Data/assets/fa-free, the FA Nexus library),
// placed as Foundry Tiles, plus Drawings only for outlines and labels. Dustin's rule
// (2026-11-15): build maps inside Foundry from real assets, no generated map images.
// Defines window.malusDressTutorial(scene, kind), kind = "market" | "cellar".
// Scale: 100 px = one FA grid square (2 yards). Layout matches walls.json.
window.malusDressTutorial = async (scene, kind) => {
  if (!window.malusMapKit) eval(await (await fetch("worlds/malus/maps/tutorial-v3/map-kit.js?" + Date.now())).text());
  const levelId = scene.initialLevel?.id ?? scene.levels?.contents?.[0]?.id;
  const L = (o) => (levelId ? { ...o, level: levelId } : o);
  const FA = "assets/fa-free/!Core_Settlements/";
  const A = {
    cobble: FA + "Textures/Stone_Floors/Cobblestone_A_Dirt1.jpg",
    cobbleClean: FA + "Textures/Stone_Floors/Cobblestone_A_01.jpg",
    flagDirt: FA + "Textures/Stone_Floors/Flat_Stone_Floor_A_Dirt.jpg",
    flag: FA + "Textures/Stone_Floors/Flat_Stone_Floor_A_01.jpg",
    roofTile: FA + "Textures/Roof/Roof_Texture_Tile_Brown_A1.webp",
    roofSlate: FA + "Textures/Roof/Roof_Texture_Slate_Black_A1.webp",
    roofHay: FA + "Textures/Roof/Roof_Texture_Hay_01_A1.webp",
    roofMoss: FA + "Textures/Roof/Roof_Texture_Slate_Mossy_A1.webp",
    chimney: FA + "Structures/Building/Roofs/Chimneys/Chimney_Stone_Earthy_A_1x1.webp",
    well: FA + "Structures/Water_Structures/Wells/Well_Stone_Earthy_A_2x2.webp",
    awningRed: FA + "Structures/Shelters/Awnings/Awning_Cloths/Pattern_A/Tarp_Awning_Cloth_Red_Pattern_A_A2_2x3.webp",
    awningBeige: FA + "Structures/Shelters/Awnings/Awning_Cloths/Pattern_A/Tarp_Awning_Cloth_Beige_Pattern_A_A2_2x3.webp",
    barrelL: FA + "Decor/Storage/Barrels/Barrel_Large_Wood_Light_A_Top_3x3.webp",
    barrelD: FA + "Decor/Storage/Barrels/Barrel_Large_Wood_Dark_A_Top_3x3.webp",
    barrelLid: FA + "Decor/Storage/Barrels/Barrel_Lid_Wood_Ashen_A1_1x1.webp",
    crateA: FA + "Decor/Storage/Boxes_and_Crates/Crates/Crate_Wood_Ashen_A_1x1.webp",
    crateB: FA + "Decor/Storage/Boxes_and_Crates/Crates/Crate_Wood_Dark_B_1x1.webp",
    crateC: FA + "Decor/Storage/Boxes_and_Crates/Crates/Crate_Wood_Light_A_1x1.webp",
    sackFood: FA + "Decor/Storage/Sacks/Sack_Black_E1_Food_1x1.webp",
    sack: FA + "Decor/Storage/Sacks/Sack_Black_A1_1x1.webp",
    cart: FA + "Vehicles/Carts_and_Wagons/Filled/Cart_Wood_Ashen_Filled_A1_2x3.webp",
    wineA: FA + "Clutter/Glassware/Wine_Racks/Wine_Rack_Wood_Dark_A_2x1.webp",
    wineB: FA + "Clutter/Glassware/Wine_Racks/Wine_Rack_Wood_Dark_B_2x1.webp",
    stairs: FA + "Structures/Building/Stairs_and_Ladders/Stairs_Stone/Stairs_Stone_Earthy_A_1x3.webp",
    grate: FA + "Structures/Building/Grates/Floor_Grate_Circle_Metal_Black_C1_3x3.webp",
    notice: FA + "Decor/Signs_and_Boards/Modular_Notice_Boards/Notice_Board_Wood_Ashen_A1_3x1.webp",
    fence: FA + "Structures/Building/Railings_and_Fences/Fence_Wood_A/Fence_Wood_Ashen_A_Corner_In_E_3x3.webp",
    rubble: [1, 10, 12].map((n) => FA + `Structures/Rubble/Rubble_Pieces/Brick/Rubble_Brick_Stone_Earthy_A${n}_1x1.webp`),
    table: FA + "Furniture/Tables/Misc_Tables/Table_Misc_Wood_Ashen_A1_1x1.webp",
    shelfA: FA + "Furniture/Shelves/Filled/Shelf_Wood_Ashen_Filled_A1_2x1.webp",
    shelfB: FA + "Furniture/Shelves/Filled/Shelf_Wood_Ashen_Filled_A3_2x1.webp",
    lantern: FA + "Lightsources/Lanterns/Fallen/Lantern_Fallen_Metal_Brass_A1_1x1.webp",
    hay: FA + "Natural_Decor/Hay/Hay_Bale_01_A1_2x1.webp",
    // interiors
    floorDark: FA + "Textures/Wooden_Floors/Wooden_Flooring_A_Dark.jpg",
    floorAsh: FA + "Textures/Wooden_Floors/Wooden_Flooring_C_Ashen.jpg",
    wall3: FA + "Structures/Building/Walls_and_Curbs/Wall_PlasterWood_A/Wall_PlasterWood_Ashen_A1_Straight_A_3x1.webp",
    wall2: FA + "Structures/Building/Walls_and_Curbs/Wall_PlasterWood_A/Wall_PlasterWood_Ashen_A1_Straight_B_2x1.webp",
    corner: FA + "Structures/Building/Walls_and_Curbs/Wall_PlasterWood_A/Wall_PlasterWood_Ashen_A1_Corner_In_A_1x1.webp",
    bar: FA + "Furniture/Tables/Bars_and_Counters/Bar_Wood_Dark_A1_5x1.webp",
    barFlap: FA + "Furniture/Tables/Bars_and_Counters/Bar_Flap_Wood_Dark_A1_2x1.webp",
    shelf3: FA + "Furniture/Shelves/Filled/Shelf_Wood_Dark_Filled_B1_3x1.webp",
    shelf2: FA + "Furniture/Shelves/Filled/Shelf_Wood_Dark_Filled_A2_2x1.webp",
    benchD: FA + "Furniture/Seating/Benches/Bench_Wood_Dark_A1_2x1.webp",
    benchA: FA + "Furniture/Seating/Benches/Bench_Wood_Ashen_A1_2x1.webp",
    tableRound: FA + "Furniture/Tables/Round_Tables/Damaged/Table_Round_Damaged_Wood_Ashen_A1_2x2.webp",
    tableRect: FA + "Furniture/Tables/Rectangle_Tables/Damaged/Table_Rectangle_Damaged_Wood_Ashen_A1_2x1.webp",
    cupboard: FA + "Furniture/Cupboards_and_Wardrobes/Cupboard_Wood_Ashen_A1_2x1.webp",
    bedroll: FA + "Furniture/Bedding/Bedrolls_and_Sleeping_Bags/Bedrolls/Bedroll_Brown_A_1x2.webp",
    fireplace: FA + "Structures/Building/Fireplaces/Arranged_Fireplaces/Fireplace_Filled_A1_1x2.webp",
    candlesY: FA + "Lightsources/Candles/Arranged_Candles/Candles_Yellow_Arranged_A1_1x1.webp",
    candlesR: FA + "Lightsources/Candles/Arranged_Candles/Candles_Red_Arranged_A1_1x1.webp",
    rug: FA + "Decor/Rugs_and_Carpets/Rugs/Circle/Circle_Medium/Rug_Circle_Medium_DesignA_Red_A1_3x3.webp",
    mat: FA + "Decor/Rugs_and_Carpets/Mats/Door_Mats/Door_Mat_Rectangle_Brown_A1_2x1.webp",
    weaponRack: FA + "Combat/Weapons/Weapon_Racks/Weapon_Rack_Metal_Gray_A1_1x2.webp",
    cell: FA + "Structures/Building/Cells/Broken/Floor_Cell_Broken_Stone_Earthy_Metal_Gray_A1_2x2.webp",
    hayFloor: FA + "Textures/Hay/Hay_A_01.jpg",
    troughW: FA + "Workplace_Equipment/Farming/Husbandry/Troughs/Trough_Wood_Ashen_Water_A_2x1.webp",
    troughG: FA + "Workplace_Equipment/Farming/Husbandry/Troughs/Trough_Wood_Dark_Grain_A_2x1.webp",
    hayPile: FA + "Natural_Decor/Hay/Hay_Pile_01_A1_3x2.webp",
    hayPile2: FA + "Natural_Decor/Hay/Hay_Pile_01_D1_2x2.webp",
    hayBale2: FA + "Natural_Decor/Hay/Hay_Bale_01_A7_2x2.webp",
    fence3: FA + "Structures/Building/Railings_and_Fences/Fence_Wood_A/Fence_Wood_Ashen_A_Straight_A_1x3.webp",
    bucket: FA + "Decor/Storage/Buckets/Bucket_Wood_Ashen_A1_1x1.webp",
    stableSign: FA + "Decor/Signs_and_Boards/Fancy_Signs/Hanging_Sign_Stables_Horseshoe_Metal_Gray_A1_1x1.webp",
  };
  const tiles = [], drawings = [];
  let sort = 0;
  // a prop centred at (x, y), w x h px; layers by placement order.
  // NOTE Foundry v14: a Tile's x/y is its CENTRE (texture anchor 0.5), not its top-left corner.
  const tile = (src, x, y, w, h = w, rot = 0) =>
    tiles.push(L({ texture: { src }, x, y, width: w, height: h, rotation: rot, sort: sort++, locked: true }));
  // cover a rectangle with a seamless texture, square cells of about `cell` px
  const fill = (src, x0, y0, x1, y1, cell) => {
    const nx = Math.max(1, Math.round((x1 - x0) / cell)), ny = Math.max(1, Math.round((y1 - y0) / cell));
    const w = (x1 - x0) / nx, h = (y1 - y0) / ny;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++)
      tiles.push(L({ texture: { src }, x: x0 + i * w + w / 2, y: y0 + j * h + h / 2, width: w + 1, height: h + 1, sort: sort++, locked: true }));
  };
  // outline + label (no fill) so buildings and rooms read clearly
  const outline = (x0, y0, x1, y1, label, o = {}) => drawings.push(L({
    shape: { type: "r", width: x1 - x0, height: y1 - y0 }, x: x0, y: y0,
    fillType: CONST.DRAWING_FILL_TYPES.NONE, strokeWidth: o.stroke ?? 8, strokeColor: o.color ?? "#1a120c", strokeAlpha: 0.95,
    text: label ?? "", fontSize: o.fontSize ?? 30, textColor: "#f6ead0", textAlpha: 0.95, fontFamily: "Signika", locked: true
  }));
  const label = (x, y, text, size = 24) => drawings.push(L({
    shape: { type: "r", width: 260, height: 40 }, x: x - 130, y: y - 20, fillType: CONST.DRAWING_FILL_TYPES.NONE,
    strokeWidth: 0, text, fontSize: size, textColor: "#f6ead0", textAlpha: 0.95, fontFamily: "Signika", locked: true
  }));

  // Every building, room and feature is described once here (MAP-CONVENTIONS.md); nameplates and
  // the build macro's map pins are computed from these footprints by map-kit.js.
  const features = {};
  const feature = (name, rect, door, plate = name) => { features[name] = { rect, door, plate }; };

  if (kind === "market") {
    await scene.update({ backgroundColor: "#3b3226" });
    fill(A.cobble, 0, 0, 2400, 1600, 900);                       // the whole village floor: dirty cobbles
    fill(A.cobbleClean, 900, 560, 1460, 960, 300);               // cleaner paving round the well
    const houses = [   // x0, y0, x1, y1, roof, name, chimney?, door [side, pos]
      [0, 0, 560, 300, A.roofTile, "Cooper's house", true, ["s", 300]], [620, 0, 1060, 280, A.roofHay, "Baker", true, ["s", 840]],
      [1120, 0, 1700, 360, A.roofSlate, "Hedda's Chandlery", true, ["s", 1410]], [1760, 0, 2400, 260, A.roofTile, "Houses (north)", false, ["s", 2080]],
      [0, 420, 330, 980, A.roofMoss, "Watch house", false, ["e", 700]], [0, 1180, 640, 1600, A.roofHay, "Houses (south-west)", true, ["n", 320]],
      [820, 1240, 1380, 1600, A.roofTile, "Houses (south)", false, ["n", 1100]], [1560, 1200, 2400, 1600, A.roofSlate, "The Drowned Goose", true, ["n", 1800]],
      [2060, 420, 2400, 1000, A.roofHay, "Stables", false, ["w", 700]]];
    for (const [x0, y0, x1, y1, , name, , door] of houses) feature(name, [x0, y0, x1, y1], door, name.replace(/ \(.*\)$/, ""));
    // outdoor features: the "door" side points to where people walk up to them
    feature("The well", [1080, 660, 1280, 860], ["s", null]);
    feature("Notice board", [350, 520, 590, 600], ["s", null], null);
    feature("Market stalls", [1500, 440, 1950, 980], ["s", null], null);
    feature("The lanes", [640, 1180, 820, 1600], ["n", null], null);
    feature("Cellar hatch", [1890, 420, 2000, 500], ["s", null], null);
    feature("Pig pen", [1840, 1000, 2090, 1170], ["s", null]);
    // Three buildings get a furnished interior under a roof that fades out when a token is inside.
    // walls of a building as FA plaster-and-timber segments along its outline; `gaps` = door/window
    // openings [side, from, to] in px, matching walls.json
    const walls = (x0, y0, x1, y1, gaps) => {
      const run = (side, a0, a1, fixed) => {
        const cuts = gaps.filter((g) => g[0] === side).map((g) => [g[1], g[2]]).sort((p, q) => p[0] - q[0]);
        let cur = a0;
        const seg = (s0, s1) => {
          for (let p = s0; p < s1 - 10; p += 300) {
            const len = Math.min(300, s1 - p);
            const src = len > 250 ? A.wall3 : A.wall2, w = len > 250 ? 300 : 200;
            const mid = p + len / 2;
            if (side === "n" || side === "s") tile(src, mid, fixed, Math.min(w, len + 20), 100);
            else tile(src, fixed, mid, Math.min(w, len + 20), 100, 90);
          }
        };
        for (const [c0, c1] of cuts) { seg(cur, c0); cur = c1; }
        seg(cur, a1);
      };
      run("n", x0, x1, y0); run("s", x0, x1, y1); run("w", y0, y1, x0); run("e", y0, y1, x1);
    };
    const interiors = {
      "Hedda's Chandlery": () => {   // 1120..1700 x 0..360, door south at 1360-1460
        fill(A.floorDark, 1120, 0, 1700, 360, 300);
        tile(A.shelf3, 1270, 50, 300, 100); tile(A.shelf3, 1570, 50, 300, 100);
        tile(A.shelf2, 1160, 170, 200, 100, 90); tile(A.cupboard, 1660, 170, 200, 100, 270);
        tile(A.bar, 1410, 200, 500, 100); tile(A.candlesY, 1300, 200, 70); tile(A.candlesR, 1520, 200, 70);
        tile(A.barrelD, 1210, 300, 90); tile(A.crateB, 1620, 300, 90); tile(A.sackFood, 1560, 310, 80);
        tile(A.mat, 1410, 330, 160, 80);
        walls(1120, 0, 1700, 360, [["s", 1360, 1460], ["s", 1180, 1260], ["s", 1560, 1640]]);
      },
      "Watch house": () => {          // 0..330 x 420..980, door east at 650-750
        fill(A.floorAsh, 0, 420, 330, 980, 280);
        tile(A.cell, 110, 870, 200);                                  // the lock-up
        tile(A.tableRect, 160, 600, 200, 100, 90); tile(A.benchA, 70, 600, 200, 100, 90);
        tile(A.weaponRack, 280, 500, 100, 200); tile(A.fireplace, 40, 480, 100, 200);
        tile(A.bedroll, 270, 880, 100, 200); tile(A.candlesY, 200, 520, 60);
        walls(0, 420, 330, 980, [["e", 650, 750], ["e", 480, 560], ["e", 840, 920]]);
      },
      "The Drowned Goose (inn)": () => {   // 1560..2400 x 1200..1600, door north at 1750-1850
        fill(A.floorAsh, 1560, 1200, 2400, 1600, 400);
        tile(A.bar, 2150, 1300, 500, 100); tile(A.barFlap, 2350, 1360, 200, 100, 90);
        tile(A.barrelL, 2340, 1250, 90); tile(A.barrelD, 2340, 1520, 90);
        tile(A.fireplace, 1610, 1400, 100, 200);
        tile(A.rug, 1800, 1430, 300);
        for (const [x, y] of [[1780, 1420], [2050, 1480]]) {
          tile(A.tableRound, x, y, 200);
          tile(A.benchD, x, y - 130, 200, 100); tile(A.benchD, x, y + 130, 200, 100);
        }
        tile(A.candlesY, 1780, 1420, 60); tile(A.candlesR, 2050, 1480, 60);
        walls(1560, 1200, 2400, 1600, [["n", 1750, 1850], ["n", 1620, 1700], ["n", 2160, 2240]]);
      },
      "Stables": () => {               // 2060..2400 x 420..1000, door west at 650-750
        fill(A.floorAsh, 2060, 420, 2400, 1000, 290);
        fill(A.hayFloor, 2200, 430, 2390, 990, 190);                 // straw-strewn stall floor along the east side
        for (const y of [560, 700, 860]) tile(A.fence3, 2280, y, 100, 220, 90);   // stall dividers
        tile(A.troughW, 2355, 495, 130, 65, 90); tile(A.troughG, 2355, 630, 130, 65, 90);
        tile(A.troughW, 2355, 780, 130, 65, 90); tile(A.troughG, 2355, 925, 130, 65, 90);
        tile(A.hayPile, 2140, 520, 230, 150); tile(A.hayBale2, 2130, 910, 140);
        tile(A.hayPile2, 2290, 640, 140); tile(A.bucket, 2120, 820, 60);
        walls(2060, 420, 2400, 1000, [["w", 650, 750], ["w", 500, 580]]);
      },
    };
    const roofs = [];
    for (const [x0, y0, x1, y1, roof, name, chim] of houses) {
      if (interiors[name]) interiors[name]();
      const before = tiles.length;
      fill(roof, x0, y0, x1, y1, 400);
      if (chim) tile(A.chimney, x1 - 70, y0 + 70, 80);
      if (interiors[name]) for (let i = before; i < tiles.length; i++) roofs.push(i);
      outline(x0, y0, x1, y1, "");   // names come from nameplates, never written on the roof
    }
    // roofs over furnished buildings float above the tokens and fade when someone is underneath
    for (const i of roofs) Object.assign(tiles[i], { elevation: 10, occlusion: { modes: [CONST.OCCLUSION_MODES.FADE], alpha: 0 } });
    tile(A.stableSign, 2010, 640, 90);
    tile(A.well, 1180, 760, 200);
    tile(A.notice, 470, 560, 240, 80);
    // three market stalls: awning over goods
    for (const [x, y, aw] of [[1610, 590, A.awningRed], [1610, 830, A.awningBeige], [1840, 710, A.awningRed]]) {
      tile(A.crateC, x - 60, y + 40, 90); tile(A.sackFood, x + 50, y + 50, 90);
      tile(aw, x, y, 200, 300, 90);
    }
    // the chandlery's back yard: crates, barrels and the cellar hatch
    tile(A.crateA, 1760, 320, 100); tile(A.crateB, 1860, 320, 100); tile(A.crateA, 1760, 420, 100);
    tile(A.barrelL, 1980, 340, 100); tile(A.barrelD, 2040, 410, 100);
    tile(A.barrelLid, 1900, 440, 60);
    drawings.push(L({ shape: { type: "r", width: 110, height: 80 }, x: 1890, y: 420, fillType: CONST.DRAWING_FILL_TYPES.SOLID,
      fillColor: "#2c1d10", fillAlpha: 0.9, strokeWidth: 6, strokeColor: "#120b06", locked: true }));   // the hatch (its pin labels it)
    tile(A.cart, 735, 1130, 200, 300, 90);                       // hay cart in the south-west lane (chase obstacle)
    // pig pen (chase obstacle): a fenced square of FA straight fence pieces, with hay and pigs
    tile(A.fence3, 1965, 1000, 100, 260, 90); tile(A.fence3, 1965, 1170, 100, 260, 90);   // north and south rails
    tile(A.fence3, 1840, 1085, 100, 190); tile(A.fence3, 2090, 1085, 100, 190);            // west and east rails
    tile(A.hay, 2020, 1040, 140, 70);
    tile("assets/fa-free/tokens/Pig_A1_Medium_Beast_01.webp", 1930, 1080, 130, 130, 200);
    tile("assets/fa-free/tokens/Piglet_A1_Tiny_Beast_01.webp", 2010, 1120, 110, 110, 120);
    tile("assets/fa-free/tokens/Piglet_A1_Tiny_Beast_01.webp", 2050, 1095, 110, 110, 310);
    for (const [x, y] of [[1300, 430], [1340, 470], [560, 760], [880, 1180]]) tile(A.sack, x, y, 80);
  }

  if (kind === "cellar") {
    await scene.update({ backgroundColor: "#100e0c" });
    // solid rock under everything (v14 shows the level's grey otherwise); elevation -1 keeps it below the tiles
    drawings.push(L({ shape: { type: "r", width: 1800, height: 1300 }, x: 0, y: 0, elevation: -1,
      fillType: CONST.DRAWING_FILL_TYPES.SOLID, fillColor: "#14110e", fillAlpha: 1, strokeWidth: 0, locked: true }));
    const rooms = [[120, 120, 760, 620, "Stair room"], [860, 120, 1680, 560, "Store room"],
      [120, 720, 760, 1180, "Wine bay"], [860, 660, 1380, 1180, "Old drain room"]];
    for (const [x0, y0, x1, y1] of rooms) fill(A.flagDirt, x0, y0, x1, y1, 450);
    for (const [x0, y0, x1, y1] of [[760, 300, 860, 400], [320, 620, 420, 720], [760, 880, 860, 980], [1100, 560, 1200, 660]])
      fill(A.flag, x0, y0, x1, y1, 100);
    // the rat-run: broken masonry through the east wall of the drain room
    let k = 0;
    for (const [x, y] of [[1420, 840], [1480, 900], [1530, 820], [1590, 880], [1640, 960], [1560, 980], [1480, 1000], [1430, 950], [1620, 1030]])
      tile(A.rubble[k++ % 3], x, y, 90, 90, (k * 47) % 360);
    for (const [x0, y0, x1, y1] of rooms) outline(x0, y0, x1, y1, "", { stroke: 14, color: "#050403" });
    feature("Stair room", [120, 120, 760, 620], ["e", 350]); feature("Store room", [860, 120, 1680, 560], ["w", 350]);
    feature("Wine bay", [120, 720, 760, 1180], ["n", 370]); feature("Old drain room", [860, 660, 1380, 1180], ["n", 1150]);
    feature("Rat-run", [1380, 780, 1700, 1060], ["w", 920]);
    feature("Stairs up", [170, 90, 270, 390], ["s", null], null);
    // stair room: stairs up, a table with a dropped lantern
    tile(A.stairs, 220, 240, 100, 300);
    tile(A.table, 510, 425, 120); tile(A.lantern, 540, 430, 50);
    // store room: barrels and shelves
    for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) tile((i + j) % 2 ? A.barrelL : A.barrelD, 960 + i * 100, 220 + j * 100, 95);
    for (let i = 0; i < 3; i++) tile(i % 2 ? A.shelfB : A.shelfA, 1020 + i * 220, 490, 200, 100);
    // wine bay: racks
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) tile((r + c) % 2 ? A.wineA : A.wineB, 250 + c * 200, 800 + r * 100, 200, 100);
    // drain room: the grate and spilled sacks
    tile(A.grate, 1120, 920, 300);
    for (const [x, y] of [[960, 740], [1060, 770], [1300, 720], [1240, 1060], [1000, 1120]]) tile(A.sack, x, y, 90);
  }

  // one nameplate per named feature, placed by map-kit from its footprint
  for (const f of Object.values(features)) if (f.plate) drawings.push(L(window.malusMapKit.nameplate(f.rect, f.door, f.plate)));
  window.malusTutorialFeatures = { ...(window.malusTutorialFeatures ?? {}), [kind]: features };

  await scene.createEmbeddedDocuments("Tile", tiles);
  await scene.createEmbeddedDocuments("Drawing", drawings);
  return { tiles: tiles.length, drawings: drawings.length, features };
};
