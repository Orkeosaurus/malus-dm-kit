"""Pictures for marking a ready map, and its proof sheet. Token placement Build 2 (2026-11-27, spec #2, brief
project-files/briefs/token-placement.md, "The marking job"). Needs Python 3 with Pillow and numpy, no Foundry.

    python3 tools/marks/sheet.py look  <scene.json> <picture or Data folder> <out.jpg> [--scale 0.25] [--crop x,y,w,h] [--shift dx,dy]
        the picture with the scene's walls drawn on (red walls, blue doors, orange windows, dotted for sight only)
        and a pixel grid labelled in PICTURE pixels, the units marks and ways_in are written in
    python3 tools/marks/sheet.py proof <scene.json> <picture> <out.jpg> --entry <catalogue entry.json> [--places <points.json>]
        the same with the entry's marks over it: solids hatched, areas outlined, rooms and spots named, ways in,
        and the points the placement engine gave (tools/marks/try-marks.mjs), so a look can say whether they are right
    python3 tools/marks/sheet.py align <scene.json> <picture> [--range 96]
        the shift [dx, dy] that lays the walls best on the picture's own lines (a hint: a look decides)

<scene.json> is one scene as tools/marks/foundry_pack.py prints it (or a list of one). The picture is its file, or
Foundry's Data folder (as staged from the PC): then the scene's own background is read from it, and a scene that has
none (a Racooze map built of tiles) is put together from its tiles. Pictures and sheets are map art: keep them out of
the repo (they go in a scratch folder).

Picture pixels are Foundry v14's: the scene rect starts at the padding worked out with the scene's OWN grid size,
less shiftX/shiftY, and the background fills that rect (moved by its textures offset). The Scene Maker keeps the
pack's grid size when it copies a map (open), so a pack's walls sit where its picture is drawn."""
import argparse
import json
import math
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

Image.MAX_IMAGE_PIXELS = None


def load_scene(path):
    sc = json.load(open(path, encoding="utf-8"))
    if isinstance(sc, dict) and "walls" not in sc and len(sc) == 1:
        sc = next(iter(sc.values()))
    return sc[0] if isinstance(sc, list) else sc


def geometry(sc):
    """width, height, grid size, the scene rect's top-left in scene pixels (Foundry v14), and the background."""
    g = sc.get("grid")
    size = g.get("size", 100) if isinstance(g, dict) else (g or 100)
    w, h, pad = sc["width"], sc["height"], sc.get("padding", 0.25)
    px = math.ceil(w * pad / size) * size - (sc.get("shiftX") or 0)
    py = math.ceil(h * pad / size) * size - (sc.get("shiftY") or 0)
    lv = (sc.get("levels") or [{}])[0] or {}
    bg = sc.get("background") or lv.get("background") or {}
    tex = lv.get("textures") or {}
    src = bg.get("src") or sc.get("img")
    return {"w": w, "h": h, "size": size, "x0": px, "y0": py, "src": src, "off": (tex.get("offsetX") or 0, tex.get("offsetY") or 0)}


def walls_in_picture(sc, shift=(0, 0)):
    """Each wall in picture pixels: (x1, y1, x2, y2, kind) where kind is wall, door, secret, window, ethereal."""
    G = geometry(sc)
    out = []
    for wl in sc.get("walls") or []:
        c = wl["c"]
        mv, sg, door = wl.get("move", 20), wl.get("sight", 20), wl.get("door", 0)
        if wl.get("sense") is not None and "sight" not in wl:
            sg = wl["sense"]
        kind = "door" if door == 1 else "secret" if door == 2 else "ethereal" if mv == 0 else "window" if sg in (0, 10, 30, 40) and sg != 20 else "wall"
        out.append((c[0] - G["x0"] + shift[0], c[1] - G["y0"] + shift[1], c[2] - G["x0"] + shift[0], c[3] - G["y0"] + shift[1], kind,
                    wl.get("ds", 0)))
    return out


def picture(sc, path):
    """The picture in picture pixels (the scene rect, w x h). path is the file, or Foundry's Data folder."""
    import os
    from urllib.parse import unquote
    G = geometry(sc)
    if os.path.isdir(path):
        if G["src"]:
            path = os.path.join(path, unquote(G["src"]).lstrip("/"))
        else:
            return tiles_picture(sc, path)
    im = Image.open(path).convert("RGB")
    if im.size != (G["w"], G["h"]):
        im = im.resize((G["w"], G["h"]), Image.LANCZOS)
    if G["off"] != (0, 0):
        out = Image.new("RGB", (G["w"], G["h"]))
        out.paste(im, (int(G["off"][0]), int(G["off"][1])))
        im = out
    return im


