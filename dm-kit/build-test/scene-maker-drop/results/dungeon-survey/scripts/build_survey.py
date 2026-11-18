"""Stage 2 of the read-only survey: classify raw-records.json into textures / underground pieces / pin icons,
write survey.json + survey.md, and draw JPEG contact sheets (< 1 MB each). Reads Foundry files, writes only to
the results and shots folders given on the command line."""
import os, re, json, sys, io, math
from PIL import Image, ImageDraw, ImageFont
import numpy as np

Image.MAX_IMAGE_PIXELS = None
DATA = os.path.expandvars(r"%LOCALAPPDATA%\FoundryVTT\Data")
CORE = r"G:\foundry\Foundry Virtual Tabletop\resources\app\public"
RAW, RES, SHOTS, EXTRA = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
os.makedirs(RES, exist_ok=True); os.makedirs(SHOTS, exist_ok=True)
recs = json.load(open(RAW, encoding="utf-8"))
extra = json.load(open(EXTRA, encoding="utf-8"))  # modules + fa-free tree + catalogue, made by the caller

def absp(r):
    return os.path.join(DATA if r["root"] == "data" else CORE, r["path"].replace("/", os.sep))

def toks(s):
    s = re.sub(r"([a-z])([A-Z])", r"\1 \2", s)
    return set(t for t in re.split(r"[^a-z0-9]+", s.lower()) if t)

def squares(name):
    m = re.search(r"_(\d+)x(\d+)(?:_|\.|$)", name)
    if m and int(m.group(1)) <= 40 and int(m.group(2)) <= 40:
        return f"{m.group(1)}x{m.group(2)}"
    m = re.search(r"_(\d\d)x(\d\d)ft", name)
    if m:
        return f"{int(m.group(1))//5}x{int(m.group(2))//5}"
    m = re.search(r"_(\d)x(\d)_\d{3,4}", name)
    if m:
        return f"{m.group(1)}x{m.group(2)}"
    return None

CATS = [
    ("torches, fire, braziers, candles", {"torch", "torches", "sconce", "brazier", "fire", "flame", "flames", "flames03", "flames04", "campfire", "campfire03", "bonfire", "candle", "candles", "lantern", "lamp", "fireplace", "ember", "embers"}),
    ("rocks", {"rock", "rocks", "boulder", "boulders", "stalagmite", "stalagmites", "stalactite", "stalagtite", "pebbles"}),
    ("cave walls / stone walls", {"wall", "walls", "curb", "curbs"}),
    ("pillars", {"pillar", "pillars", "column", "columns"}),
    ("doors, gates, portcullis, bars", {"door", "doors", "gate", "gates", "portcullis", "bars", "grille"}),
    ("stairs, ladders", {"stair", "stairs", "ladder", "ladders"}),
    ("bridges", {"bridge", "bridges"}),
    ("coffins, sarcophagi, tombs", {"coffin", "coffins", "sarcophagus", "sarcophagi", "tomb", "tombs", "grave", "urn", "tombstone"}),
    ("bones, skulls, corpses", {"bone", "bones", "skull", "skulls", "skeleton", "corpse"}),
    ("webs", {"web", "webs", "cobweb"}),
    ("mushrooms", {"mushroom", "mushrooms", "fungus", "fungi", "toadstool"}),
    ("crystals", {"crystal", "crystals"}),
    ("chains, cages, cells", {"chain", "chains", "cage", "cages", "shackle", "cell", "cells", "prison"}),
    ("altars, statues", {"altar", "altars", "statue", "statues", "idol", "shrine"}),
    ("rails, mine carts, timber", {"rail", "rails", "minecart", "cart", "carts", "timber", "beam", "beams", "support", "supports", "scaffold"}),
    ("pipes, grates", {"pipe", "pipes", "grate", "grates", "grating", "drain", "sewer"}),
    ("water, pools, wells", {"water", "pool", "puddle", "well", "wells", "trough", "splash", "bubble", "liquid", "blob"}),
    ("lava", {"lava", "magma", "molten"}),
    ("rubble, cracks, scorch", {"rubble", "debris", "crack", "scorch", "scorched", "scorchedearth"}),
    ("traps", {"trap", "traps", "spike", "caltrops01", "caltrops", "falling", "ballbearings"}),
    ("fog, smoke, darkness", {"fog", "ambientfog001", "smoke", "fumes", "fumes04", "steam", "darkness"}),
    ("rope", {"rope"}),
    ("creature particles", {"bat", "rat", "spider"}),
]

