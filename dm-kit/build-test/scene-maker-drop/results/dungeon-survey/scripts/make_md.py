import json, os, re, sys, collections
RES = sys.argv[1]
sv = json.load(open(os.path.join(RES, "survey.json"), encoding="utf-8"))
pr = json.load(open(sys.argv[2], encoding="utf-8"))
sv["probes"] = pr
json.dump(sv, open(os.path.join(RES, "survey.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
sheets = json.load(open(os.path.join(RES, "contact-sheets.json")))

L = []
w = L.append
w("# Caves and dungeons: art survey and probes (2026-11-18)\n")
w("Read-only survey of `%LOCALAPPDATA%\\FoundryVTT\\Data` (assets, modules) plus Foundry's own bundled art, and two probes in Foundry v14.370 on the Claude login. "
  "Paths are relative to Data with forward slashes; `core:` paths are Foundry's own files (served at the same URL path). "
  "Squares come from the file name: FA art is 200 px a square, Malus maps are 100 px a square (2 yards), so FA pieces go in at half size. "
  "Full lists: `survey.json` (textures, every piece, modules, maps, probe results). Contact sheets: `shots/dungeon-survey/`.\n")

w("## Short answer\n")
w("**What exists for caves and dungeons (local, usable now)**\n")
w("- Floors: 7 tiling FA textures (cobblestone, cobblestone with dirt, flat stone, flat stone with dirt, two plank floors, hay), Foundry's own tiling `fire.jpg` (usable as lava), `vines.jpg`, `ice.png`, and the tiling granite / marble journal backgrounds from Monk's Enhanced Journal. Grey noise and wave maps from Token Magic for blending or masks.")
w("- Doors: Foundry core ships 30 FA door pieces (`core:canvas/doors/`): wood, metal, **stone** (earthy, redrock, volcanic) and two **portcullises** (rusty metal, walnut wood), 1x1 and 2x1.")
w("- Bones and death: 17 bone/skull piles, 11 corpses and 16 scorch marks (Monk's Bloodsplats, top-down).")
w("- Light and fire: JB2A animated braziers (wall braziers 1x1, 2x1, 2x2, orange loop), campfires, bonfire, flame loops, fire jets, lava spouts and lava lines, fog, smoke, steam, darkness clouds; FA candles (2), a fallen lantern, a fireplace; Sequencer's 64-frame fire flipbook.")
w("- Webs: JB2A animated webs (2 single webs 400 px, a 5x5 web field). Traps: JB2A spike traps, caltrops, falling rocks, a rolling boulder. Treasure glints (JB2A).")
w("- Structure: FA stone stairs (1x3), a broken floor cell with bars (2x2), a round floor grate (3x3), a stone well (2x2), 3 brick rubble pieces, a filled cart; Sequencer chain and rope sprites; FXMaster bat, rat and spider particles (scene effects, not tiles).")
w("- Cellar dressing: the rest of the 66 FA settlement pieces (barrels, crates, sacks, shelves, wine racks, tables, benches, bedroll).")
w("- Ready-made underground maps already in the Scene Maker catalogue: crypt, sewers, underground cult temple (Enemy in Shadows fan maps) and five Racooze caves/lairs (hill cave, beast lair, rocky hollow, cave mouth, two-chamber cave).\n")
w("**What is missing locally**\n")
w("- No cave floor, rock, dirt, mud, sand, grass, gravel or water texture; no rock texture for the space outside a cave (only plain black, granite or noise).")
w("- No cave walls or rock outlines, no stone dungeon wall pieces (the only wall pieces are plaster-and-timber house walls), no stalagmites, boulders (apart from JB2A trap boulders), pillars or columns.")
w("- No coffins, sarcophagi, tombs, altars, statues, mushrooms, crystals, mine rails, mine carts, timber supports, pipes, bridges or ladders; no wall torches or sconces; no pool or water pieces.")
w("- No module that draws or generates dungeons or caves. FA Nexus (installed, enabled, v14) has a Building tool, Paths and texture painting, but only on FA's paid Pro tier, which is not unlocked here; its free tier can browse and place FA's free cloud library (it says 141,000 assets), each placed file downloading into `Data/fa-nexus/assets` (empty now). The 71 `fa-free` files came from `Malus DM/foundry/fa-fetch-tutorial.py`, which fetched named free files from FA's public bucket; the same route could fetch FA's free cave and dungeon art if Dustin wants it (not done: no downloads in this probe).\n")
w("**Probes**\n")
p1, p2 = pr["probe1_picture_by_code"], pr["probe2_bulk"]
w(f"- Probe 1 worked on v14.370: a 4000x3000 cave drawn in code (6 wobbly chambers, 6 passages, an inner rock island), FA floor texture, soft dark edge, exported as webp ({p1['file_bytes']:,} bytes) and uploaded in **{p1['timings_ms_claude_login']['total']} ms** on the Claude login (webp encode {p1['timings_ms_claude_login']['export_webp_incl_raster']} ms of that). "
  f"The bridge's `execute-macro` runs in the **Gamemaster** window (Dustin's Foundry app), not the Claude login, and the same export works there ({p1['timings_ms_bridge_execute_macro']['total']} ms).")
w(f"- Walls from the same outline: marching squares plus Douglas-Peucker gave **{p1['walls']['wall_segments']} wall segments** (2 loops) at 3 px tolerance; they sit on the drawn edge. With darkness 1 and a torch on a test token, the player login saw only the torch-lit chamber, cut off by the walls.")
w(f"- Probe 2: 300 walls in one `createEmbeddedDocuments` call **{p2['walls_300_one_call_ms']} ms**; 60 tiles **{p2['tiles_60_one_call_ms']} ms** ({p2['tiles_60_until_textures_loaded_ms']} ms until all textures showed). A polygon Drawing with a texture fill shows for players and sits **under** tokens; its texture cannot be scaled (drawn at the file's own pixel size).\n")

w("## 1. `assets/fa-free` folder tree\n")
w("Files directly in the folder / files below it. The whole tree is shown (it is small).\n")
w("```")
for t in sv["fa_free_tree"]:
    name = t["folder"].split("/")[-1]
    w(f"{'  ' * max(0, t['depth'])}{name}/  [{t['files_here']} / {t['files_total']}]")
w("```\n")

w("## 2. Textures\n")
w("Every texture-like image under Data/assets, Data/modules and Foundry core. `tiles` is a seam test (the wrap-around edge difference against the image's own pixel-to-pixel difference; under 1.35 = seamless) and was checked by eye on `textures-*.jpg`, where each one is shown tiled 2x2.\n")
w("| texture | px | tiles | use | path |")
w("|---|---|---|---|---|")
for t in sv["textures"]:
    w(f"| {os.path.splitext(t['path'].split('/')[-1])[0]} | {t['w']}x{t['h']} | {t['tiles']} | {t['use']} | `{'core:' if t['root']=='foundry-core' else ''}{t['path']}` |")
w("")

w("## 3. Pieces that suit underground places\n")
w("Grouped by kind. JB2A comes in many colour and size variants; the table lists each file family once with its sizes, `survey.json` lists every file. `video` = an animated webm (place as a tile, it loops).\n")
groups = collections.OrderedDict()
for p in sv["pieces"]:
    groups.setdefault(p["category"], []).append(p)
for cat, items in groups.items():
    w(f"### {cat} ({len(items)})\n")
    w("| piece | squares | px | kind | path |")
    w("|---|---|---|---|---|")
    fam = collections.OrderedDict()
    for p in items:
        if p["source"] in ("JB2A_DnD5e", "monks-bloodsplats", "fxmaster") or "flipbooks" in p["path"]:
            key = (p["source"], os.path.dirname(p["path"]), re.sub(r"(_\d\d?x\d\d?ft)?(_\d+x\d+)?(\.webm|\.webp|\.png)$", "", re.sub(r"\d+\.(webp|png)$", "N.webp", p["path"].split("/")[-1])))
        else:
            key = (p["path"],)
        fam.setdefault(key, []).append(p)
    for key, ps in fam.items():
        p = ps[0]
        name = os.path.splitext(p["path"].split("/")[-1])[0]
        if len(ps) > 1:
            sq = ", ".join(sorted({x["squares"] for x in ps if x["squares"]})) or ""
            px = ", ".join(sorted({f"{x['w']}x{x['h']}" for x in ps if x.get("w")}))[:60]
            path = os.path.dirname(p["path"]) + "/"
            name = f"{name} (+{len(ps) - 1} variants)" if p["source"] != "monks-bloodsplats" else f"{len(ps)} decals"
        else:
            sq = p["squares"] or ""
            px = f"{p['w']}x{p['h']}" if p.get("w") else ""
            path = p["path"]
        root = "core:" if p["root"] == "foundry-core" else ""
        w(f"| {name} | {sq} | {px} | {p['kind']} | `{root}{path}` |")
    w("")

w("## 4. Modules\n")
w("Every installed module. None draws or generates caves or dungeons. `v14` from the module's own compatibility block.\n")
w("| id | version | enabled in Malus | v14 | cave/dungeon relevance |")
w("|---|---|---|---|---|")
for m in sv["modules"]:
    rel = m["dungeon_relevance"] or ""
    w(f"| {m['id']} | {m['version']} | {'yes' if m['enabled_in_malus'] else 'no'} | {m['v14']} | {rel} |")
w("")
w("FA Nexus detail: " + "; ".join(f"{k}: {v}" for k, v in sv["fa_nexus"].items()) + ".\n")

w("## 5. Ready-made underground maps (Scene Maker catalogue)\n")
w("| id | title | source pack |")
w("|---|---|---|")
for m in sv["premade_underground_maps"]:
    if m["id"] in ("river-bend", "timber-inn", "shop", "street-corner-tavern", "warehouse-ritual"):
        continue
    w(f"| {m['id']} | {m['title']} | {m['source']['pack']} |")
w("\n(Taverns and shops with a cellar tag are left out; they are in `survey.json`.)\n")

w("## 6. Foundry core place icons (for pins, not top-down)\n")
w("`core:icons/environment/...`: " + ", ".join(p["path"].split("/")[-1].replace(".webp", "") for p in sv["pin_icons_core"]) + ".\n")

w("## 7. Probe 1: a cave picture made by code\n")
w("Throwaway script macro \"SM probe (throwaway)\" (deleted after), run once on the Claude login (CDP) and once through the bridge's `execute-macro`.\n")
w("Steps and APIs:\n")
for a in p1["apis"]:
    w(f"- {a}")
w("")
w("| step | Claude login (headless Edge) | bridge execute-macro (Gamemaster window) |")
w("|---|---|---|")
a, b = p1["timings_ms_claude_login"], p1["timings_ms_bridge_execute_macro"]
rows = [("shape: field + marching squares on a 401x301 grid", "shape_marching_squares_401x301", "shape"), ("simplify (Douglas-Peucker)", "simplify", "simplify"),
        ("load floor texture", "texture_load", "texture_load"), ("draw calls (deferred)", "draw_calls", "draw_calls"),
        ("rasterise + encode webp", "export_webp_incl_raster", "export_webp_incl_raster"), ("upload (FilePicker)", "upload", "upload"), ("total", "total", "total")]
for label, ka, kb in rows:
    w(f"| {label} | {a[ka]} ms | {b[kb]} ms |")
w("")
w(f"- File: `{p1['file']}`, {p1['file_bytes']:,} bytes, 4000x3000 webp (q 0.82). The bridge run wrote an identical `probe-cave-bridge.webp` next to it.")
w(f"- Bridge: {p1['bridge']['execute_macro_runs_in']}. A canvas export works there. Anything the Scene Maker does through `execute-macro` therefore runs in Dustin's own window.")
w(f"- Walls: {p1['walls']['note']}. Scene steps: scene {p1['scene_timings_ms']['scene_create']} ms, 222 walls {p1['scene_timings_ms']['walls_222_create']} ms, actor {p1['scene_timings_ms']['actor_create_skipItems']} ms (`{{skipItems: true}}` avoids WFRP4e's Add Basic Skills dialog), token {p1['scene_timings_ms']['token_create']} ms.")
w(f"- Scene: {p1['scene_settings']}. Token: {p1['token']}.")
w(f"- What was seen: {p1['seen']}")
w("- Pictures: `probe1-gm-get-scene-image.jpg` (bridge get-scene-image, composed), `probe1-gm-claude-login-lit.jpg` and `probe1-gm-claude-login-walls.jpg` (GM canvas with lighting; walls layer), `probe1-player-view.jpg` (player login).\n")

w("## 8. Probe 2: bulk walls and tiles, textured drawing\n")
w(f"- 300 walls, one `createEmbeddedDocuments` call: {p2['walls_300_one_call_ms']} ms (drawn on the Claude canvas by {p2['walls_300_until_drawn_on_claude_canvas_ms']} ms).")
w(f"- 60 FA tiles, one call: {p2['tiles_60_one_call_ms']} ms; all textures showing by {p2['tiles_60_until_textures_loaded_ms']} ms.")
w(f"- Polygon Drawing with texture fill: created in {p2['drawing_polygon_textured_create_ms']} ms. {p2['textured_drawing']}")
w(f"- Deleting both test scenes (522 walls, 60 tiles, 1 drawing, 2 tokens): {p2['scene_delete_with_522_walls_60_tiles_ms']} ms.")
w(f"- Gotcha: {p2['gotcha']}")
w("- Pictures: `probe2-gm-overview.jpg`, `probe2-player-overview.jpg`, `probe2-player-drawing-under-token.jpg`.\n")

w("## 9. Left behind and cleaned up\n")
w("- Left in place: " + "; ".join(f"`{x}`" for x in pr["left_in_place"]) + ".")
w(f"- Deleted: {pr['deleted']}")
w("- The Claude login is back on the scene it was viewing (Tutorial 1: Brennerhof market). Dustin's Gamemaster window was not reloaded; it ran the bridge's copy of the probe macro once (about 1 s).\n")

w("## Files\n")
w("- `results/dungeon-survey/survey.md` (this), `survey.json` (everything, incl. probe results), `contact-sheets.json`.")
w("- `shots/dungeon-survey/`: " + ", ".join(f"`{f}` ({b // 1024} KB)" for f, b in sheets) + ", plus the probe pictures above.")
open(os.path.join(RES, "survey.md"), "w", encoding="utf-8").write("\n".join(L) + "\n")
print(len(L), "lines")
