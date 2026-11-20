"""Region travel, first PC step: pictures to look at (2026-11-20, thread "Build region-map travel").
Brief: project-files/briefs/region-travel.md, "The world sheet" and "Tying the official maps".

Run by look.mjs (never by hand):  python look.py <job.json>
job.json: {"out": "<folder>", "sheet": "<the world sheet's file or null>",
           "maps": [{"id": "reikland", "path": "<file>"}, ...]}

Writes only into <out> (outside the repo, beside the sheet: premium art and the fan map never go in the
repo) and prints one JSON line with what it found and wrote:
  sheet-overview.jpg          the whole sheet at 1/8 (JPEG draft decode, cheap)
  sheet-grid.jpg              the whole sheet 1600 px wide, a line every 1000 sheet px, labelled in thousands
  sheet-q-r<row>-c<col>.jpg   the sheet at 1/4 in tiles of 1500 px (6000 sheet px), a line every 500
  sheet-h-r<row>-c<col>.jpg   the sheet at 1/2 in tiles of 1500 px (3000 sheet px), a line every 250
  <id>-grid.jpg               each official map 1600 px wide, a line every 5 per cent
  <id>-r<row>-c<col>.jpg      each official map at full size in tiles of 1400 px, a line every 2 per cent
Labels are sheet pixels on the sheet and per cent across / down on the maps, so a town read off a tile has
its coordinates without arithmetic.
"""
import json
import math
import os
import sys

from PIL import Image, ImageDraw, ImageFont

Image.MAX_IMAGE_PIXELS = None
TILE = 1500


def font(size):
    for f in (r"C:\Windows\Fonts\arialbd.ttf", r"C:\Windows\Fonts\arial.ttf", "DejaVuSans-Bold.ttf"):
        try:
            return ImageFont.truetype(f, size)
        except Exception:
            pass
    try:
        return ImageFont.load_default(size=size)
    except Exception:
        return ImageFont.load_default()


def grid(img, rect, step, fmt, size=18, color=(255, 40, 40)):
    """Lines over img, which shows rect = (x0, y0, x1, y1) in the caller's units, every `step` units,
    each labelled at the top and left edges and once more half way."""
    d = ImageDraw.Draw(img)
    f = font(size)
    x0, y0, x1, y1 = rect
    sx = img.width / (x1 - x0)
    sy = img.height / (y1 - y0)
    k = math.ceil(x0 / step)
    while k * step <= x1:
        px = (k * step - x0) * sx
        d.line([(px, 0), (px, img.height)], fill=color, width=1)
        for ly in (2, img.height / 2):
            d.text((px + 3, ly), fmt(k * step), font=f, fill=(255, 255, 0), stroke_width=3, stroke_fill=(0, 0, 0))
        k += 1
    k = math.ceil(y0 / step)
    while k * step <= y1:
        py = (k * step - y0) * sy
        d.line([(0, py), (img.width, py)], fill=color, width=1)
        for lx in (2, img.width / 2):
            d.text((lx, py + 2), fmt(k * step), font=f, fill=(0, 255, 255), stroke_width=3, stroke_fill=(0, 0, 0))
        k += 1
    return img


def save(img, out, name, wrote):
    p = os.path.join(out, name)
    img.convert("RGB").save(p, "JPEG", quality=85)
    wrote.append(name)