def cat_of(r):
    base = os.path.splitext(r["name"])[0]
    if re.search(r"(Door_Mat|Bar_Flap|Bar_Wood|Bars_and_Counters)", r["path"]):
        return None
    parent = "/".join(r["path"].split("/")[-3:-1])
    t = toks(base) | toks(parent)
    t |= {re.sub(r"\d+$", "", x) for x in t}
    for name, words in CATS:
        if t & words:
            return name
    return None

def src_of(r):
    p = r["path"]
    if r["root"] == "core":
        return "foundry-core"
    if p.startswith("assets/"):
        return p.split("/")[1]
    return p.split("/")[1]

TOPDOWN = [
    (lambda r: r["root"] == "data" and r["path"].startswith("assets/fa-free/") and "/tokens/" not in r["path"], "FA free asset (top-down, transparent)"),
    (lambda r: r["root"] == "core" and r["path"].startswith("canvas/doors/"), "Foundry core door art (top-down, FA)"),
    (lambda r: r["root"] == "core" and r["path"].startswith("ui/tiles/"), "Foundry core tile texture"),
    (lambda r: re.match(r"modules/monks-bloodsplats/images/(bones|corpse|scorch)/", r["path"]) is not None, "Monk's Bloodsplats decal (top-down)"),
    (lambda r: r["path"].startswith("modules/sequencer/samples/") and not r["name"].startswith("fire_01c-"), "Sequencer sample"),
    (lambda r: r["path"].startswith("modules/sequencer/samples/flipbooks/fire/fire_01c-0."), "Sequencer fire flipbook (64 frames)"),
    (lambda r: re.match(r"modules/JB2A_DnD5e/Library/(Generic/(Fire|Fireflies|Fog|Smoke|Lava|Liquid|Traps|Template/Circle/Web|Template/Line/Lava|Item)|2nd_Level/(Web|Darkness))/", r["path"]) is not None, "JB2A animation (top-down loop)"),
    (lambda r: re.match(r"modules/fxmaster/assets/particle-effects/effects/(bats|rats|spiders|embers|unused)/", r["path"]) is not None, "FXMaster particle sprite (scene effect, not a tile)"),
]

def topdown_kind(r):
    for f, k in TOPDOWN:
        if f(r):
            return k
    return None

