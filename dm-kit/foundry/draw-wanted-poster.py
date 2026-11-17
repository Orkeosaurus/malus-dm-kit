"""Draw a woodcut-on-parchment wanted poster handout.

  python foundry/draw-wanted-poster.py            (Miri's poster, the defaults below)

Writes handouts/art/<out>.webp in the Malus DM folder. Reuses a character's woodcut portrait
(Data/worlds/malus/assets/characters) printed as a crude two-tone block print.
Edit POSTER below (or copy this file) for other posters.
"""
import os, random
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops, ImageOps

HERE = os.path.dirname(os.path.abspath(__file__))
DM = os.path.dirname(HERE)
CHARS = os.path.expandvars(r"%LOCALAPPDATA%\FoundryVTT\Data\worlds\malus\assets\characters")
FONTS = r"C:\Windows\Fonts"

POSTER = {
    "out": "miri-wanted-poster",
    "portrait": "miri-portrait.webp",
    "crop": (230, 150, 1030, 950),          # face and shoulders, square
    "headline": "WANTED",
    "for_lines": ["for sacrilegious", "THEFT", "from the Temple of Sigmar at Frohnbach",
                  "and suspected", "WITCHERY"],
    "called": "the Elf courier called",
    "name": "MIRI STARLING",
    "reward": "30 GOLD CROWNS",
    "terms": "~ ALIVE ~",
    "order": "By order of the Temple",
    "seed": 2512,
}

W, H = 1000, 1500
PAPER = (231, 213, 178)
INK = (38, 28, 20)


def font(name, size):
    return ImageFont.truetype(os.path.join(FONTS, name), size)


