"""Region travel: the proof of each map's tie to the world sheet (2026-11-20, thread "Build region-map travel").
Brief: project-files/briefs/region-travel.md, "2. Tying the official maps": "the PC step draws a proof (the child
map's outline and its tie towns drawn on the world sheet) and Claude looks at it".

Run by proof.mjs (never by hand):  python proof.py <job.json>
job.json: {"out": "<folder>", "sheet": "<the sheet's file>", "sheetSize": [W, H],
           "maps": [{"id", "file": "<the map's picture>", "m": [a, b, c, d, e, f], "ties": [{name, here, world}]}]}
For each map writes into <out>:
  proof-<id>.jpg        the sheet around the map, the map's own picture laid over it at 45% through its fit, its outline,
                        and each tie: a red ring where the town is on the sheet, a cyan cross where the fit puts it
  proof-<id>-sheet.jpg  the same piece of the sheet with the outline and the ties only (to read the sheet's own names)
Prints one JSON line.
"""
import json
import os
import sys

from PIL import Image, ImageDraw, ImageFont

Image.MAX_IMAGE_PIXELS = None
OUT_W = 2400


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


def to_world(m, u, v):
    return m[0] * u + m[1] * v + m[2], m[3] * u + m[4] * v + m[5]


def invert(m):
    a, b, c, d, e, f = m
    det = a * e - b * d
    return [e / det, -b / det, (b * f - c * e) / det, -d / det, a / det, (c * d - a * f) / det]


def load_sheet(path, factor):
    im = Image.open(path)
    W, H = im.size
    if im.format == "JPEG" and factor in (2, 4, 8):
        im.draft("RGB", (W // factor, H // factor))
    im = im.convert("RGB")
    return im, W, H


def main():
    job = json.load(open(sys.argv[1], encoding="utf-8"))
    out = job["out"]
    os.makedirs(out, exist_ok=True)
    sheet, W, H = load_sheet(job["sheet"], 2)
    sf = sheet.width / W                              # loaded px per sheet px
    res = {"maps": []}
    f = font(26)
    for mp in job["maps"]:
        try:
            m = mp["m"]
            corners = [to_world(m, u, v) for u, v in ((0, 0), (100, 0), (100, 100), (0, 100))]
            xs, ys = [c[0] for c in corners], [c[1] for c in corners]
            pad = 0.15 * max(max(xs) - min(xs), max(ys) - min(ys))
            bx, by = max(0, min(xs) - pad), max(0, min(ys) - pad)
            ex, ey = min(W, max(xs) + pad), min(H, max(ys) + pad)
            crop = sheet.crop((int(bx * sf), int(by * sf), int(ex * sf), int(ey * sf)))
            k = OUT_W / (ex - bx)                     # output px per sheet px
            base = crop.resize((OUT_W, max(1, int((ey - by) * k))), Image.LANCZOS)
            P = lambda wx, wy: ((wx - bx) * k, (wy - by) * k)
            plain = base.copy()
            over = base.convert("RGBA")
            if mp.get("file") and os.path.exists(mp["file"]):
                pic = Image.open(mp["file"]).convert("RGBA")
                pw, ph = pic.size
                ia, ib, ic, id_, ie, if_ = invert(m)
                coeffs = ((pw / 100) * ia / k, (pw / 100) * ib / k, (pw / 100) * (ia * bx + ib * by + ic),
                          (ph / 100) * id_ / k, (ph / 100) * ie / k, (ph / 100) * (id_ * bx + ie * by + if_))
                warped = pic.transform(over.size, Image.AFFINE, coeffs, resample=Image.BILINEAR, fillcolor=(0, 0, 0, 0))
                alpha = warped.getchannel("A").point(lambda a: int(a * 0.45))
                warped.putalpha(alpha)
                over = Image.alpha_composite(over, warped)
            else:
                res.setdefault("warnings", []).append(f"{mp['id']}: picture not found ({mp.get('file')})")
            for img in (over, plain):
                d = ImageDraw.Draw(img)
                d.line([P(*c) for c in corners] + [P(*corners[0])], fill=(255, 220, 0), width=3)
                for t in mp.get("ties", []):
                    wx, wy = t["world"]
                    gx, gy = to_world(m, *t["here"])
                    x, y = P(wx, wy)
                    gx, gy = P(gx, gy)
                    d.ellipse([x - 15, y - 15, x + 15, y + 15], outline=(255, 30, 30), width=4)
                    d.line([gx - 13, gy, gx + 13, gy], fill=(0, 255, 255), width=4)
                    d.line([gx, gy - 13, gx, gy + 13], fill=(0, 255, 255), width=4)
                    d.text((x + 18, y - 14), t.get("name", "?"), font=f, fill=(255, 255, 255), stroke_width=3, stroke_fill=(0, 0, 0))
            over.convert("RGB").save(os.path.join(out, f"proof-{mp['id']}.jpg"), "JPEG", quality=85)
            plain.save(os.path.join(out, f"proof-{mp['id']}-sheet.jpg"), "JPEG", quality=85)
            res["maps"].append({"id": mp["id"], "crop": [round(bx), round(by), round(ex), round(ey)], "size": list(base.size)})
        except Exception as e:
            res["maps"].append({"id": mp.get("id"), "error": f"{type(e).__name__}: {e}"})
    print(json.dumps(res))


if __name__ == "__main__":
    main()