def tiles_picture(sc, data):
    """A scene with no background, built of tiles at the ground's elevation (Racooze packs keep a tile's x, y at its
    top-left, as the Scene Maker's open knows): opaque tiles first, then the ones with see-through parts over them."""
    import os
    from urllib.parse import unquote
    G = geometry(sc)
    out = Image.new("RGBA", (G["w"], G["h"]), (0, 0, 0, 255))
    layers = []
    for t in sc.get("tiles") or []:
        src = (t.get("texture") or {}).get("src")
        if not src or (t.get("elevation") or 0) > 0 or t.get("hidden"):
            continue
        im = Image.open(os.path.join(data, unquote(src).lstrip("/"))).convert("RGBA").resize((int(t["width"]), int(t["height"])))
        clear = im.getchannel("A").getextrema()[0] < 255
        layers.append((clear, t.get("sort") or 0, im, int(t["x"] - G["x0"]), int(t["y"] - G["y0"])))
    for clear, _, im, x, y in sorted(layers, key=lambda l: (l[0], l[1])):
        out.alpha_composite(im, (x, y))
    return out.convert("RGB")


def font(n):
    for f in ("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf"):
        try:
            return ImageFont.truetype(f, n)
        except OSError:
            pass
    return ImageFont.load_default()


COL = {"wall": (255, 40, 40), "door": (40, 120, 255), "secret": (200, 0, 200), "window": (255, 160, 0), "ethereal": (255, 255, 255)}


