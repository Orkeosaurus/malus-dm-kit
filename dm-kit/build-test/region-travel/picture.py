"""Region travel: a picture of a travel map around a point, with the pins and the PCs drawn on it
(2026-11-20, thread "Build region-map travel"; brief: "Frohnbach's pin and the picture for Dustin").

Run by place-party.mjs (never by hand):  python picture.py <job.json>
job.json: {"out": "<file.jpg>", "file": "<the map's picture>", "at": [u, v] (the middle, per cent of the picture),
           "half": <half the width shown, per cent of the picture's width>,
           "map_miles": <miles across the whole picture by the map's own scale, for the legend>,
           "marks": [{"name", "at": [u, v], "kind": "visited" | "heard" | "pc", "colour": "#rrggbb"}]}
place-party.mjs works the per cents out in Foundry through the map's fit (its warp too), so nothing here knows the fit.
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


def main():
    job = json.load(open(sys.argv[1], encoding="utf-8"))
    pic = Image.open(job["file"]).convert("RGB")
    W, H = pic.size

    def px(at):         # per cent of the picture to picture px
        return at[0] / 100 * W, at[1] / 100 * H

    cx, cy = px(job["at"])
    half = max(300, float(job["half"]) / 100 * W)
    hh = half * 0.7
    box = (int(max(0, cx - half)), int(max(0, cy - hh)), int(min(W, cx + half)), int(min(H, cy + hh)))
    crop = pic.crop(box)
    k = OUT_W / crop.width
    img = crop.resize((OUT_W, max(1, int(crop.height * k))), Image.LANCZOS)
    d = ImageDraw.Draw(img)
    f_pin, f_pc = font(26), font(22)
    P = lambda at: ((px(at)[0] - box[0]) * k, (px(at)[1] - box[1]) * k)
    pcs = [m for m in job.get("marks", []) if m.get("kind") == "pc"]
    for m in job.get("marks", []):
        if m.get("kind") == "pc":
            continue
        x, y = P(m["at"])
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
        x, y = P(m["at"])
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
        miles = (box[2] - box[0]) / W * float(job["map_miles"])          # what the crop really shows (it stops at the edges)
        d.text((14, img.height - 38), f"Party: {key}.  About {round(miles)} miles across.", font=f_pc, fill=(243, 230, 196))
    img.save(job["out"], "JPEG", quality=88)
    print(json.dumps({"out": job["out"], "size": list(img.size), "box": list(box), "picture": [W, H]}))


if __name__ == "__main__":
    main()
