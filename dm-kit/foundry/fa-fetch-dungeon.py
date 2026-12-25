"""Downloads a chosen set of Forgotten Adventures FREE assets for the Scene Maker's caves,
dungeons and northern lands into Data\\assets\\fa-free\\ (FA's own folder layout, the same as
fa-fetch-tutorial.py and FA Nexus cloud downloads).

Free FA content only, personal use. The file list comes from FA's own public inventory (the
manifest FA Nexus syncs from, no sign-in); only items it marks tier "free" are taken, from FA's
public free_assets bucket. Every file is checked against the manifest's sha256.

Usage:  python -I fa-fetch-dungeon.py [--dry-run] [--list OUT.json] [--only WORDS] [--find REGEX]
  --dry-run   pick and total the files, download nothing
  --only      just the kinds of piece whose label holds these words ("carts, wagons"), each file named
  --find      only names the free pieces whose path matches (letter case aside), picks and downloads nothing
  --list      write the picked files (path, category, grid, bytes, ext, tiles) to OUT.json
Re-running skips files already on disk with the right size. Nothing is ever deleted.
"""
import argparse, collections, hashlib, json, os, re, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed

UPDATE_URL = "https://n8n.forgotten-adventures.net/webhook/foundry-nexus-assets-update-v2"
FREE_BASE = "https://r2-public.forgotten-adventures.net/assets/free_assets/"
OUT = os.path.expandvars(r"%LOCALAPPDATA%\FoundryVTT\Data\assets\fa-free")
CACHE = os.path.join(os.environ.get("TEMP", "."), "fa-fetch")
UA = {"User-Agent": "Mozilla/5.0", "Accept": "application/json"}
BUDGET = 450 * 1024 * 1024          # hard stop, under the 500 MB the brief allows
MAX_TEXTURE = 8 * 1024 * 1024       # skip the giant 16x16 sheets (12-17 MB each)

C = "!Core_Settlements/"
B = C + "Structures/Building/"
# Colours that don't suit the Old World's stone and timber (FA ships every piece in each).
OFF_STONE = r"Redrock|Sandstone|Volcanic|Orange|Marble_White|Ceremorph"
OFF_WOOD = r"Wood_(Light|Red|Walnut)|_(Light|Red|Walnut)_[A-Z]\d*_|_(Light|Red|Walnut)$"
OFF = OFF_STONE + "|" + OFF_WOOD

