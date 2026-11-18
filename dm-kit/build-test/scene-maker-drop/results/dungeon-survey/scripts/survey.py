"""Read-only art survey for cave/dungeon scenes. Reads files under Foundry Data (assets, modules) and the Foundry
core public folder; writes survey.json + a raw listing to OUT. Changes nothing in Foundry."""
import os, re, json, sys, time
from PIL import Image
import numpy as np

Image.MAX_IMAGE_PIXELS = None
DATA = os.path.expandvars(r"%LOCALAPPDATA%\FoundryVTT\Data")
CORE = r"G:\foundry\Foundry Virtual Tabletop\resources\app\public"
OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
STILL = (".webp", ".png", ".jpg", ".jpeg", ".avif")
VIDEO = (".webm", ".mp4")

def rel(p, root):
    return os.path.relpath(p, root).replace("\\", "/")

files = []  # (root_tag, relpath, abspath)
for sub in ("assets", "modules"):
    for dp, dn, fn in os.walk(os.path.join(DATA, sub)):
        for f in fn:
            if f.lower().endswith(STILL + VIDEO + (".svg",)):
                files.append(("data", rel(os.path.join(dp, f), DATA), os.path.join(dp, f)))
for sub in ("canvas", "ui", "icons/environment"):
    for dp, dn, fn in os.walk(os.path.join(CORE, sub)):
        for f in fn:
            if f.lower().endswith(STILL):
                files.append(("core", rel(os.path.join(dp, f), CORE), os.path.join(dp, f)))

def tokens(s):
    s = re.sub(r"([a-z])([A-Z])", r"\1 \2", s)
    return [t for t in re.split(r"[^a-z0-9]+", s.lower()) if t]

def squares(name):
    m = re.search(r"_(\d+)x(\d+)(?:_|\.|$)", name)
    if m and int(m.group(1)) <= 40 and int(m.group(2)) <= 40:
        return f"{m.group(1)}x{m.group(2)}"
    m = re.search(r"_(\d\d)x(\d\d)ft", name)
    if m:
        return f"{int(m.group(1))//5}x{int(m.group(2))//5} (5-ft squares)"
    return None

def vid_px(name):
    m = re.findall(r"(\d{2,4})x(\d{2,4})", name)
    if m:
        w, h = m[-1]
        return int(w), int(h)
    m = re.search(r"_(\d{3,4})\.webm$", name)  # e.g. FireRing_01_Circle_Red_500.webm
    if m:
        return int(m.group(1)), int(m.group(1))
    return None, None

EXCL_DIR = re.compile(r"/(tokens|actors|icons|careers|talents|spells|popout|banners|handouts|runes|portraits|splash|"
                      r"set-pictures|signs-symbols|items|ui|art|locations|images|misc|spot|other|cults|magic|gm|"
                      r"bestiary|moon-phases|apsjournal|linker|tmp|bubbles|emotes|graphics|libs|fonts|cubemap|coin|"
                      r"foundry_vtt|sfx|dialogs|img|macros|gui|templates|videos|maps|scenes|map-images|blood|blob)/", re.I)

TEX_WORDS = {"texture", "textures", "floor", "floors", "flooring", "rock", "rocks", "dirt", "cave", "sand", "grass", "mud",
             "water", "lava", "brick", "bricks", "stone", "plank", "planks", "cobblestone", "ground", "granite", "marble",
             "wood", "moss", "mossy", "gravel", "soil", "ice", "fire", "vines", "slate", "hay", "noise", "pine", "alpine"}

def seam_stats(im):
    a = im.convert("L")
    w, h = a.size
    if max(w, h) > 768:
        s = 768 / max(w, h)
        a = a.resize((max(8, int(w * s)), max(8, int(h * s))), Image.BOX)
    a = np.asarray(a, dtype=np.float32)
    ih = np.mean(np.abs(np.diff(a, axis=1))) + 1e-3
    iv = np.mean(np.abs(np.diff(a, axis=0))) + 1e-3
    wh = np.mean(np.abs(a[:, 0] - a[:, -1]))
    wv = np.mean(np.abs(a[0, :] - a[-1, :]))
    return round(float(wh / ih), 2), round(float(wv / iv), 2), round(float((ih + iv) / 2), 2)

def alpha_frac(im):
    if im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info):
        a = np.asarray(im.convert("RGBA").getchannel("A").resize((128, 128)))
        return round(float(np.mean(a < 250)), 3)
    return 0.0

t0 = time.time()
records = []
for tag, rp, ap in files:
    low = rp.lower()
    name = os.path.basename(rp)
    rec = {"root": tag, "path": rp, "name": name, "bytes": os.path.getsize(ap)}
    if low.endswith(VIDEO):
        rec["kind"] = "video"
        rec["w"], rec["h"] = vid_px(name)
        records.append(rec); continue
    if low.endswith(".svg"):
        rec["kind"] = "svg"; records.append(rec); continue
    rec["kind"] = "still"
    try:
        with Image.open(ap) as im:
            rec["w"], rec["h"] = im.size
            # texture check only where it can matter
            toks = set(tokens(rp))
            texname = bool(toks & TEX_WORDS)
            excluded = bool(EXCL_DIR.search("/" + rp + "/")) and "fa-free" not in rp
            big = max(im.size) > 4200
            if "JB2A" in rp or "dice-so-nice" in rp or "pdf-pager" in rp or "theatre" in rp:
                pass
            elif (texname or (not excluded and min(im.size) >= 256)) and not big:
                rec["alpha"] = alpha_frac(im)
                if rec["alpha"] <= 0.01 and min(im.size) >= 128:
                    rh, rv, detail = seam_stats(im)
                    rec["seam_h"], rec["seam_v"], rec["detail"] = rh, rv, detail
                rec["texname"] = texname
    except Exception as e:
        rec["error"] = str(e)
    records.append(rec)

print("scanned", len(records), "files in", round(time.time() - t0, 1), "s")
json.dump(records, open(os.path.join(OUT, "raw-records.json"), "w", encoding="utf-8"), indent=0)
