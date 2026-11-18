import os, json, re
DATA = os.path.expandvars(r"%LOCALAPPDATA%\FoundryVTT\Data")
root = os.path.join(DATA, "assets", "fa-free")
tree = []
for dp, dn, fn in os.walk(root):
    dn.sort()
    relp = os.path.relpath(dp, DATA).replace("\\", "/")
    depth = relp.count("/") - 1
    total = sum(len(f) for _, _, f in os.walk(dp))
    tree.append({"folder": relp, "depth": depth, "files_here": len(fn), "files_total": total})
mods = json.load(open("mods.json", encoding="utf-8"))["value"]["mods"]
REL = {
 "fa-nexus": "Map-making hub (Forgotten Adventures). FREE tier: browse/place FA's free cloud library (141k assets; downloads each placed file to Data/fa-nexus/assets), scatter brush, drop shadows, Layer Manager, Flatten & Scene Export, Scene Groups, Prefabs. PRO tier only (Patreon, not unlocked here): texture painting, tile masking, Paths, Building tool (walls+doors+fill). No dungeon/cave generator.",
 "racoozes-free-battlemaps": "Premade battle maps (64 scenes) incl. caves/lairs used by Scene Maker; no tile kit.",
 "racooze-map-library": "Racooze map browser; installed but NOT enabled in Malus.",
 "wfrp4e-eis-maps": "Premade fan maps (71 scenes) incl. sewers, crypt, cult temple; no tile kit.",
 "JB2A_DnD5e": "Animated effects (free JB2A): braziers, campfires, flames, fog, smoke, lava spout, webs, water bubbles/splashes, traps, glints. Usable as animated tiles.",
 "sequencer": "Effect player; ships fire flipbook, chain and rope sample sprites.",
 "monks-active-tiles": "Tile triggers (traps, doors, teleports between levels) - no art.",
 "monks-bloodsplats": "Top-down bone, corpse, scorch and blood decals.",
 "fxmaster": "Scene particle/filter effects (bats, rats, spiders, embers, fog, underwater) - no tiles.",
 "tokenmagic": "Shader FX; grey noise/wave maps usable as blend masks.",
 "smart-doors": "Door UX (locked-door sounds, synced doors) - no art.",
 "monks-enhanced-journal": "Journal backgrounds include granite/marble textures (tileable).",
 "isometric-perspective": "Isometric view mode - not a generator.",
 "3d-to-iso": "Isometric helper - not a generator.",
 "wfrp4e-night-vision": "Night Vision/Dark Vision vision modes for WFRP4e tokens (matters for dark caves).",
 "tagger": "Tags on placeables (useful for finding generated pieces).",
 "multi-token-edit": "Mass edit placeables (Baileywiki MATT-style bulk changes).",
}
out_mods = []
for m in mods:
    c = m["compat"] or {}
    v14 = (str(c.get("maximum", "99")).split(".")[0] in ("14", "99")) and (str(c.get("minimum", "0")).split(".")[0] <= "14" or len(str(c.get("minimum",""))) == 0)
    verified = str(c.get("verified", ""))
    out_mods.append({"id": m["id"], "title": m["title"], "version": m["version"], "enabled_in_malus": m["active"],
                     "compat": c, "v14": "verified " + verified if verified.startswith("14") else ("allowed (verified " + verified + ")" if v14 else "no"),
                     "systems": m["systems"], "dungeon_relevance": REL.get(m["id"])})
cat = json.load(open(os.path.join(DATA, "worlds", "malus", "dm-helper", "map-catalogue.json"), encoding="utf-8"))["maps"]
maps = []
for m in cat:
    s = json.dumps(m, ensure_ascii=False).lower()
    if re.search(r"\b(cave|caves|cavern|dungeon|cellar|sewer|sewers|crypt|mine|mines|tomb|tombs|underground|catacomb|vault|grotto|tunnel|tunnels|barrow|lair|den)\b", s):
        maps.append({"id": m["id"], "title": m["title"], "tags": m.get("tags"), "source": m.get("source"), "indoor": m.get("indoor")})
fa = {"installed": True, "version": "0.6.2", "enabled_in_malus": True, "tier_unlocked": "free only (no Patreon auth on the Claude login)",
      "cloud_download_dir_assets": "fa-nexus/assets (empty now)", "local_catalog_cache_on_claude_login": "empty (IndexedDB fa-nexus-cloud-assets-v2 has 0 rows)",
      "how_fa_free_got_here": "Malus DM/foundry/fa-fetch-tutorial.py downloaded 71 named free files from FA's public bucket for the Brennerhof tutorial"}
json.dump({"fa_tree": tree, "modules": out_mods, "maps": maps, "fa_nexus": fa}, open("extra.json", "w", encoding="utf-8"), indent=1, ensure_ascii=False)
print(len(tree), len(out_mods), len(maps))