# (category, label, include regex on the FA path, exclude regex or None, max per family)
# A family is one piece name without its variant letter/number and size; a cap keeps an
# even spread of its variants. cap 0 = take all.
RULES = [
    # ---- 1. tiling textures ------------------------------------------------------------
    ("texture", "cave and rock floor", r"^Mountain/!Wilderness/Textures/Rock/", None, 0),
    ("texture", "cave and rock floor", r"^Underdark/!Wilderness/Textures/Rock/", None, 0),
    ("texture", "cave and rock floor", r"^Woodlands/!Wilderness/Textures/(Dirt/Cave_Floor|Rock/)", None, 0),
    ("texture", "cave and rock floor", r"^Volcanic/!Wilderness/Textures/Dirt/Cave_Floor", None, 0),
    ("texture", "gravel", r"^Mountain/!Wilderness/Textures/Gravel/", None, 0),
    ("texture", "dirt and earth", r"^Woodlands/!Wilderness/Textures/Dirt/(Dirt|Cracked_Dirt|Rocky_Dirt|Grassy_Dirt|Gravel_0)", None, 0),
    ("texture", "mud and marsh", r"^Swamp/!Wilderness/Textures/(Mud|Marsh)/", None, 0),
    ("texture", "sand", r"^Volcanic/!Wilderness/Textures/Sand/", None, 0),
    ("texture", "grass", r"^Woodlands/!Wilderness/Textures/Grass/", r"Grass_Overlays/Grass_Overlay_Long_(C|D)", 0),
    ("texture", "forest floor", r"^Woodlands/!Wilderness/Textures/Forest/(Forest_Floor|Leaves|Weeds|Clover)", None, 0),
    ("texture", "water (still)", r"^(Aquatic|Swamp)/!Wilderness/Textures/Water/", None, 0),
    ("texture", "dressed stone floor", C + r"Textures/Stone_Floors/", None, 3),
    ("texture", "dressed stone floor", C + r"Textures/Stone_Square_Tiles/", None, 2),
    ("texture", "dressed stone floor", r"^Mountain/Mountain_Dwarf_Settlement/Textures/Stone_Tiles/", None, 0),
    ("texture", "brick", C + r"Textures/Brick/", None, 0),
    ("texture", "bones, webs and roots", r"^Horror/!Wilderness/Textures/Bones/", None, 0),
    ("texture", "bones, webs and roots", r"^Underdark/!Wilderness/Textures/(Biological|Overlays/Spider_Web)/", None, 0),
    ("texture", "roof (wood shingle)", C + r"Textures/Roof/Roof_Texture_Wood_(Ashen|Dark)_Shingle", None, 0),
    ("texture", "snow overlay", r"^!Effects/Texture_Overlays/Falling_Snow", None, 0),
    # ---- 2. pieces ---------------------------------------------------------------------
    ("piece", "cave wall and rock edge", r"^(Mountain|Woodlands)/!Wilderness/Elevation/", None, 0),
    ("piece", "stone dungeon wall", B + r"Walls_and_Curbs/(Wall_Stone_[A-G]|Wall_Brick_[ABC]$|Wall_Brick_C/Wall_Brick_C_Broken|Broken_Wall_Endings)/", OFF, 4),
    ("piece", "rocks and boulders", r"^(Mountain|Woodlands)/!Wilderness/Decor/Rocks/(Boulders/|Stones/|[^/]+$)", None, 10),
    ("piece", "stalagmites", r"^(Mountain|Woodlands)/!Wilderness/Decor/Rocks/Stalagmites/", None, 8),
    ("piece", "ore", r"^Mountain/!Wilderness/Decor/Ore/", None, 3),
    ("piece", "pillars and columns", B + r"Pillars/(Stone|Wood)/[^/]+$", OFF, 4),
    ("piece", "pillars and columns", B + r"Pillars/Stone/Broken/[^/]+$", OFF, 2),
    ("piece", "pillars and columns", r"^Mountain/Mountain_Dwarf_Settlement/Structures/Building/Pillars/", None, 3),
    ("piece", "coffins, sarcophagi and graves", C + r"Burial_and_Graves/", OFF, 4),
    ("piece", "coffins, sarcophagi and graves", r"^Mountain/Mountain_Dwarf_Settlement/Burial_and_Graves/", None, 3),
    ("piece", "altars", C + r"Furniture/Altars/", OFF, 3),
    ("piece", "statues", C + r"Structures/Statues/[^/]+$", OFF, 3),
    ("piece", "statues", r"^Mountain/Mountain_Dwarf_Settlement/Structures/Statues/", None, 0),
    ("piece", "mushrooms and fungus", r"^Underdark/!Wilderness/Flora/Mushrooms/", None, 3),
    ("piece", "mushrooms and fungus", r"^Woodlands/!Wilderness/Flora/Mushrooms/", None, 3),
    ("piece", "crystals", r"^Underdark/!Wilderness/Decor/Crystals/(Green|Purple|White|Stone)/", None, 3),
    ("piece", "bones and skulls", r"^Horror/!Wilderness/Decor/Bones/(Humanoid_Bones|Humanoid_Skeletons)/", None, 4),
    ("piece", "bones and skulls", r"^Horror/!Wilderness/Decor/Bones/Beast_Bones/(Bone_Piles|Ribs_and_Ribcages|Long_and_Flat)/", None, 3),
    ("piece", "bones and skulls", r"^Horror/!Wilderness/Decor/Bones/Beast_Skeletons/(Horse|Cow|Boar|Deer|Bear|Giant_Rat|Misc_Skulls|Ram|Bat|Giant_Bat)/", None, 2),
    ("piece", "webs", r"^!Effects/Webs/", None, 0),
    ("piece", "webs", r"^Underdark/!Wilderness/Decor/Spider_Cocoons/", None, 3),
    ("piece", "mine rails and carts", C + r"Workplace_Equipment/Mining/", OFF, 4),
    ("piece", "carts, wagons and coaches", C + r"Vehicles/(Carts_and_Wagons|Carriages)/", OFF, 4),    # driven vehicles #131
    ("piece", "small boats", C + r"Vehicles/Boats/((Filled|Broken)/)?(Rowboat|Sailboat|Raft|Oar)_[^/]+$", OFF, 0),       # river boats, #131
    ("piece", "timber supports", C + r"Structures/Beams_and_Supports/", OFF, 4),
    ("piece", "ladders", B + r"Stairs_and_Ladders/Ladders/", OFF, 4),
    ("piece", "stairs", B + r"Stairs_and_Ladders/Stairs_Stone/[^/]+$", OFF, 2),
    ("piece", "bridges", C + r"Structures/Bridges/(Rope_Brides|Plank_Bridges|Log_Bridges|Draw_Bridges)/", OFF, 4),
    ("piece", "torches, sconces and braziers", C + r"Lightsources/Torches_and_Sconces/", OFF, 4),
    ("piece", "torches, sconces and braziers", C + r"Lightsources/Braziers/", OFF, 3),
    ("piece", "chains", C + r"Decor/Restraints_and_Torture/Restraints_and_Chains/", OFF, 3),
    ("piece", "cages", C + r"Decor/Restraints_and_Torture/Cages/", OFF, 3),
    ("piece", "rubble", C + r"Structures/Rubble/Rubble_Pieces/(Stone|Brick|Wood)/", OFF, 3),
    ("piece", "rubble", C + r"Structures/Rubble/Rubble_Piles/(Stone|Wood|Mixed)/", OFF, 2),
    ("piece", "flowing water", r"^Aquatic/!Wilderness/Water/(Cascades|Foam|Ripples|Waterfalls)/", None, 3),
    # ---- 3. Kislev and other lands -------------------------------------------------------
    ("piece", "timber walls", B + r"Walls_and_Curbs/Wall_Wood_[A-G]/", OFF, 3),
    ("piece", "timber walls", r"^Woodlands/Base_Woodlands_Settlement/Structures/Building/Walls_and_Curbs/", OFF, 4),
    ("piece", "palisade", B + r"Palisades/", OFF, 0),
    ("piece", "trees, logs and bushes", r"^Mountain/!Wilderness/Flora/Trees/", None, 4),
    ("piece", "trees, logs and bushes", r"^Woodlands/!Wilderness/Flora/Trees/(Bare_Trees/[^/]+$|Logs/|Stumps/)", None, 3),
    ("piece", "trees, logs and bushes", r"^Woodlands/!Wilderness/Flora/Bushes/", None, 3),
]