# ---------------- textures ----------------
TEX_EXCL = re.compile(r"(gui/macros/images|icons/environment|/banners/|/icons/|weapons|particle-effects|scenes/|map-images)")
textures = []
for r in recs:
    if r["kind"] != "still" or "w" not in r:
        continue
    p = r["path"]
    is_tex = False
    if "seam_h" in r and not TEX_EXCL.search(p):
        is_tex = max(r["seam_h"], r["seam_v"]) < 2.5 and min(r["w"], r["h"]) >= 200
    if "/Textures/" in p or p.startswith("ui/tiles/"):
        is_tex = True
    if "apsjournal" in p and re.search(r"(granite|marble|wood|leather|metal|paper|parchment)", r["name"]):
        is_tex = True
    if p.startswith("modules/tokenmagic/fx/assets/") and re.search(r"noise|waves|distortion", r["name"]):
        is_tex = True
    if not is_tex:
        continue
    # seam stats for the transparent ones too (roof textures)
    if "seam_h" not in r:
        with Image.open(absp(r)) as im:
            a = im.convert("L"); w, h = a.size; s = min(1, 768 / max(w, h))
            a = np.asarray(a.resize((max(8, int(w * s)), max(8, int(h * s))), Image.BOX), dtype=np.float32)
            ih = np.mean(np.abs(np.diff(a, axis=1))) + 1e-3; iv = np.mean(np.abs(np.diff(a, axis=0))) + 1e-3
            r["seam_h"] = round(float(np.mean(np.abs(a[:, 0] - a[:, -1])) / ih), 2)
            r["seam_v"] = round(float(np.mean(np.abs(a[0, :] - a[-1, :])) / iv), 2)
            r["detail"] = round(float((ih + iv) / 2), 2)
    worst = max(r["seam_h"], r["seam_v"])
    tiles = "yes" if worst < 1.35 else ("probably" if worst < 1.7 else "no")
    if r.get("detail", 10) < 2.5 and tiles != "no":
        tiles += " (low detail: seam test weak)"
    use = "general"
    n = r["name"].lower() + p.lower()
    if any(k in n for k in ("stone", "cobble", "granite", "marble")): use = "stone floor / rock"
    if "wood" in n and "floor" in n: use = "plank floor"
    if "roof" in n: use = "roof (has transparent margin)"
    if "hay" in n and "roof" not in n: use = "hay / straw"
    if "fire" in n: use = "fire / lava-like"
    if "vines" in n: use = "vines / foliage"
    if "ice" in n: use = "ice"
    if "noise" in n or "waves" in n or "distortion" in n: use = "grey noise / mask (for blending, not a floor)"
    if "apsjournal" in p and any(k in n for k in ("leather", "paper", "parchment", "metal", "wood")): use = "journal background (" + re.sub(r"\..*", "", r["name"]) + ")"
    textures.append({"path": p, "root": r["root"], "source": src_of(r), "w": r["w"], "h": r["h"], "bytes": r["bytes"],
                     "tiles": tiles, "seam_h": r["seam_h"], "seam_v": r["seam_v"], "alpha": r.get("alpha", None), "use": use})
textures.sort(key=lambda t: (t["source"] != "fa-free", t["use"], t["path"]))

# ---------------- pieces ----------------
pieces = []
thumbs = {}
for r in recs:
    if r["kind"] == "still" and r["name"].endswith("_Thumb.webp"):
        thumbs[r["path"][:-len("_Thumb.webp")]] = r["path"]
for r in recs:
    k = topdown_kind(r)
    if not k:
        continue
    if r["name"].endswith("_Thumb.webp") or r["name"].endswith("_thumb.webp"):
        continue
    if "/Opacities/" in r["path"] or "/Nametag/" in r["path"] or "/NameTag/" in r["path"]:
        continue
    if r["path"].startswith("modules/JB2A_DnD5e/Library/Generic/Item/") and "Glint" not in r["name"]:
        continue
    c = cat_of(r)
    if k.startswith("JB2A") and "Glint" in r["name"]:
        c = "treasure glint"
    if c is None:
        if r["path"].startswith("assets/fa-free/"):
            c = "dressing (cellar/storeroom)"
        elif "fxmaster" in r["path"]:
            continue
        else:
            c = "other"
    if "fxmaster" in r["path"] and c not in ("creature particles", "torches, fire, braziers, candles", "rubble, cracks, scorch"):
        continue
    if "fxmaster" in r["path"] and "unused" in r["path"] and not re.search(r"(crack|scorch|fire|flame|smoke)", r["name"], re.I):
        continue
    preview = r["path"] if r["kind"] == "still" else None
    if r["kind"] == "video":
        stem = re.sub(r"_\d+x\d+$", "", os.path.splitext(r["path"])[0])
        stem2 = re.sub(r"_(Loop|Complete)", "", stem)
        for s in (stem, stem2, re.sub(r"_\d\dx\d\dft$", "", stem)):
            if s in thumbs:
                preview = thumbs[s]; break
    pieces.append({"path": r["path"], "root": r["root"], "source": src_of(r), "kind": r["kind"], "what": k, "category": c,
                   "squares": squares(r["name"]), "w": r.get("w"), "h": r.get("h"), "bytes": r["bytes"], "preview": preview})
pieces.sort(key=lambda p: ([c for c, _ in CATS].index(p["category"]) if p["category"] in [c for c, _ in CATS] else 99, p["source"], p["path"]))

