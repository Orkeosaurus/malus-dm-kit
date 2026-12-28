"""The ships' deck plans (Dustin, 2026-12-28: "you also need deck plans for every ship so that they can be a map"; brief
project-files/briefs/sailing.md, "A deck for every ship"). Each is one picture he had ChatGPT draw: the bow to the right, the open deck
above, the deck below it under that, nothing round them. This lays the two on open water and in the dark, a square of 2 yards 100 pixels wide, and turns
what tools/marks/ship-decks.json says of the drawing into the marks and walls of a ready map.

    python3 tools/marks/ship_decks.py look <folder of the drawings> <folder for the sheets> [<ship> ...]
        each drawing in four pieces with its pixels ruled over it, to read the numbers off, and each plan's edges printed
    python3 tools/marks/ship_decks.py draw <folder of the drawings> <out folder> [<ship> ...]
        <ship>.png becomes <ship>.webp as the game shows it, and what was cut off is kept in ship-decks.json ("cut")
    python3 tools/marks/ship_decks.py write
        every ship of ship-decks.json that was drawn goes into dm-kit/foundry/map-catalogue.json as deck-<ship>
    python3 tools/marks/ship_decks.py proof <out folder> <folder for the proofs> [<ship> ...]
        the picture with its marks over it: red walls, green doors, blue ground closed off, yellow spots. A person looks at it

The pictures are his own art: neither the drawings nor what comes out goes into the repo. Every number in ship-decks.json is a pixel of the drawing:

    "ironclad": {"title", "yards": her length, "drawn"?: the length she is drawn at when the true one leaves no room to stand below, "says", "tags"?, "back"?: "sky", "mood"?, "of"?: the ship whose drawing and numbers she has,
      "split": the row between the two plans (none: one deck alone),
      "top": {"side": [[x, y of the port rail, y of the starboard rail], ...] from the stern to the bow, inside her rail,
              "solid"?: [[name, x, y, radius] | [name, x0, y0, x1, y1]], "spots"?: [[name, x, y, kind | null, how many]], "areas"?: [[name, from x, to x]],
              "walls"?: [[name | null, [[x, y], ...]]], "low"?: the same, a rail one sees over, "doors"?: [[name, [x, y], [x, y]]]},
      "low": the same for the deck below, and "across"?: [[x, [[name, from y, to y], ...]]] a wall from side to side with its doors,
              "rooms"?: [[name, x, y]]},
      "ways": [[name, x, y]]}
"""
import json
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import catalogue as C  # noqa: E402

SPEC = Path(__file__).with_name("ship-decks.json")
DIR = "assets/ship-maps/malus-decks/"
SQ, EDGE = 100, 3 * 100          # a square, and the open water round her


def read():
    """Every ship's own lines, one drawn from another's picture ("of") with that one's numbers under hers."""
    spec = json.loads(SPEC.read_text(encoding="utf-8"))
    return {k: {**(spec[s["of"]] if "of" in s else {}), **s} for k, s in spec.items()}


def keep(cuts):
    spec = json.loads(SPEC.read_text(encoding="utf-8"))
    for ship, cut in cuts.items():
        spec[ship]["cut"] = cut
    lines = [f" {json.dumps(k, ensure_ascii=False)}: " + "{\n" + ",\n".join(f"  {json.dumps(a, ensure_ascii=False)}: {json.dumps(b, ensure_ascii=False)}" for a, b in v.items()) + "\n }" for k, v in spec.items()]
    SPEC.write_text("{\n" + ",\n".join(lines) + "\n}\n", encoding="utf-8")