def family(path):
    n = path.rsplit("/", 1)[-1]
    n = re.sub(r"_\d+x\d+$", "", n)
    n = re.sub(r"_[A-Z]\d*$", "", n)
    n = re.sub(r"\d+$", "", n)
    return path.rsplit("/", 1)[0] + "/" + n


def spread(items, cap):
    if not cap or len(items) <= cap:
        return items
    step = len(items) / cap
    return [items[int(i * step)] for i in range(cap)]


def get_json(url, dest):
    os.makedirs(CACHE, exist_ok=True)
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=120) as r:
        raw = r.read()
        enc = r.headers.get("Content-Encoding", "")
    if enc == "br" or url.endswith(".br"):
        try:
            import brotli  # optional
            raw = brotli.decompress(raw)
        except Exception:
            pass
    open(dest, "wb").write(raw)
    return json.loads(raw.decode("utf-8"))


def load_manifest():
    plan = get_json(UPDATE_URL, os.path.join(CACHE, "plan.json"))
    url = plan["full"]["url"]
    dest = os.path.join(CACHE, os.path.basename(url).replace(".br", ""))
    if os.path.exists(dest) and os.path.getsize(dest) > 1000:
        return plan["latest"], json.load(open(dest, encoding="utf-8"))
    # FA serves the .br manifest brotli-encoded over HTTP; curl/urllib may not decode it, so
    # fall back to curl --compressed (ships with Windows 10) when Python can't.
    try:
        inv = get_json(url, dest)
    except Exception:
        import subprocess
        subprocess.run(["curl", "-s", "--compressed", "-A", "Mozilla/5.0", url, "-o", dest], check=True)
        inv = json.load(open(dest, encoding="utf-8"))
    return plan["latest"], inv


