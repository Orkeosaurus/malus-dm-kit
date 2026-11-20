"""Region travel: the proof of each map's tie to the world sheet (2026-11-20, thread "Build region-map travel").
Brief: project-files/briefs/region-travel.md, "2. Tying the official maps": "the PC step draws a proof (the child
map's outline and its tie towns drawn on the world sheet) and Claude looks at it".

Run by proof.mjs (never by hand):  python proof.py <job.json>
job.json: {"out": "<folder>", "sheet": "<the sheet's file>",
           "maps": [{"id", "file": "<the map's picture>", "box": [x0, y0, x1, y1] (sheet px around the map),
                     "outline": [[wx, wy], ...] (the map's edge on the sheet),
                     "mesh": {"nx", "ny", "uv": [[u, v] | null, ...]} ((nx+1) x (ny+1) points over the box, row by row:
                             where each is on the map's picture, per cent),
                     "ties": [{"name", "world": [wx, wy], "fit": [wx, wy], "loo": [wx, wy] | null}]}]}
proof.mjs works all of it out through the map's fit (its affine part and its warp), so nothing here knows the fit.
For each map writes into <out>:
  proof-<id>.jpg        the sheet around the map with the map's own picture laid over it at 45% through its fit, its
                        outline, and each tie: a red ring where the town is on the sheet, a cyan cross where the fit puts
                        it, and a small magenta dot where the other ties alone put it (left out of the fit)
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
            bx, by, ex, ey = mp["box"]
            crop = sheet.crop((int(bx * sf), int(by * sf), int(ex * sf), int(ey * sf)))
            k = OUT_W / (ex - bx)                     # output px per sheet px
            base = crop.resize((OUT_W, max(1, int((ey - by) * k))), Image.LANCZOS)
            P = lambda w: ((w[0] - bx) * k, (w[1] - by) * k)
            plain = base.copy()
            over = base.convert("RGBA")
            if mp.get("file") and os.path.exists(mp["file"]):
                pic = Image.open(mp["file"]).convert("RGBA")
                pw, ph = pic.size
                nx, ny, uv = mp["mesh"]["nx"], mp["mesh"]["ny"], mp["mesh"]["uv"]
                xs = [round(i * over.width / nx) for i in range(nx + 1)]
                ys = [round(j * over.height / ny) for j in range(ny + 1)]
                src = lambda i, j: uv[j * (nx + 1) + i]
                mesh = []
                for j in range(ny):
                    for i in range(nx):
                        q = [src(i, j), src(i, j + 1), src(i + 1, j + 1), src(i + 1, j)]   # PIL: NW, SW, SE, NE
                        if any(c is None for c in q) or xs[i + 1] <= xs[i] or ys[j + 1] <= ys[j]:
                            continue
                        mesh.append(((xs[i], ys[j], xs[i + 1], ys[j + 1]),
                                     tuple(v for c in q for v in (c[0] / 100 * pw, c[1] / 100 * ph))))
                warped = pic.transform(over.size, Image.MESH, mesh, resample=Image.BILINEAR, fillcolor=(0, 0, 0, 0))
                alpha = warped.getchannel("A").point(lambda a: int(a * 0.45))
                warped.putalpha(alpha)
                over = Image.alpha_composite(over, warped)
            else:
                res.setdefault("warnings", []).append(f"{mp['id']}: picture not found ({mp.get('file')})")
            for img in (over, plain):
                d = ImageDraw.Draw(img)
                edge = [P(w) for w in mp["outline"]]
                d.line(edge + [edge[0]], fill=(255, 220, 0), width=3)
                for t in mp.get("ties", []):
                    x, y = P(t["world"])
                    gx, gy = P(t["fit"])
                    if t.get("loo"):
                        lx, ly = P(t["loo"])
                        d.line([x, y, lx, ly], fill=(255, 60, 255), width=2)
                        d.ellipse([lx - 6, ly - 6, lx + 6, ly + 6], fill=(255, 60, 255), outline=(0, 0, 0), width=1)
                    d.ellipse([x - 15, y - 15, x + 15, y + 15], outline=(255, 30, 30), width=4)
                    d.line([gx - 13, gy, gx + 13, gy], fill=(0, 255, 255), width=4)
                    d.line([gx, gy - 13, gx, gy + 13], fill=(0, 255, 255), width=4)
                    d.text((x + 18, y - 14), t.get("name", "?"), font=f, fill=(255, 255, 255), stroke_width=3, stroke_fill=(0, 0, 0))
                d.rectangle([0, 0, img.width, 40], fill=(0, 0, 0))
                d.text((10, 6), "red ring: the town on the sheet   cyan cross: where the fit puts it   magenta dot: where the other ties alone put it",
                       font=font(22), fill=(255, 255, 255))
            over.convert("RGB").save(os.path.join(out, f"proof-{mp['id']}.jpg"), "JPEG", quality=85)
            plain.save(os.path.join(out, f"proof-{mp['id']}-sheet.jpg"), "JPEG", quality=85)
            res["maps"].append({"id": mp["id"], "crop": [round(bx), round(by), round(ex), round(ey)], "size": list(base.size)})
        except Exception as e:
            res["maps"].append({"id": mp.get("id"), "error": f"{type(e).__name__}: {e}"})
    print(json.dumps(res))


if __name__ == "__main__":
    main()