def parchment(w, h, rnd):
    base = Image.new("RGB", (w, h), PAPER)
    noise = Image.effect_noise((w // 2, h // 2), 28).resize((w, h), Image.BICUBIC)
    grain = Image.effect_noise((w, h), 14)
    tex = ImageChops.add(noise, grain, scale=2.0)
    base = ImageChops.multiply(base, Image.merge("RGB", [ImageOps.autocontrast(tex, cutoff=2).point(lambda v: 200 + v // 5)] * 3))
    # foxing stains and darkened edges
    stain = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(stain)
    for _ in range(14):
        x, y, r = rnd.randint(0, w), rnd.randint(0, h), rnd.randint(20, 90)
        d.ellipse((x - r, y - r, x + r, y + r), fill=rnd.randint(10, 30))
    edge = Image.new("L", (w, h), 0)
    ImageDraw.Draw(edge).rectangle((0, 0, w, h), outline=90, width=40)
    stain = ImageChops.add(stain, edge.filter(ImageFilter.GaussianBlur(45)))
    stain = stain.filter(ImageFilter.GaussianBlur(18))
    brown = Image.new("RGB", (w, h), (120, 80, 40))
    return Image.composite(brown, base, stain.point(lambda v: min(255, v)))


def worn(mask, rnd, amount=0.3):
    """Knock specks out of a printed ink mask, like a tired woodblock."""
    n = Image.effect_noise(mask.size, 90).filter(ImageFilter.GaussianBlur(1.2))
    holes = n.point(lambda v: 255 if v < 255 * amount else 0)
    return ImageChops.subtract(mask, holes)


def text_mask(size, draw_fn):
    m = Image.new("L", size, 0)
    draw_fn(ImageDraw.Draw(m))
    return m


def centred(d, y, text, f, w=W, squeeze=None):
    tw = d.textlength(text, font=f)
    d.text(((w - tw) / 2, y), text, font=f, fill=255)


def stretched_word(text, f, width, height):
    """Render text then squash it into width x height (woodtype condensed look)."""
    l, t, r, b = f.getbbox(text)
    m = Image.new("L", (r - l + 10, b - t + 10), 0)
    ImageDraw.Draw(m).text((5 - l, 5 - t), text, font=f, fill=255)
    return m.resize((width, height), Image.LANCZOS)


def woodtype(text, size, height, stretch=1.1, maxw=840):
    """A bold line of condensed woodtype: natural width x stretch, never wider than maxw."""
    f = font("georgiab.ttf", size)
    l, t, r, b = f.getbbox(text)
    return stretched_word(text, f, max(40, min(maxw, int((r - l) * stretch))), height)


def portrait_path(name):
    for base in (DM, CHARS, os.path.dirname(os.path.dirname(CHARS))):
        path = os.path.join(base, name)
        if os.path.isfile(path):
            return path
    raise FileNotFoundError(f"portrait not found: {name}")


DEFAULTS = {"headline": "WANTED", "for_lines": [], "called": "", "name": "", "reward": "",
            "terms": "", "order": "", "portrait": None, "crop": None, "seal": True, "seed": 2512}


def main(p=POSTER, out=None):
    """Draw a poster from p (see POSTER; every field but "out" is optional). Returns the file path."""
    p = {**DEFAULTS, **p}
    rnd = random.Random(p["seed"])
    img = parchment(W, H, rnd)
    ink = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(ink)

    # rough double border
    for inset, wdt in ((34, 7), (50, 2)):
        pts = []
        for x0, y0, x1, y1 in ((inset, inset, W - inset, inset), (W - inset, inset, W - inset, H - inset),
                               (W - inset, H - inset, inset, H - inset), (inset, H - inset, inset, inset)):
            for i in range(21):
                t = i / 20
                pts.append((x0 + (x1 - x0) * t + rnd.uniform(-1.5, 1.5), y0 + (y1 - y0) * t + rnd.uniform(-1.5, 1.5)))
        d.line(pts + [pts[0]], fill=255, width=wdt, joint="curve")

    # headline in condensed woodtype
    head = woodtype(p["headline"], 220, 190, 1.0)
    ink.paste(255, ((W - head.width) // 2, 78), head)

    y = 290
    small = font("BOOKOSI.TTF", 34)
    for line in p["for_lines"][:7]:
        if line.isupper():
            word = woodtype(line, 64, 64, 1.15)
            ink.paste(255, ((W - word.width) // 2, y), word)
            y += 74
        else:
            centred(d, y, line, small)
            y += 44
    y += 6

    # the portrait as a crude block print (optional; without one the text sits lower)
    if p["portrait"]:
        src = Image.open(portrait_path(p["portrait"])).convert("L")
        crop = p["crop"]
        if not crop:                                   # default: a square from the upper middle
            sq = int(min(src.size) * 0.64)
            crop = ((src.width - sq) // 2, int(src.height * 0.12), (src.width - sq) // 2 + sq, int(src.height * 0.12) + sq)
        por = src.crop(tuple(crop)).resize((400, 400), Image.LANCZOS)
        por = ImageOps.autocontrast(por, cutoff=1).filter(ImageFilter.MedianFilter(3))
        pmask = por.point(lambda v: 255 if v < 105 else 0)
        px, py = (W - 400) // 2, y + 10
        ink.paste(255, (px, py), pmask)
        d.rectangle((px - 14, py - 14, px + 414, py + 414), outline=255, width=6)
        d.rectangle((px - 24, py - 24, px + 424, py + 424), outline=255, width=2)
        y = py + 440
    else:
        y += 110

    if p["called"]:
        centred(d, y, p["called"], small)
        y += 46
    if p["name"]:
        name = woodtype(p["name"], 90, 92)
        ink.paste(255, ((W - name.width) // 2, y), name)
        y += 112

    # reward band
    if p["reward"] or p["terms"]:
        d.line((110, y, W - 110, y), fill=255, width=3)
        if p["reward"]:
            rew = woodtype(p["reward"], 80, 78)
            ink.paste(255, ((W - rew.width) // 2, y + 16), rew)
        if p["terms"]:
            centred(d, y + 104, p["terms"], font("georgiab.ttf", 40))
        d.line((110, y + 162, W - 110, y + 162), fill=255, width=3)
        y += 180

    y = H - 150                                       # the foot of the bill
    if p["order"]:
        d.text((110, y + 20), p["order"], font=font("BOOKOSI.TTF", 32), fill=255)

    # nail holes at the top corners
    for nx in (70, W - 70):
        d.ellipse((nx - 9, 62, nx + 9, 80), fill=255)

    ink = worn(ink, rnd).filter(ImageFilter.GaussianBlur(0.6))
    img = Image.composite(Image.new("RGB", (W, H), INK), img, ink)

    if p["seal"]:
        # a seal stamped in red-brown ink, bottom right: a ring with Sigmar's hammer
        seal = Image.new("L", (190, 190), 0)          # drawn at 190, stamped at 160
        s = ImageDraw.Draw(seal)
        s.ellipse((6, 6, 184, 184), outline=255, width=9)
        s.ellipse((24, 24, 166, 166), outline=255, width=3)
        s.rectangle((88, 52, 102, 150), fill=255)                         # haft
        s.polygon([(58, 46), (132, 46), (138, 80), (52, 80)], fill=255)   # head
        s.rectangle((80, 146, 110, 156), fill=255)                        # pommel
        seal = worn(seal.rotate(-14, resample=Image.BICUBIC), rnd, 0.35).resize((160, 160), Image.LANCZOS)
        red = Image.new("RGB", seal.size, (128, 34, 24))
        img.paste(red, (W - 270, y - 50), seal.point(lambda v: int(v * 0.8)))

    out = out or os.path.join(DM, "handouts", "art", p.get("out", "poster") + ".webp")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    img.save(out, quality=88)
    return out


if __name__ == "__main__":
    print(main())