def pick(inv, only=None):
    free = [i for i in inv if i.get("tier") == "free"]
    chosen, seen = [], set()
    for cat, label, inc, exc, cap in RULES:
        if only and only.lower() not in label.lower():
            continue
        rx, ex = re.compile(inc), re.compile(exc) if exc else None
        hits = [i for i in free if rx.search(i["path"]) and not (ex and ex.search(i["path"]))
                and i["path"] not in seen]
        fams = collections.OrderedDict()
        for i in sorted(hits, key=lambda i: i["path"]):
            fams.setdefault(family(i["path"]), []).append(i)
        for f, items in fams.items():
            for i in spread(items, cap):
                src = i["sources"].get("webp") or i["sources"].get("jpg") or next(iter(i["sources"].values()))
                if cat == "texture" and src["size"] > MAX_TEXTURE:
                    continue
                seen.add(i["path"])
                chosen.append({"path": i["path"], "category": cat, "label": label, "grid": i.get("grid"),
                               "asset_class": i.get("asset_class"), "ext": src["ext"], "bytes": src["size"],
                               "sha256": src.get("sha256"), "tiles": i.get("asset_class") == "texture"})
    return chosen


def fetch(item):
    dest = os.path.join(OUT, *item["path"].split("/")) + item["ext"]
    if os.path.exists(dest) and os.path.getsize(dest) == item["bytes"]:
        return item, "had"
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    url = FREE_BASE + urllib.parse.quote(item["path"] + item["ext"])
    last = None
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(req, timeout=90) as r:
                data = r.read()
            if item["sha256"] and hashlib.sha256(data).hexdigest() != item["sha256"]:
                raise ValueError("sha256 mismatch")
            tmp = dest + ".part"
            open(tmp, "wb").write(data)
            os.replace(tmp, dest)
            return item, "got"
        except urllib.error.HTTPError as e:
            last = f"HTTP {e.code}"
            if e.code in (401, 403, 404):
                break
        except Exception as e:
            last = str(e)
        time.sleep(1.5 * (attempt + 1))
    return item, "FAILED " + str(last)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--list")
    ap.add_argument("--only")
    ap.add_argument("--find")
    a = ap.parse_args()
    latest, inv = load_manifest()
    if a.find:
        rx = re.compile(a.find, re.I)
        paths = sorted(i["path"] for i in inv if i.get("tier") == "free" and rx.search(i["path"]))
        print(f"FA inventory {latest}: {len(paths)} free pieces match {a.find!r}")
        for p in paths:
            print(f"    {p}")
        return
    chosen = pick(inv, a.only)
    total = sum(c["bytes"] for c in chosen)
    by = collections.Counter()
    sz = collections.Counter()
    for c in chosen:
        by[(c["category"], c["label"])] += 1
        sz[(c["category"], c["label"])] += c["bytes"]
    print(f"FA inventory {latest}: {len(chosen)} free files picked, {total/1048576:.1f} MB")
    for k in by:
        print(f"  {k[0]:8s} {k[1]:32s} {by[k]:5d} files {sz[k]/1048576:7.1f} MB")
    if a.only:
        for c in chosen:
            print(f"    {c['path']}{c['ext']}  {c['bytes'] // 1024} KB")
    if total > BUDGET:
        sys.exit(f"Over budget ({total/1048576:.0f} MB > {BUDGET/1048576:.0f} MB); nothing downloaded.")
    if a.list:
        json.dump({"inventory": latest, "files": chosen}, open(a.list, "w", encoding="utf-8"), indent=1)
    if a.dry_run:
        return
    res = collections.Counter()
    fails = []
    with ThreadPoolExecutor(8) as ex:
        futs = [ex.submit(fetch, c) for c in chosen]
        for n, f in enumerate(as_completed(futs), 1):
            item, st = f.result()
            res[st.split()[0]] += 1
            if st.startswith("FAILED"):
                fails.append((item["path"], st))
            if n % 250 == 0:
                print(f"  {n}/{len(chosen)} ...", flush=True)
    print(f"done: {dict(res)}")
    for p, st in fails:
        print("  ", st, p)


if __name__ == "__main__":
    main()
