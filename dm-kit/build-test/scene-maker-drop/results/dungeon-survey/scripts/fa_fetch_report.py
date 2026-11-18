"""Report + contact sheets for the FA free dungeon fetch (fa-fetch-dungeon.py).
Usage: python -I fa_fetch_report.py PICK.json FA_FREE_DIR RESULTS_DIR SHOTS_DIR
PICK.json = fa-fetch-dungeon.py --list output. Writes RESULTS_DIR/fa-fetch.json and
SHOTS_DIR/fetched-*.jpg (JPEG, < 1 MB each), prints a summary for fa-fetch.md.
"""
import collections, json, os, re, sys
from PIL import Image, ImageDraw, ImageFont

pick_path, fa_dir, res_dir, shots_dir = sys.argv[1:5]
pick = json.load(open(pick_path, encoding="utf-8"))
files = pick["files"]
os.makedirs(shots_dir, exist_ok=True)

FONT = r"C:\Windows\Fonts\arial.ttf"
f_small = ImageFont.truetype(FONT, 10)
f_head = ImageFont.truetype(FONT, 18)
f_sub = ImageFont.truetype(FONT, 12)


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def squares_from_name(path):
    m = re.search(r"_(\d+)x(\d+)$", path.rsplit("/", 1)[-1])
    return [int(m.group(1)), int(m.group(2))] if m else None


# ---- per-file facts -----------------------------------------------------------------------
missing = []
for f in files:
    local = os.path.join(fa_dir, *f["path"].split("/")) + f["ext"]
    f["file"] = "assets/fa-free/" + f["path"] + f["ext"]
    f["squares"] = squares_from_name(f["path"])
    f["on_disk"] = os.path.exists(local) and os.path.getsize(local) == f["bytes"]
    f["px"] = None
    if f["on_disk"]:
        try:
            with Image.open(local) as im:
                f["px"] = list(im.size)
        except Exception as e:
            f["px_error"] = str(e)
    else:
        missing.append(f["path"])

# ---- contact sheets -----------------------------------------------------------------------
# Textures: 8 x 6 cells of 150 px. Pieces: 14 x 10 cells of 104 px on a checker so
# transparent edges show. Every cell: picture, then name (2 lines) and size.
LAYOUT = {"texture": (8, 6, 150), "piece": (14, 10, 104)}
checker_cache = {}


