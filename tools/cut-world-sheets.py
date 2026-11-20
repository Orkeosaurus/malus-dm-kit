"""Cut the world sheet into the travel maps' pictures (region travel, 2026-11-20, thread "Build region-map travel").
Brief: project-files/briefs/region-travel.md, "1. The world sheet", step 3.

Runs on the PC (Pillow), started by  node dm-kit/build-test/region-travel/cut.mjs  (never in the cloud: the sheet
is a fan map that stays on the PC, never in the repo).

    python tools/cut-world-sheets.py <world-sheets.json> <sheet file> <out folder> [--force]

world-sheets.json (dm-kit/foundry) holds the overview and the cuts: {id, title, rect: [x, y, w, h]} in sheet pixels.
Each picture is saved as <out>/<id>.webp at the size that keeps its long side at or under max_px (8192: a remote
player's browser has to hold it), webp quality 80. The overview is the whole sheet. A cut already made from the same
rect and sheet is skipped unless --force. Prints one JSON line: what was made, skipped, and each picture's size.
"""
import hashlib
import json
import os
import sys

from PIL import Image

Image.MAX_IMAGE_PIXELS = None


def size_for(w, h, cap):
    s = min(1.0, cap / max(w, h))
    return s, int(w * s + 0.5), int(h * s + 0.5)        # the same rounding as travel.js (Math.floor(x + 0.5))


def main():
    spec_path, sheet_path, out = sys.argv[1], sys.argv[2], sys.argv[3]
    force = "--force" in sys.argv
    spec = json.load(open(spec_path, encoding="utf-8"))
    cap = int(spec.get("max_px") or 8192)
    q = int(spec.get("webp_quality") or 80)
    os.makedirs(out, exist_ok=True)
    made_path = os.path.join(out, "cuts-made.json")
    try:
        made = json.load(open(made_path, encoding="utf-8"))
    except Exception:
        made = {}
    st = os.stat(sheet_path)
    sheet_key = f"{os.path.basename(sheet_path)}:{st.st_size}"
    with Image.open(sheet_path) as probe:
        W, H = probe.size
    jobs = []
    if spec.get("overview"):
        jobs.append((spec["overview"]["id"], [0, 0, W, H]))
    for c in spec.get("cuts", []):
        jobs.append((c["id"], c["rect"]))
    todo = []
    for cid, rect in jobs:
        key = hashlib.sha1(json.dumps([sheet_key, rect, cap, q]).encode()).hexdigest()[:12]
        path = os.path.join(out, f"{cid}.webp")
        if not force and made.get(cid, {}).get("key") == key and os.path.exists(path):
            continue
        todo.append((cid, rect, key, path))
    res = {"sheet": [W, H], "made": [], "skipped": len(jobs) - len(todo), "errors": []}
    ov_id = spec["overview"]["id"] if spec.get("overview") else None
    if any(cid == ov_id for cid, _, _, _ in todo):
        # the overview from a JPEG draft decode (a fraction of the memory of the full sheet), then the exact size
        cid, rect, key, path = next(t for t in todo if t[0] == ov_id)
        try:
            s, ow, oh = size_for(W, H, cap)
            with Image.open(sheet_path) as probe:
                f = 1
                while f < 8 and W // (f * 2) >= ow:
                    f *= 2
                if probe.format == "JPEG" and f > 1:
                    probe.draft("RGB", (W // f, H // f))
                piece = probe.convert("RGB").resize((ow, oh), Image.LANCZOS)
            piece.save(path, "WEBP", quality=q, method=4)
            made[cid] = {"key": key, "rect": rect, "size": [ow, oh]}
            res["made"].append({"id": cid, "size": [ow, oh], "bytes": os.path.getsize(path)})
            del piece
        except Exception as e:
            res["errors"].append(f"{cid}: {type(e).__name__}: {e}")
        todo = [t for t in todo if t[0] != ov_id]
    if todo:
        im = Image.open(sheet_path).convert("RGB")      # the full sheet (about 2 GB for Gitzman's), once for every cut
        for cid, rect, key, path in todo:
            try:
                x, y, w, h = [int(round(v)) for v in rect]
                x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x + w), min(H, y + h)
                piece = im.crop((x0, y0, x1, y1))
                s, ow, oh = size_for(w, h, cap)
                if (x0, y0, x1, y1) != (x, y, x + w, y + h):     # a rect past the sheet's edge: pad, so the fit stays exact
                    canvas = Image.new("RGB", (w, h), (27, 20, 13))
                    canvas.paste(piece, (x0 - x, y0 - y))
                    piece = canvas
                if s < 1:
                    f = int(1 / s)
                    if f >= 2:
                        piece = piece.reduce(f)
                    piece = piece.resize((ow, oh), Image.LANCZOS)
                piece.save(path, "WEBP", quality=q, method=4)
                made[cid] = {"key": key, "rect": rect, "size": [ow, oh]}
                res["made"].append({"id": cid, "size": [ow, oh], "bytes": os.path.getsize(path)})
            except Exception as e:
                res["errors"].append(f"{cid}: {type(e).__name__}: {e}")
        del im
    if res["made"]:
        json.dump(made, open(made_path, "w", encoding="utf-8"), indent=1)
    res["all"] = {k: v.get("size") for k, v in made.items()}
    print(json.dumps(res))


if __name__ == "__main__":
    main()