def open_scaled(path, factor):
    """The picture decoded at 1/factor (JPEG draft decode for 2, 4, 8; a resize otherwise)."""
    im = Image.open(path)
    full = im.size
    if im.format == "JPEG" and factor in (2, 4, 8):
        im.draft("RGB", (full[0] // factor, full[1] // factor))
        im = im.convert("RGB")
    else:
        im = im.convert("RGB")
        if factor != 1:
            im = im.resize((max(1, full[0] // factor), max(1, full[1] // factor)), Image.LANCZOS)
    return im, full


def thousands(v):
    return f"{v / 1000:g}k"


def sheet_look(path, out, wrote, force=False):
    info = {"file": path, "bytes": os.path.getsize(path)}
    with Image.open(path) as im:
        info.update(format=im.format, mode=im.mode, width=im.size[0], height=im.size[1],
                    dpi=[float(v) for v in im.info["dpi"]] if im.info.get("dpi") else None, progressive=bool(im.info.get("progressive") or im.info.get("progression")))
        W, H = im.size
    ov, _ = open_scaled(path, 8)
    info["overview"] = list(ov.size)
    save(ov, out, "sheet-overview.jpg", wrote)
    g = ov.resize((1600, round(1600 * ov.height / ov.width)), Image.LANCZOS)
    save(grid(g, (0, 0, W, H), 1000, thousands, 14), out, "sheet-grid.jpg", wrote)
    # the four edges, a strip each at 1/8, to judge borders, a frame or a watermark
    edges = {}
    for name, box in (("top", (0, 0, ov.width, 60)), ("bottom", (0, ov.height - 60, ov.width, ov.height)),
                      ("left", (0, 0, 60, ov.height)), ("right", (ov.width - 60, 0, ov.width, ov.height))):
        edges[name] = list(ov.crop(box).resize((1, 1), Image.BOX).getpixel((0, 0)))
    info["edgeMeanRGB"] = edges
    del ov, g
    for factor, tag, step in ((4, "q", 500), (2, "h", 250)):
        span = TILE * factor
        rows, cols = math.ceil(H / span), math.ceil(W / span)
        info[f"tiles_{tag}"] = {"rows": rows, "cols": cols, "sheetPxPerTile": span}
        last = os.path.join(out, f"sheet-{tag}-r{rows - 1}-c{cols - 1}.jpg")
        if not force and os.path.exists(last) and os.path.getmtime(last) >= os.path.getmtime(path):
            info[f"tiles_{tag}"]["kept"] = True              # made by an earlier run from the same sheet
            continue
        im, _ = open_scaled(path, factor)
        for r in range(rows):
            for c in range(cols):
                box = (c * TILE, r * TILE, min(im.width, (c + 1) * TILE), min(im.height, (r + 1) * TILE))
                tile = im.crop(box)
                rect = (box[0] * factor, box[1] * factor, box[2] * factor, box[3] * factor)
                save(grid(tile, rect, step, lambda v: str(int(v)), 18), out, f"sheet-{tag}-r{r}-c{c}.jpg", wrote)
        del im
    return info


def map_look(m, out, wrote):
    path, mid = m["path"], m["id"]
    info = {"id": mid, "file": path}
    if not path or not os.path.exists(path):
        info["error"] = "file not found"
        return info
    im = Image.open(path).convert("RGB")
    W, H = im.size
    info.update(width=W, height=H, bytes=os.path.getsize(path))
    g = im.resize((1600, round(1600 * H / W)), Image.LANCZOS)
    pct = lambda v: f"{v:g}%"
    save(grid(g, (0, 0, 100, 100), 5, pct, 14), out, f"{mid}-grid.jpg", wrote)
    t = 1400
    rows, cols = math.ceil(H / t), math.ceil(W / t)
    for r in range(rows):
        for c in range(cols):
            box = (c * t, r * t, min(W, (c + 1) * t), min(H, (r + 1) * t))
            rect = (box[0] / W * 100, box[1] / H * 100, box[2] / W * 100, box[3] / H * 100)
            save(grid(im.crop(box), rect, 2, pct, 18), out, f"{mid}-r{r}-c{c}.jpg", wrote)
    info["tiles"] = {"rows": rows, "cols": cols, "px": t}
    return info


def main():
    job = json.load(open(sys.argv[1], encoding="utf-8"))
    out = job["out"]
    os.makedirs(out, exist_ok=True)
    wrote, res = [], {"out": out}
    if job.get("sheet"):
        try:
            res["sheet"] = sheet_look(job["sheet"], out, wrote, bool(job.get("force")))
        except Exception as e:
            res["sheet"] = {"file": job["sheet"], "error": f"{type(e).__name__}: {e}"}
    res["maps"] = []
    for m in job.get("maps", []):
        try:
            res["maps"].append(map_look(m, out, wrote))
        except Exception as e:
            res["maps"].append({"id": m.get("id"), "file": m.get("path"), "error": f"{type(e).__name__}: {e}"})
    res["wrote"] = len(wrote)
    print(json.dumps(res, default=str))


if __name__ == "__main__":
    main()