class Lay:
    """Where a pixel of the drawing lies on the map: the scale by her length, each plan with its own water round it."""

    def __init__(self, s):
        long = s.get("drawn", s["yards"])
        top, low = s["cut"]["top"], s["cut"].get("low")
        self.s, self.top, self.low = s, top, low
        self.k = SQ * long / 2 / (max(top[2], low[2] if low else 0) - min(top[0], low[0] if low else top[0]))
        self.x0 = min(top[0], low[0] if low else top[0])
        self.w = SQ * math.ceil((long / 2 * SQ + 2 * EDGE) / SQ)
        self.dx = (self.w - long / 2 * SQ) / 2
        self.sea = SQ * math.ceil(((top[3] - top[1]) * self.k + 2 * EDGE) / SQ)         # where the water ends and the dark begins
        self.dy = self.rows("top", top, 0, self.sea)
        self.h = self.sea
        if low:
            under = SQ * math.ceil(((low[3] - low[1]) * self.k + 2 * SQ) / SQ)
            self.dl = self.rows("low", low, self.sea, under)
            self.h += under

    def rows(self, key, cut, y0, room):
        """Where the plan's top edge goes, in the middle of its room and with the squares lying along her: her middle line on a line between
        two squares when an even number of rows fits her beam, else through the middle of a row."""
        d, y = self.s[key], y0 + (room - (cut[3] - cut[1]) * self.k) / 2
        _, port, star = max(d["side"], key=lambda q: q[2] - q[1])
        n = max(1, math.floor((star - port) * self.k / SQ + 0.3))
        off, mid = 0 if n % 2 == 0 else SQ / 2, ((port + star) / 2 - cut[1]) * self.k
        return round((y + mid - off) / SQ) * SQ + off - mid

    def door(self, a, b):
        """A door across her, no narrower than a person's square: a row's middle lies in it, or nobody on squares could go through."""
        ya, yb = self.at([0, a])[1], self.at([0, b])[1]
        row = min((r * SQ + SQ / 2 for r in range(self.h // SQ)), key=lambda r: abs(r - (ya + yb) / 2))
        below = self.low and a >= self.s["split"]
        back = lambda v: (v - (self.dl if below else self.dy)) / self.k + (self.low if below else self.top)[1]
        return back(min(ya, row - 0.35 * SQ)), back(max(yb, row + 0.35 * SQ))

    def at(self, p):
        x, y = p
        below = self.low and y >= self.s["split"]
        return [round((x - self.x0) * self.k + self.dx), round((y - (self.low if below else self.top)[1]) * self.k + (self.dl if below else self.dy))]


def beam(side, x):
    """Where her rails are at x: [port y, starboard y]."""
    for (a, *p), (b, *q) in zip(side, side[1:]):
        if a <= x <= b:
            return [u + (v - u) * (x - a) / (b - a) if b > a else u for u, v in zip(p, q)]
    raise SystemExit(f"x {x} is not aboard ({side[0][0]} to {side[-1][0]})")


def hull(d, x0=None, x1=None):
    """Her deck's outline, or the part of it from x0 to x1: along the port rail to the bow and back."""
    side = d["side"]
    x0, x1 = side[0][0] if x0 is None else x0, side[-1][0] if x1 is None else x1
    pts = [[x0, *beam(side, x0)]] + [p for p in side if x0 < p[0] < x1] + [[x1, *beam(side, x1)]]
    out = [[x, p] for x, p, _ in pts] + [[x, q] for x, _, q in reversed(pts)]
    return [p for i, p in enumerate(out) if p != out[i - 1]]


def outside(x0, y0, x1, y1, hole):
    """The box round her with her deck left out, cut open from the left at her stern."""
    i = min(range(len(hole)), key=lambda k: hole[k][0])
    h = hole[i:] + hole[:i]
    return [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, h[0][1]], h[0]] + h[1:] + [h[0], [x0, h[0][1]]]


def entry(ship, s):
    lay = Lay(s)
    at, line = lay.at, lambda ps: [lay.at(p) for p in ps]
    m = {"rooms": [], "areas": [], "solid": [], "walls": [], "spots": []}
    for key in ("top", "low"):
        d = s.get(key)
        if not d or key not in s["cut"]:
            continue
        box = (0, 0, lay.w, lay.sea) if key == "top" else (0, lay.sea, lay.w, lay.h)
        m["solid"].append({"name": ("the open sky" if s.get("back") == "sky" else "the sea") if key == "top" else "outside the ship", "poly": outside(*box, line(hull(d)))})
        for name, *n in d.get("solid", []):
            x0, y0, x1, y1 = n if len(n) == 4 else (n[0] - n[2], n[1] - n[2], n[0] + n[2], n[1] + n[2])
            m["solid"].append({"name": name, "poly": line([[x0, y0], [x1, y0], [x1, y1], [x0, y1]])})
        for name, x0, x1 in d.get("areas", []):
            m["areas"].append({"name": name, "poly": line(hull(d, x0, x1))})
        for name, x, y in d.get("rooms", []):
            m["rooms"].append({"name": name, "at": at([x, y])})
        for name, x, y, kind, cap in d.get("spots", []):
            m["spots"].append({"name": name, "at": at([x, y]), **({"kind": kind} if kind else {}), **({"cap": cap} if cap else {})})
        if key == "low":
            ring = line(hull(d))
            m["walls"].append({"line": ring + [ring[0]]})
        for x, doors in d.get("across", []):
            y, end = beam(d["side"], x)
            for name, a, b in sorted([[n, *lay.door(a, b)] for n, a, b in doors], key=lambda q: q[1]):
                if a > y:
                    m["walls"].append({"line": line([[x, y], [x, a]])})
                m["walls"].append({"door": True, "name": name, "line": line([[x, a], [x, b]])})
                y = b
            m["walls"].append({"line": line([[x, y], [x, end]])})
        for name, ps in d.get("walls", []):
            m["walls"].append({**({"name": name} if name else {}), "line": line(ps)})
        for name, ps in d.get("low", []):
            m["walls"].append({"low": True, **({"name": name} if name else {}), "line": line(ps)})
        for name, a, b in d.get("doors", []):
            m["walls"].append({"door": True, "name": name, "line": line([a, b])})
    return {"id": f"deck-{ship}", "title": s["title"], "source": {"img": f"{DIR}{ship}.webp", "width": lay.w, "height": lay.h, "grid": SQ, "lines": True}, "kind": "battle", "indoor": False,
            "tags": s.get("tags", []) + ["ship", "deck", s.get("back", "sea")], "says": s["says"], "by": "Dustin's own, drawn in ChatGPT", "mood": s.get("mood", "river"),
            "ways_in": [{"name": n, "at": at([x, y])} for n, x, y in s["ways"]],
            "spots": [{"name": p["name"], "at": p["at"]} for p in m["spots"]], "marks": m}


def write():
    cat, spec = C.read(), read()
    cat["maps"] = [e for e in cat["maps"] if not e["id"].startswith("deck-")] + [entry(k, s) for k, s in spec.items() if s.get("cut")]
    C.write(cat)
    print(f"{sum(e['id'].startswith('deck-') for e in cat['maps'])} decks in the catalogue")


def look(raw, out, ships):
    from PIL import Image, ImageDraw
    import numpy as np
    raw, out = Path(raw), Path(out)
    out.mkdir(parents=True, exist_ok=True)
    for ship in ships or sorted(p.stem for p in raw.glob("[!_]*.png")):
        im = Image.open(raw / f"{ship}.png").convert("RGBA")
        solid = np.asarray(im)[:, :, 3] >= 48
        empty = np.flatnonzero(solid[im.height // 4:im.height * 3 // 4].sum(axis=1) == solid[im.height // 4:im.height * 3 // 4].sum(axis=1).min())
        split = int(empty[len(empty) // 2]) + im.height // 4
        print(f"{ship}: {im.width}x{im.height}, split {split}")
        for name, y0, y1 in (("top", 0, split), ("low", split, im.height)):
            ys, xs = np.nonzero(solid[y0:y1])
            print(f"  {name}: x {xs.min()} to {xs.max()}, y {ys.min() + y0} to {ys.max() + y0}; edges", " ".join(
                f"{x}:{q.min() + y0}-{q.max() + y0}" for x in range(int(xs.min()) + 4, int(xs.max()), max(20, im.width // 24)) if len(q := np.flatnonzero(solid[y0:y1, x]))))
        page = Image.new("RGB", im.size, (40, 60, 80))
        page.paste(im, (0, 0), im)
        big = page.resize((im.width * 2, im.height * 2), Image.Resampling.LANCZOS)
        g = ImageDraw.Draw(big, "RGBA")
        for v in range(0, im.width, 50):
            g.line([(2 * v, 0), (2 * v, big.height)], fill=(255, 255, 255, 110 if v % 100 == 0 else 45), width=2 if v % 100 == 0 else 1)
        for v in range(0, im.height, 50):
            g.line([(0, 2 * v), (big.width, 2 * v)], fill=(255, 255, 0, 110 if v % 100 == 0 else 45), width=2 if v % 100 == 0 else 1)
        for v in range(0, im.width, 100):
            for y in range(4, big.height, 400):
                g.text((2 * v + 4, y), str(v), fill=(255, 255, 255, 255), font_size=26, stroke_width=3, stroke_fill=(0, 0, 0, 255))
        for v in range(100, im.height, 100):
            for x in range(4, big.width, 800):
                g.text((x, 2 * v + 2), str(v), fill=(255, 255, 0, 255), font_size=26, stroke_width=3, stroke_fill=(0, 0, 0, 255))
        for k, (x0, y0) in enumerate(((0, 0), (im.width, 0), (0, 2 * split), (im.width, 2 * split))):
            big.crop((x0, y0, x0 + im.width, y0 + (2 * split if y0 == 0 else big.height - 2 * split))).save(out / f"{ship}-{'abcd'[k]}.jpg", quality=85)


def draw(raw, out, ships):
    from PIL import Image, ImageFilter
    import numpy as np
    spec, raw, out, cuts = read(), Path(raw), Path(out), {}
    out.mkdir(parents=True, exist_ok=True)
    file = lambda k: raw / f"{spec[k].get('of', k)}.png"
    for ship in ships or [k for k in spec if file(k).exists()]:
        s, im = spec[ship], Image.open(file(ship)).convert("RGBA")
        solid = np.asarray(im)[:, :, 3] >= 48

        def box(y0, y1):
            ys, xs = np.nonzero(solid[y0:y1])
            return [int(xs.min()), int(ys.min()) + y0, int(xs.max()) + 1, int(ys.max()) + 1 + y0]
        s["cut"] = {"top": box(0, s.get("split", im.height)), **({"low": box(s["split"], im.height)} if s.get("split") else {})}
        cuts[ship] = s["cut"]
        lay = Lay(s)
        back = Image.open(raw / f"_{s.get('back', 'sea')}.png").convert("RGB")
        page = Image.new("RGB", (lay.w, lay.h), (17, 14, 11))
        for y in range(0, lay.sea, back.height):                       # laid mirrored, so no seam shows
            for x in range(0, lay.w, back.width):
                b = back.transpose(Image.Transpose.FLIP_LEFT_RIGHT) if (x // back.width) % 2 else back
                b = b.transpose(Image.Transpose.FLIP_TOP_BOTTOM) if (y // back.height) % 2 else b
                page.paste(b.crop((0, 0, min(b.width, lay.w - x), min(b.height, lay.sea - y))), (x, y))
        for key in ("top", "low"):
            c = s["cut"].get(key)
            if not c:
                continue
            piece = im.crop(c)
            piece = piece.resize((round(piece.width * lay.k), round(piece.height * lay.k)), Image.Resampling.LANCZOS)
            x, y = lay.at([c[0], c[1]])
            if key == "top":                                             # her shadow on the water
                shade = Image.new("L", (piece.width + 120, piece.height + 120))
                shade.paste(piece.getchannel("A").point(lambda a: a * 5 // 9), (60, 60))
                shade = shade.filter(ImageFilter.GaussianBlur(18))
                page.paste((4, 14, 22), (x - 60 + 14, y - 60 + 18), shade)
            page.paste(piece, (x, y), piece)
        page.save(out / f"{ship}.webp", quality=88, method=4)
        print(f"{ship}: {im.width}x{im.height}, {s.get('drawn', s['yards'])} yards, scale {lay.k:.2f}, map {lay.w}x{lay.h}")
    keep(cuts)


def proof(pics, out, ships):
    from PIL import Image, ImageDraw
    spec, out = read(), Path(out)
    out.mkdir(parents=True, exist_ok=True)
    for ship in ships or [k for k, s in spec.items() if s.get("cut")]:
        e = entry(ship, spec[ship])
        im = Image.open(Path(pics) / f"{ship}.webp").convert("RGBA")
        over = Image.new("RGBA", im.size)
        g = ImageDraw.Draw(over)
        for x in range(0, im.width, SQ):
            g.line([(x, 0), (x, im.height)], fill=(255, 255, 255, 40))
        for y in range(0, im.height, SQ):
            g.line([(0, y), (im.width, y)], fill=(255, 255, 255, 40))
        for q in e["marks"]["solid"]:
            g.polygon([tuple(p) for p in q["poly"]], fill=(40, 90, 255, 90))
        for q in e["marks"]["areas"]:
            g.polygon([tuple(p) for p in q["poly"]], outline=(255, 255, 255, 255), width=4)
        for w in e["marks"]["walls"]:
            g.line([tuple(p) for p in w["line"]], fill=(0, 255, 60, 255) if w.get("door") else (255, 190, 0, 255) if w.get("low") else (255, 0, 0, 255), width=9)
        for p, c in [(q, (255, 235, 0, 255)) for q in e["marks"]["spots"]] + [(q, (255, 0, 255, 255)) for q in e["ways_in"]] + [(q, (255, 255, 255, 255)) for q in e["marks"]["rooms"]]:
            x, y = p["at"]
            g.ellipse([x - 16, y - 16, x + 16, y + 16], fill=c)
            g.text((x + 20, y - 14), p["name"], fill=c, font_size=30, stroke_width=3, stroke_fill=(0, 0, 0, 255))
        im = Image.alpha_composite(im, over).convert("RGB")
        im.thumbnail((2000, 2000))
        im.save(out / f"{ship}.jpg", quality=88)


def main(argv):
    if argv[:1] == ["write"] and len(argv) == 1:
        write()
    elif argv[:1] == ["look"] and len(argv) >= 3:
        look(argv[1], argv[2], argv[3:])
    elif argv[:1] == ["draw"] and len(argv) >= 3:
        draw(argv[1], argv[2], argv[3:])
    elif argv[:1] == ["proof"] and len(argv) >= 3:
        proof(argv[1], argv[2], argv[3:])
    else:
        print(__doc__)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