def draw_base(im, walls, scale, crop, step=None):
    x0, y0, cw, ch = crop
    im = im.crop((x0, y0, x0 + cw, y0 + ch)).resize((max(1, int(cw * scale)), max(1, int(ch * scale))), Image.LANCZOS)
    d = ImageDraw.Draw(im, "RGBA")
    step = step or (100 if scale >= 0.5 else 200 if scale >= 0.2 else 500)
    lab = step
    while lab * scale < 150:                # labels far enough apart to read
        lab *= 2
    f = font(max(10, int(14 * min(1.5, scale * 2))))
    T = lambda x, y: ((x - x0) * scale, (y - y0) * scale)
    for gx in range((x0 // step) * step, x0 + cw + 1, step):
        a = 110 if gx % lab == 0 else 45
        d.line([T(gx, y0), T(gx, y0 + ch)], fill=(255, 255, 255, a), width=1)
    for gy in range((y0 // step) * step, y0 + ch + 1, step):
        a = 110 if gy % lab == 0 else 45
        d.line([T(x0, gy), T(x0 + cw, gy)], fill=(255, 255, 255, a), width=1)
    for (a1, b1, a2, b2, kind, ds) in walls:
        wd = 4 if kind == "door" else 3
        d.line([T(a1, b1), T(a2, b2)], fill=COL[kind] + (235,), width=wd)
        if kind == "door":
            mx, my = T((a1 + a2) / 2, (b1 + b2) / 2)
            d.ellipse([mx - 4, my - 4, mx + 4, my + 4], fill=(40, 120, 255, 255) if ds == 0 else (0, 220, 0, 255) if ds == 1 else (0, 0, 0, 255))
    for gx in range(((x0 + lab - 1) // lab) * lab, x0 + cw, lab):
        for gy in range(((y0 + lab - 1) // lab) * lab, y0 + ch, lab):
            x, y = T(gx, gy)
            txt = f"{gx},{gy}"
            d.text((x + 2, y + 1), txt, font=f, fill=(0, 0, 0, 255))
            d.text((x + 1, y), txt, font=f, fill=(255, 255, 0, 255))
    return im, d, T


def poly_of(s):
    if isinstance(s, list):
        x, y, w, h = s
        return [(x, y), (x + w, y), (x + w, y + h), (x, y + h)], None
    if s.get("box"):
        cx, cy, w, h = s["box"][:4]
        r = math.radians(s["box"][4] if len(s["box"]) > 4 else 0)
        c, si = math.cos(r), math.sin(r)
        return [(cx + u * c - v * si, cy + u * si + v * c) for u, v in ((-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2))], s.get("name")
    return [tuple(p) for p in s["poly"]], s.get("name")


def proof(im, d, T, entry, places, scale, cell=100):
    m = entry.get("marks") or {}
    f = font(max(11, int(15 * min(1.4, scale * 2.2))))
    def label(x, y, t, col):
        X, Y = T(x, y)
        d.text((X + 1, Y + 1), t, font=f, fill=(0, 0, 0, 255))
        d.text((X, Y), t, font=f, fill=col)
    for a in m.get("areas") or []:
        pts = [T(*p) for p in a["poly"]]
        d.polygon(pts, outline=(60, 160, 255, 255), fill=(60, 160, 255, 28))
        cx = sum(p[0] for p in a["poly"]) / len(a["poly"]); cy = sum(p[1] for p in a["poly"]) / len(a["poly"])
        label(cx, cy, a["name"], (150, 210, 255, 255))
    for s in m.get("solid") or []:
        pts, name = poly_of(s)
        d.polygon([T(*p) for p in pts], outline=(255, 0, 0, 255), fill=(255, 0, 0, 70) if not (isinstance(s, dict) and s.get("walk")) else (0, 255, 0, 40))
        if name:
            label(pts[0][0], pts[0][1], name, (255, 150, 150, 255))
    for r in m.get("rooms") or []:
        X, Y = T(*r["at"])
        d.ellipse([X - 6, Y - 6, X + 6, Y + 6], fill=(0, 230, 0, 255))
        label(r["at"][0] + 10, r["at"][1] - 10, r["name"].upper(), (120, 255, 120, 255))
    for sp in m.get("spots") or []:
        X, Y = T(*sp["at"])
        rad = 50 * scale
        d.ellipse([X - rad, Y - rad, X + rad, Y + rad], outline=(255, 230, 0, 255), width=2)
        for st in sp.get("seats") or []:
            sx, sy = T(*st)
            d.ellipse([sx - rad * 0.8, sy - rad * 0.8, sx + rad * 0.8, sy + rad * 0.8], outline=(255, 200, 0, 255), width=1)
        label(sp["at"][0] + 30, sp["at"][1] + 10, f'{sp["name"]} ({sp.get("kind") or "-"})', (255, 240, 120, 255))
    for w in entry.get("ways_in") or []:
        X, Y = T(*w["at"])
        d.rectangle([X - 7, Y - 7, X + 7, Y + 7], fill=(220, 0, 255, 255))
        label(w["at"][0] + 12, w["at"][1] + 12, "IN: " + w["name"], (240, 160, 255, 255))
    for p in places or []:
        X, Y = T(p["x"], p["y"])
        rad = cell / 2 * scale * (p.get("size") or 1)   # a token is size cells of the scene's own grid
        d.rectangle([X - rad, Y - rad, X + rad, Y + rad], outline=(0, 255, 255, 255), width=3)
        label(p["x"] - 45, p["y"] - 45, p.get("who", "?"), (0, 255, 255, 255))


def align(sc, im, rng=96, step=4):
    g = np.asarray(im.convert("L").resize((im.width // 2, im.height // 2)), dtype=np.float32)
    gx = np.zeros_like(g); gy = np.zeros_like(g)
    gx[:, 1:-1] = g[:, 2:] - g[:, :-2]
    gy[1:-1, :] = g[2:, :] - g[:-2, :]
    mag = np.hypot(gx, gy)
    k = 4                                   # a small box blur, so a wall line near a painted edge still scores
    c = np.cumsum(np.cumsum(np.pad(mag, ((k + 1, k), (k + 1, k))), 0), 1)
    mag = (c[2 * k + 1:, 2 * k + 1:] - c[:-2 * k - 1, 2 * k + 1:] - c[2 * k + 1:, :-2 * k - 1] + c[:-2 * k - 1, :-2 * k - 1])
    pts = []
    for (a1, b1, a2, b2, kind, ds) in walls_in_picture(sc):
        if kind not in ("wall", "window"):
            continue
        L = math.hypot(a2 - a1, b2 - b1)
        for t in np.linspace(0, 1, max(2, int(L / 8))):
            pts.append((a1 + (a2 - a1) * t, b1 + (b2 - b1) * t))
    if not pts:
        return None
    P = np.array(pts) / 2
    H, W = mag.shape
    best, base = None, None
    for dx in range(-rng, rng + 1, step):
        for dy in range(-rng, rng + 1, step):
            q = (P + (dx / 2, dy / 2)).round().astype(int)
            ok = (q[:, 0] >= 0) & (q[:, 0] < W) & (q[:, 1] >= 0) & (q[:, 1] < H)
            s = mag[q[ok, 1], q[ok, 0]].mean() if ok.any() else 0
            if dx == 0 and dy == 0:
                base = s
            if best is None or s > best[0]:
                best = (s, dx, dy)
    return {"shift": [best[1], best[2]], "score": round(float(best[0]), 1), "at_zero": round(float(base), 1),
            "gain": round(float(best[0] / base), 2) if base else None, "points": len(pts)}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("mode", choices=["look", "proof", "align"])
    ap.add_argument("scene")
    ap.add_argument("picture")
    ap.add_argument("out", nargs="?")
    ap.add_argument("--scale", type=float, default=None)
    ap.add_argument("--crop", default=None)
    ap.add_argument("--shift", default="0,0")
    ap.add_argument("--entry", default=None)
    ap.add_argument("--places", default=None)
    ap.add_argument("--range", type=int, default=96)
    ap.add_argument("--step", type=int, default=None)
    a = ap.parse_args()
    sc = load_scene(a.scene)
    im = picture(sc, a.picture)
    if a.mode == "align":
        print(json.dumps(align(sc, im, a.range)))
        return
    shift = tuple(int(v) for v in a.shift.split(","))
    entry = json.load(open(a.entry, encoding="utf-8")) if a.entry else {}
    if entry.get("shift") and a.shift == "0,0":
        shift = tuple(entry["shift"])
    crop = tuple(int(v) for v in a.crop.split(",")) if a.crop else (0, 0, im.width, im.height)
    scale = a.scale or min(1.0, 1500 / max(crop[2], crop[3]))
    out, d, T = draw_base(im, walls_in_picture(sc, shift), scale, crop, a.step)
    if a.mode == "proof":
        proof(out, d, T, entry, json.load(open(a.places)) if a.places else None, scale, geometry(sc)["size"])
    out.save(a.out, quality=88)
    print(f"{a.out}  {out.width}x{out.height}  scale {scale:.3f}  crop {crop}")


if __name__ == "__main__":
    sys.exit(main())