pins = [{"path": r["path"], "w": r["w"], "h": r["h"], "category": cat_of(r) or "place"} for r in recs
        if r["root"] == "core" and r["path"].startswith("icons/environment/")
        and re.search(r"(cave|mine|tomb|sewer|stalag|rock|ruin|altar|arch|graveyard|quarry|portal|stone-stairs|cage|grate|spike|trap|statue)", r["name"])]

survey = {"generated": __import__("datetime").datetime.now().isoformat(timespec="seconds"),
          "note": "Paths are relative to Foundry Data unless root is 'foundry-core' (relative to the Foundry app's public folder, served at the same URL path). Squares come from the file name (FA: 1 square = 100 px = 2 yards on Malus maps; JB2A 'NNxNNft' = 5-ft squares).",
          "fa_free_tree": extra["fa_tree"], "textures": textures, "pieces": pieces, "pin_icons_core": pins,
          "modules": extra["modules"], "premade_underground_maps": extra["maps"], "fa_nexus": extra["fa_nexus"]}
for t in survey["textures"]:
    if t["root"] == "core": t["root"] = "foundry-core"
for p in survey["pieces"]:
    if p["root"] == "core": p["root"] = "foundry-core"
json.dump(survey, open(os.path.join(RES, "survey.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)

# ---------------- contact sheets ----------------
try:
    FONT = ImageFont.truetype("arial.ttf", 13); FONTB = ImageFont.truetype("arialbd.ttf", 22)
except Exception:
    FONT = ImageFont.load_default(); FONTB = FONT

def load_preview(root, path, size):
    ap = os.path.join(DATA if root in ("data",) else CORE, path.replace("/", os.sep))
    if root == "foundry-core": ap = os.path.join(CORE, path.replace("/", os.sep))
    if path.lower().endswith(".webm"):
        try:
            import cv2
            cap = cv2.VideoCapture(ap); n = cap.get(cv2.CAP_PROP_FRAME_COUNT) or 1
            cap.set(cv2.CAP_PROP_POS_FRAMES, int(n // 2)); ok, fr = cap.read(); cap.release()
            if ok:
                return Image.fromarray(fr[:, :, ::-1]).convert("RGBA")
        except Exception:
            pass
        return None
    im = Image.open(ap); im.draft("RGB", (size * 2, size * 2)); return im.convert("RGBA")

def label_lines(s, width=27):
    s = os.path.splitext(s)[0]
    return [s[i:i + width] for i in range(0, min(len(s), width * 2), width)]

def sheet(items, title, fname, cell=180, cols=8, tile2x2=False):
    pages = [items[i:i + cols * 6] for i in range(0, len(items), cols * 6)] or [[]]
    out = []
    for pi, page in enumerate(pages):
        rows = math.ceil(len(page) / cols)
        W, H = cols * (cell + 10) + 10, 50 + rows * (cell + 44)
        img = Image.new("RGB", (W, H), (34, 34, 38)); d = ImageDraw.Draw(img)
        d.text((12, 12), f"{title}  ({pi + 1}/{len(pages)})", fill=(235, 225, 200), font=FONTB)
        for i, it in enumerate(page):
            x, y = 10 + (i % cols) * (cell + 10), 50 + (i // cols) * (cell + 44)
            # checker for transparency
            bg = Image.new("RGB", (cell, cell), (70, 70, 74)); bd = ImageDraw.Draw(bg)
            for cx in range(0, cell, 16):
                for cy in range(0, cell, 16):
                    if (cx // 16 + cy // 16) % 2: bd.rectangle([cx, cy, cx + 15, cy + 15], fill=(92, 92, 96))
            img.paste(bg, (x, y))
            pv = it.get("preview", it["path"]); root = it["root"]
            try:
                im = load_preview(root, pv, cell) if pv else None
            except Exception:
                im = None
            if im is not None:
                if tile2x2:
                    half = cell // 2
                    t = im.resize((half, half), Image.LANCZOS)
                    for ox in (0, half):
                        for oy in (0, half):
                            img.paste(t.convert("RGB"), (x + ox, y + oy))
                else:
                    im.thumbnail((cell, cell), Image.LANCZOS)
                    ox, oy = x + (cell - im.width) // 2, y + (cell - im.height) // 2
                    img.paste(im, (ox, oy), im)
            else:
                d.text((x + 8, y + cell // 2), "(no preview)", fill=(200, 200, 200), font=FONT)
            name = os.path.basename(it["path"])
            lines = label_lines(name)
            extra_t = it.get("label2", "")
            for li, ln in enumerate(lines[:2]):
                d.text((x, y + cell + 2 + li * 14), ln, fill=(230, 230, 230), font=FONT)
            if extra_t:
                d.text((x, y + cell + 30), extra_t[:30], fill=(240, 200, 120), font=FONT)
        fn = fname if len(pages) == 1 else fname.replace(".jpg", f"-{pi + 1}.jpg")
        for q in (85, 75, 65, 55, 45):
            buf = io.BytesIO(); img.save(buf, "JPEG", quality=q, optimize=True)
            if buf.tell() < 1_000_000: break
        open(os.path.join(SHOTS, fn), "wb").write(buf.getvalue()); out.append((fn, buf.tell()))
    return out

made = []
tex_items = [dict(t, label2=f"{t['w']}x{t['h']} tiles:{t['tiles'].split(' ')[0]}") for t in textures]
made += sheet(tex_items, "Textures (each shown tiled 2x2 to show seams)", "textures.jpg", cell=200, cols=7, tile2x2=True)
groups = {}
for p in pieces:
    groups.setdefault(p["category"], []).append(p)
def lab(p):
    s = p["squares"] or (f"{p['w']}x{p['h']}px" if p.get("w") else "")
    return (s + (" video" if p["kind"] == "video" else "")).strip()
order = [c for c, _ in CATS] + ["treasure glint", "dressing (cellar/storeroom)", "other"]
# one sheet per family to keep sheets readable
fam = {
    "pieces-structure.jpg": ["rocks", "cave walls / stone walls", "pillars", "doors, gates, portcullis, bars", "stairs, ladders", "bridges", "chains, cages, cells", "pipes, grates", "rails, mine carts, timber", "water, pools, wells"],
    "pieces-crypt.jpg": ["coffins, sarcophagi, tombs", "bones, skulls, corpses", "webs", "mushrooms", "crystals", "altars, statues", "rubble, cracks, scorch", "traps", "rope", "treasure glint"],
    "pieces-light-fx.jpg": ["torches, fire, braziers, candles", "lava", "fog, smoke, darkness", "creature particles"],
    "pieces-dressing.jpg": ["dressing (cellar/storeroom)", "other"],
}
for fn, cats in fam.items():
    items = []
    for c in cats:
        for p in groups.get(c, []):
            if p["source"] == "JB2A_DnD5e" and p["kind"] == "still" and "Endframe" not in p["path"]:
                pass
            items.append(dict(p, label2=f"[{c.split(',')[0][:12]}] {lab(p)}"))
    # trim very long JB2A runs in the sheet only (all stay in survey.json)
    seen = {}; trimmed = []
    for it in items:
        key = (it["category"], re.sub(r"_\d+(_|$)", "_", os.path.dirname(it["path"])) if it["source"] == "JB2A_DnD5e" else it["path"])
        seen[key] = seen.get(key, 0) + 1
        if it["source"] == "JB2A_DnD5e" and seen[key] > 4: continue
        if it["source"] == "monks-bloodsplats" and seen.setdefault(("mb", it["category"]), 0) >= 0:
            seen[("mb", it["category"])] += 1
            if seen[("mb", it["category"])] > 8: continue
        trimmed.append(it)
    made += sheet(trimmed, fn.replace(".jpg", "").replace("pieces-", "Underground pieces: "), fn, cell=160, cols=9)
pin_items = [dict(p, root="foundry-core", label2="core icon (pin)") for p in pins]
made += sheet(pin_items, "Foundry core place icons (for pins, not top-down)", "pins-core-icons.jpg", cell=120, cols=10)
json.dump(made, open(os.path.join(RES, "contact-sheets.json"), "w"), indent=1)
print("textures", len(textures), "pieces", len(pieces), "pins", len(pins)); print(made)
