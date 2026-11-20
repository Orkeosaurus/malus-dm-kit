"""Region travel: a picture of a travel map around a point, with the pins and the PCs drawn on it
(2026-11-20, thread "Build region-map travel"; brief: "Frohnbach's pin and the picture for Dustin").

Run by place-party.mjs (never by hand):  python picture.py <job.json>
job.json: {"out": "<file.jpg>", "file": "<the map's picture>", "m": [a, b, c, d, e, f] (per cent of the picture to world),
           "at": [wx, wy] (the middle), "miles": <width shown>, "mpp": <miles per world px>,
           "marks": [{"name", "w": [wx, wy], "kind": "visited" | "heard" | "pc", "colour": "#rrggbb"}]}
Draws only what the map's picture shows plus the marks, so it can go to Dustin (no hidden thing is on it).
Prints one JSON line.
"""
import json
import sys

from PIL import Image, ImageDraw, ImageFont

Image.MAX_IMAGE_PIXELS = None
OUT_W = 1600


def font(size):
    for f in (r"C:\Windows\Fonts\georgiab.ttf", r"C:\Windows\Fonts\arialbd.ttf", "DejaVuSans-Bold.ttf"):
        try:
            return ImageFont.truetype(f, size)
        except Exception:
            pass
    try:
        return ImageFont.load_default(size=size)
    except Exception:
        return ImageFont.load_default()


def invert(m):
    a, b, c, d, e, f = m
    det = a * e - b * d
    return [e / det, -b / det, (b * f - c * e) / det, -d / det, a / det, (c * d - a * f) / det]


def main():
    job = json.load(open(sys.argv[1], encoding="utf-8"))
    pic = Image.open(job["file"]).convert("RGB")
    W, H = pic.size
    ia, ib, ic, id_, ie, if_ = invert(job["m"])

    def px(w):          # world point to picture px
        u = ia * w[0] + ib * w[1] + ic
        v = id_ * w[0] + ie * w[1] + if_
        return u / 100 * W, v / 100 * H

    cx, cy = px(job["at"])
    # world px across the crop, then picture px across (the map's own scale along x)
    span_w = float(job["miles"]) / float(job["mpp"])
    x0, _ = px([job["at"][0] - span_w / 2, job["at"][1]])
    x1, _ = px([job["at"][0] + span_w / 2, job["at"][1]])
    half = max(300, abs(x1 - x0) / 2)
    hh = half * 0.7
    box = (int(max(0, cx - half)), int(max(0, cy - hh)), int(min(W, cx + half)), int(min(H, cy + hh)))
    crop = pic.crop(box)
    k = OUT_W / crop.width
    img = crop.resize((OUT_W, max(1, int(crop.height * k))), Image.LANCZOS)
    d = ImageDraw.Draw(img)
    f_pin, f_pc = font(26), font(22)
    P = lambda w: ((px(w)[0] - box[0]) * k, (px(w)[1] - box[1]) * k)
    pcs = [m for m in job.get("marks", []) if m.get("kind") == "pc"]
    for m in job.get("marks", []):
        if m.get("kind") == "pc":
            continue
        x, y = P(m["w"])
        heard = m.get("kind") == "heard"
        r = 11 if heard else 15
        d.ellipse([x - r, y - r, x + r, y + r], fill=(140, 140, 140) if heard else (230, 200, 120), outline=(20, 13, 8), width=3)
        t = m["name"] + (" (heard of)" if heard else "")
        tw = d.textlength(t, font=f_pin)
        d.rectangle([x - tw / 2 - 10, y + r + 4, x + tw / 2 + 10, y + r + 40], fill=(20, 13, 8),
                    outline=(138, 132, 120) if heard else (201, 168, 106), width=3)
        d.text((x - tw / 2, y + r + 8), t, font=f_pin, fill=(200, 200, 200) if heard else (243, 230, 196))
    # PCs standing together are fanned in a ring, as on the table
    for i, m in enumerate(pcs):
        x, y = P(m["w"])
        n = len(pcs)
        if n > 1:
            import math
            a = -math.pi / 2 + 2 * math.pi * i / n
            x, y = x + 34 * math.cos(a), y + 34 * math.sin(a)
        col = m.get("colour") or "#c9a86a"
        d.ellipse([x - 18, y - 18, x + 18, y + 18], fill=col, outline=(255, 255, 255), width=3)
        ini = m["name"][:1]
        iw = d.textlength(ini, font=f_pc)
        d.text((x - iw / 2, y - 13), ini, font=f_pc, fill=(0, 0, 0))
    if pcs:
        key = ", ".join(f"{m['name']}" for m in pcs)
        d.rectangle([0, img.height - 44, OUT_W, img.height], fill=(20, 13, 8))
        d.text((14, img.height - 38), f"Party: {key}.  About {round(float(job['miles']))} miles across.", font=f_pc, fill=(243, 230, 196))
    img.save(job["out"], "JPEG", quality=88)
    print(json.dumps({"out": job["out"], "size": list(img.size), "box": list(box), "picture": [W, H]}))


if __name__ == "__main__":
    main()