def checker(n):
    if n not in checker_cache:
        c = Image.new("RGB", (n, n), (92, 92, 92))
        d = ImageDraw.Draw(c)
        s = 8
        for y in range(0, n, s):
            for x in range(0, n, s):
                if (x // s + y // s) % 2:
                    d.rectangle([x, y, x + s - 1, y + s - 1], fill=(112, 112, 112))
        checker_cache[n] = c
    return checker_cache[n].copy()


def wrap(name, width_px):
    words, lines, cur = name.replace("_", "_\u200b").split("\u200b"), [], ""
    for w in words:
        if f_small.getlength(cur + w) <= width_px or not cur:
            cur += w
        else:
            lines.append(cur)
            cur = w
    lines.append(cur)
    if len(lines) > 2:
        rest = "".join(lines[1:])
        while f_small.getlength("…" + rest) > width_px and len(rest) > 4:
            rest = rest[1:]
        lines = [lines[0], "…" + rest]
    return lines


groups = collections.OrderedDict()
for f in files:
    groups.setdefault((f["category"], f["label"]), []).append(f)

sheets = []
for (cat, label), items in groups.items():
    cols, rows, cell = LAYOUT[cat]
    per = cols * rows
    pages = (len(items) + per - 1) // per
    for p in range(pages):
        chunk = items[p * per:(p + 1) * per]
        ch = cell + 30
        W, H = cols * cell + (cols + 1) * 4, 58 + rows * (ch + 4)
        used_rows = (len(chunk) + cols - 1) // cols
        H = 58 + used_rows * (ch + 4)
        sheet = Image.new("RGB", (W, H), (24, 24, 26))
        d = ImageDraw.Draw(sheet)
        kind = "tiling textures" if cat == "texture" else "pieces (tiles placed singly)"
        d.text((8, 6), f"FA free: {label}  ({kind})", font=f_head, fill=(235, 225, 200))
        folders = sorted({x["path"].split("/")[0] + "/" + x["path"].split("/")[1] for x in chunk})
        d.text((8, 30), f"sheet {p + 1} of {pages}, {len(chunk)} of {len(items)} files.  "
               f"Data/assets/fa-free/{', '.join(folders)[:150]}", font=f_sub, fill=(170, 170, 170))
        name = f"fetched-{'tex' if cat == 'texture' else 'pcs'}-{slug(label)}-{p + 1}.jpg"
        for n, f in enumerate(chunk):
            x = 4 + (n % cols) * (cell + 4)
            y = 58 + (n // cols) * (ch + 4)
            local = os.path.join(fa_dir, *f["path"].split("/")) + f["ext"]
            tile = checker(cell) if cat == "piece" else Image.new("RGB", (cell, cell), (40, 40, 40))
            try:
                with Image.open(local) as im:
                    im.draft("RGB", (cell * 2, cell * 2))
                    im = im.convert("RGBA")
                    if cat == "texture":
                        # a square crop of one corner, so the grain and scale read true
                        s = min(im.size)
                        im = im.crop((0, 0, s, s))
                    im.thumbnail((cell - 4, cell - 4), Image.LANCZOS)
                    tile.paste(im, ((cell - im.size[0]) // 2, (cell - im.size[1]) // 2), im)
            except Exception:
                ImageDraw.Draw(tile).text((6, cell // 2), "missing", font=f_small, fill=(255, 80, 80))
            sheet.paste(tile, (x, y))
            base = f["path"].rsplit("/", 1)[-1]
            base = re.sub(r"_\d+x\d+$", "", base)
            for li, line in enumerate(wrap(base, cell - 2)):
                d.text((x + 1, y + cell + 1 + li * 11), line, font=f_small, fill=(220, 220, 220))
            sq = f["squares"] or f["grid"]
            px = f["px"] or ["?", "?"]
            tag = f"{sq[0]}x{sq[1]} sq  {px[0]}x{px[1]}" if sq else f"{px[0]}x{px[1]} px"
            d.text((x + 1, y + cell + 23), tag, font=f_small, fill=(150, 190, 150))
            f["sheet"] = name
            f["cell"] = n + 1
        out = os.path.join(shots_dir, name)
        q = 82
        while True:
            sheet.save(out, "JPEG", quality=q, optimize=True)
            if os.path.getsize(out) < 1_000_000 or q <= 40:
                break
            q -= 8
        sheets.append({"sheet": name, "label": label, "category": cat, "files": len(chunk),
                       "bytes": os.path.getsize(out), "quality": q})

# ---- fa-fetch.json -----------------------------------------------------------------------
out_files = []
for f in files:
    out_files.append({
        "file": f["file"], "category": f["category"], "label": f["label"],
        "squares": f["squares"], "fa_grid": f["grid"], "px": f["px"], "tiles": f["tiles"],
        "bytes": f["bytes"], "fa_class": f["asset_class"], "sheet": f.get("sheet"), "cell": f.get("cell"),
    })
summary = collections.OrderedDict()
for (cat, label), items in groups.items():
    summary[label] = {"category": cat, "files": len(items), "mb": round(sum(i["bytes"] for i in items) / 1048576, 1),
                      "folders": sorted({"/".join(i["path"].split("/")[:-1]) for i in items})}
doc = {
    "made": "2026-11-18",
    "source": "Forgotten Adventures public free_assets bucket; file list from FA's own inventory "
              f"(FA Nexus manifest {pick['inventory']}), tier 'free' only. Fetched by Malus DM/foundry/fa-fetch-dungeon.py.",
    "root": "Data/assets/fa-free (paths below are relative to Data, FA's own folder layout)",
    "scale": "FA art is 200 px per square; Malus maps are 100 px per 2 yards, so a square drawn at 100 px = 2 yd.",
    "fields": {"squares": "size in squares from the file name (null when the name has none: textures, paths)",
               "fa_grid": "FA's own size in squares from its inventory", "px": "pixel width, height",
               "tiles": "true = a seamless tiling texture; false = a piece placed on its own",
               "sheet/cell": "where it is on the contact sheets in shots/dungeon-survey"},
    "total_files": len(files), "total_mb": round(sum(f["bytes"] for f in files) / 1048576, 1),
    "missing_on_disk": missing, "summary": summary, "sheets": sheets, "files": out_files,
}
json.dump(doc, open(os.path.join(res_dir, "fa-fetch.json"), "w", encoding="utf-8"), indent=1)
print(json.dumps({"files": len(files), "mb": doc["total_mb"], "missing": len(missing), "sheets": len(sheets),
                  "max_sheet_kb": max(s["bytes"] for s in sheets) // 1024}, indent=1))
for k, v in summary.items():
    print(f"{v['category']:8s} {k:32s} {v['files']:5d} {v['mb']:6.1f} MB")
