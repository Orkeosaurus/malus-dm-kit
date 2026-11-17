"""Tutorial v3 maps (2026-11-15): Brennerhof market square (day) and the chandlery cellar (night).

Both gridless at 2 yards = 100 px (50 px per yard). Writes the images plus a walls JSON
(Foundry wall segments in image pixels) next to them, so the build macro can place walls
that match the drawing exactly.
Output: Data\\worlds\\malus\\maps\\tutorial-v3\\
"""
import json, math, os, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = os.path.expandvars(r"%LOCALAPPDATA%\FoundryVTT\Data\worlds\malus\maps\tutorial-v3")
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(11)
random.seed(11)


def noise(w, h, scale, amp):
    small = rng.random((h // scale + 2, w // scale + 2))
    img = Image.fromarray((small * 255).astype("uint8")).resize((w, h), Image.BICUBIC)
    return (np.asarray(img, dtype="float32") / 255 - 0.5) * amp


def textured(w, h, base, tint=(1, 0.95, 0.85), big=40, amp=36):
    n = noise(w, h, big, amp) + noise(w, h, 8, 16) + noise(w, h, 2, 9)
    arr = np.clip(np.array(base, dtype="float32")[None, None, :] + n[..., None] * np.array(tint), 0, 255)
    return Image.fromarray(arr.astype("uint8"))


def vignette(img, strength=0.28, floor=0.62):
    w, h = img.size
    yy, xx = np.mgrid[0:h, 0:w]
    dist = np.sqrt(((xx - w / 2) / (w / 2)) ** 2 + ((yy - h / 2) / (h / 2)) ** 2)
    shade = np.clip(1.08 - strength * dist ** 2, floor, 1)[..., None]
    return Image.fromarray((np.asarray(img, dtype="float32") * shade).clip(0, 255).astype("uint8"))


walls_all = {}

# =============================================================== 1. Brennerhof market square
W, H = 2400, 1600
img = textured(W, H, (118, 104, 84))
d = ImageDraw.Draw(img, "RGBA")
walls = []   # [x1, y1, x2, y2, kind] kind: wall | door | window


def wall(x1, y1, x2, y2, kind="wall"):
    walls.append([x1, y1, x2, y2, kind])


# cobbles over the whole square, muddier at the edges
for y in range(0, H, 24):
    for x in range((y // 24 % 2) * 12, W, 24):
        if random.random() < 0.12:
            continue
        c = random.randint(112, 150)
        d.rounded_rectangle([x + 1, y + 1, x + 21, y + 21], 5, fill=(c, c - 5, c - 12, 150))
for _ in range(14):   # mud and puddles
    cx, cy = random.randint(200, W - 200), random.randint(300, H - 200)
    r = random.randint(40, 110)
    d.ellipse([cx - r, cy - r * 0.5, cx + r, cy + r * 0.5], fill=(78, 64, 46, 140))
for cx, cy, rx, ry in [(1500, 1180, 90, 40), (820, 640, 60, 26)]:
    d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=(70, 74, 74, 190))


def house(x0, y0, x1, y1, roof=(96, 52, 40), door=None, windows=(), label_side=None):
    """A building seen from above: roof only, plus wall segments along its edge, with a door gap."""
    d.rectangle([x0 + 10, y0 + 12, x1 + 10, y1 + 12], fill=(0, 0, 0, 80))
    d.rectangle([x0, y0, x1, y1], fill=roof + (255,), outline=(40, 24, 18, 255), width=6)
    # ridge and tiles
    if (x1 - x0) > (y1 - y0):
        my = (y0 + y1) // 2
        d.line([x0, my, x1, my], fill=(60, 34, 26, 255), width=6)
        for x in range(x0, x1, 30):
            d.line([x, y0, x, y1], fill=(roof[0] - 18, roof[1] - 10, roof[2] - 8, 255), width=2)
    else:
        mx = (x0 + x1) // 2
        d.line([mx, y0, mx, y1], fill=(60, 34, 26, 255), width=6)
        for y in range(y0, y1, 30):
            d.line([x0, y, x1, y], fill=(roof[0] - 18, roof[1] - 10, roof[2] - 8, 255), width=2)
    # walls with door/window gaps: door=(side, pos) side in n/s/e/w, pos = centre along that side
    sides = {"n": (x0, y0, x1, y0), "s": (x0, y1, x1, y1), "w": (x0, y0, x0, y1), "e": (x1, y0, x1, y1)}
    openings = {}
    if door:
        openings.setdefault(door[0], []).append((door[1], 50, "door"))
    for side, pos in windows:
        openings.setdefault(side, []).append((pos, 40, "window"))
    for side, (ax, ay, bx, by) in sides.items():
        cuts = sorted(openings.get(side, []))
        horiz = ay == by
        start = ax if horiz else ay
        end = bx if horiz else by
        cur = start
        for pos, half, kind in cuts:
            a, b = pos - half, pos + half
            if horiz:
                wall(cur, ay, a, ay)
                wall(a, ay, b, ay, kind)
            else:
                wall(ax, cur, ax, a)
                wall(ax, a, ax, b, kind)
            cur = b
            # draw the opening
            if kind == "door":
                if horiz:
                    d.rectangle([a, ay - 8, b, ay + 8], fill=(110, 72, 38, 255), outline=(30, 20, 10, 255), width=3)
                else:
                    d.rectangle([ax - 8, a, ax + 8, b], fill=(110, 72, 38, 255), outline=(30, 20, 10, 255), width=3)
            else:
                if horiz:
                    d.rectangle([a + 6, ay - 5, b - 6, ay + 5], fill=(232, 204, 120, 255))
                else:
                    d.rectangle([ax - 5, a + 6, ax + 5, b - 6], fill=(232, 204, 120, 255))
        if horiz:
            wall(cur, ay, end, ay)
        else:
            wall(ax, cur, ax, end)


# north row of houses
house(0, 0, 560, 300, door=("s", 300), windows=[("s", 120), ("s", 460)])
house(620, 0, 1060, 280, roof=(88, 60, 44), door=("s", 840), windows=[("s", 700), ("s", 980)])
# THE CHANDLERY (Hedda Kraus's shop): big, centre north, door south, back door east to the yard
house(1120, 0, 1700, 360, roof=(104, 46, 36), door=("s", 1410), windows=[("s", 1220), ("s", 1600)])
house(1760, 0, 2400, 260, roof=(92, 56, 42), door=("s", 2080), windows=[("s", 1900), ("s", 2260)])
# west: the Watch house
house(0, 420, 330, 980, roof=(70, 70, 82), door=("e", 700), windows=[("e", 520), ("e", 880)])
# south-west and south-east rows, with two lanes between them (chase routes)
house(0, 1180, 640, 1600, roof=(100, 62, 44), door=("n", 320), windows=[("n", 140), ("n", 500)])
house(820, 1240, 1380, 1600, roof=(90, 50, 40), door=("n", 1100), windows=[("n", 920), ("n", 1280)])
house(1560, 1200, 2400, 1600, roof=(96, 58, 46), door=("n", 1800), windows=[("n", 1660), ("n", 2200)])
# east: stable block
house(2060, 420, 2400, 1000, roof=(110, 84, 50), door=("w", 700), windows=[("w", 540)])

# lane mouths (dark gaps) are simply the spaces between houses: (640-820, south), (1380-1560, south),
# (330 west gap 980-1180), (2060 east gap 260-420 and 1000-1200)

# the well, centre
wx, wy = 1180, 760
d.ellipse([wx - 85 + 8, wy - 85 + 10, wx + 85 + 8, wy + 85 + 10], fill=(0, 0, 0, 90))
d.ellipse([wx - 85, wy - 85, wx + 85, wy + 85], fill=(126, 122, 116, 255), outline=(62, 60, 56, 255), width=7)
d.ellipse([wx - 55, wy - 55, wx + 55, wy + 55], fill=(18, 24, 30, 255))
d.line([wx - 95, wy, wx + 95, wy], fill=(96, 64, 34, 255), width=11)

# notice board by the watch house
d.rectangle([380, 520, 400, 700], fill=(80, 54, 30, 255))
d.rectangle([395, 520, 540, 610], fill=(150, 112, 64, 255), outline=(60, 40, 20, 255), width=5)
for i in range(5):
    px, py = 405 + (i % 3) * 44, 530 + (i // 3) * 40
    d.rectangle([px, py, px + 34, py + 30], fill=(226, 214, 180, 255))

# market stalls (striped awnings) on the east side of the square
for i, (sx, sy) in enumerate([(1500, 520), (1500, 760), (1720, 640)]):
    cols = [(150, 40, 40, 235), (222, 204, 160, 235)] if i % 2 == 0 else [(40, 80, 130, 235), (222, 204, 160, 235)]
    d.rectangle([sx + 8, sy + 10, sx + 228, sy + 150], fill=(0, 0, 0, 70))
    for k in range(6):
        d.rectangle([sx + k * 37, sy, sx + 37 + k * 37, sy + 140], fill=cols[k % 2])
    d.rectangle([sx, sy, sx + 222, sy + 140], outline=(40, 24, 18, 255), width=4)

# crates and barrels by the chandlery's east side (the back yard with the cellar hatch)
def crate(x, y, s=70):
    d.rectangle([x + 6, y + 8, x + s + 6, y + s + 8], fill=(0, 0, 0, 70))
    d.rectangle([x, y, x + s, y + s], fill=(150, 110, 62, 255), outline=(60, 40, 20, 255), width=4)
    d.line([x, y, x + s, y + s], fill=(90, 62, 32, 255), width=4)
    d.line([x + s, y, x, y + s], fill=(90, 62, 32, 255), width=4)


def barrel(cx, cy, r=32):
    d.ellipse([cx - r + 6, cy - r + 8, cx + r + 6, cy + r + 8], fill=(0, 0, 0, 70))
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(122, 84, 46, 255), outline=(50, 34, 18, 255), width=4)
    d.ellipse([cx - r + 9, cy - r + 9, cx + r - 9, cy + r - 9], outline=(70, 70, 74, 255), width=3)


for (x, y) in [(1730, 300), (1810, 300), (1730, 380)]:
    crate(x, y)
barrel(1960, 340); barrel(2020, 390)
# cellar hatch (the way down to scene 2)
hx, hy = 1890, 420
d.rectangle([hx, hy, hx + 110, hy + 80], fill=(64, 44, 26, 255), outline=(26, 18, 10, 255), width=5)
for x in range(hx + 18, hx + 110, 22):
    d.line([x, hy, x, hy + 80], fill=(44, 30, 18, 255), width=3)
d.ellipse([hx + 46, hy + 32, hx + 64, hy + 48], outline=(160, 160, 160, 255), width=3)

# a hay cart blocking half of the south-west lane (a chase obstacle)
cx0, cy0 = 660, 1080
d.rectangle([cx0 + 8, cy0 + 10, cx0 + 158, cy0 + 110], fill=(0, 0, 0, 80))
d.rectangle([cx0, cy0, cx0 + 150, cy0 + 100], fill=(140, 100, 58, 255), outline=(50, 34, 18, 255), width=5)
for i in range(60):
    x, y = cx0 + random.randint(8, 142), cy0 + random.randint(8, 92)
    d.line([x, y, x + random.randint(-12, 12), y + random.randint(-6, 6)], fill=(214, 184, 96, 255), width=3)
# chickens' coop and a pig pen near the stable (more obstacles)
d.rectangle([1880, 1020, 2040, 1150], outline=(96, 64, 34, 255), width=6)
for _ in range(5):
    x, y = random.randint(1895, 2020), random.randint(1035, 1135)
    d.ellipse([x, y, x + 26, y + 18], fill=(236, 168, 160, 255), outline=(120, 70, 60, 255))

# straw and litter
for _ in range(700):
    x, y = random.randint(0, W), random.randint(300, H)
    a = random.random() * 6.28
    l = random.randint(5, 14)
    d.line([x, y, x + l * math.cos(a), y + l * math.sin(a)], fill=(196, 170, 96, 120), width=2)

img = vignette(img.filter(ImageFilter.SMOOTH), 0.22, 0.7)
img.save(os.path.join(OUT, "brennerhof-market.webp"), quality=88)
walls_all["market"] = walls

# =============================================================== 2. The chandlery cellar
W, H = 1800, 1300
img = textured(W, H, (48, 46, 44), tint=(1, 1, 1), big=30, amp=30)   # rock
d = ImageDraw.Draw(img, "RGBA")
walls = []

# rooms carved out of the rock: (x0, y0, x1, y1)
rooms = [
    (120, 120, 760, 620),     # A: stair room (stairs up at the north-west)
    (860, 120, 1680, 560),    # B: store room (barrels, shelves)
    (120, 720, 760, 1180),    # C: wine bay
    (860, 660, 1380, 1180),   # D: old drain room, collapsed wall to the east
]
floor_tex = textured(W, H, (124, 112, 96), tint=(1, 0.96, 0.9), big=24, amp=28)
for r in rooms:
    mask = Image.new("L", (W, H), 0)
    ImageDraw.Draw(mask).rectangle(r, fill=255)
    img.paste(floor_tex, (0, 0), mask)
d = ImageDraw.Draw(img, "RGBA")
# flagstones
for (x0, y0, x1, y1) in rooms:
    for y in range(y0, y1, 60):
        off = 0 if (y // 60) % 2 else 30
        for x in range(x0 - off, x1, 60):
            d.rectangle([max(x, x0) + 2, y + 2, min(x + 58, x1) - 2, min(y + 58, y1) - 2], outline=(80, 72, 62, 255), width=2)

# passages between rooms (doorways)
passages = [
    ("v", 760, 860, 300, 400),   # A-B: between x 760..860, y 300..400
    ("h", 120 + 200, 120 + 300, 620, 720),   # A-C: x 320..420, y 620..720
    ("v", 760, 860, 880, 980),   # C-D
    ("h", 1100, 1200, 560, 660), # B-D
]
for kind, a0, a1, b0, b1 in passages:
    if kind == "v":
        x0, x1, y0, y1 = a0, a1, b0, b1
    else:
        x0, x1, y0, y1 = a0, a1, b0, b1
    d.rectangle([x0, y0, x1, y1], fill=(118, 106, 90, 255))

# the collapsed east wall of room D opens into a rat-run in the rock
d.polygon([(1380, 820), (1520, 780), (1640, 860), (1700, 980), (1560, 1060), (1380, 1020)], fill=(70, 62, 52, 255))
for _ in range(40):
    x, y = random.randint(1390, 1650), random.randint(800, 1040)
    r = random.randint(6, 18)
    d.ellipse([x - r, y - r, x + r, y + r], fill=(96, 90, 82, 255), outline=(40, 38, 34, 255))

# walls: room outlines minus the passages, as wall segments
def room_walls(x0, y0, x1, y1, gaps):
    # gaps: list of (side, a, b, kind)
    for side, (ax, ay, bx, by) in {"n": (x0, y0, x1, y0), "s": (x0, y1, x1, y1), "w": (x0, y0, x0, y1), "e": (x1, y0, x1, y1)}.items():
        cuts = sorted([(a, b, k) for s, a, b, k in gaps if s == side])
        horiz = ay == by
        cur = ax if horiz else ay
        end = bx if horiz else by
        for a, b, k in cuts:
            if horiz:
                walls.append([cur, ay, a, ay, "wall"])
                if k:
                    walls.append([a, ay, b, ay, k])
            else:
                walls.append([ax, cur, ax, a, "wall"])
                if k:
                    walls.append([ax, a, ax, b, k])
            cur = b
        if horiz:
            walls.append([cur, ay, end, ay, "wall"])
        else:
            walls.append([ax, cur, ax, end, "wall"])


room_walls(120, 120, 760, 620, [("e", 300, 400, None), ("s", 320, 420, None)])
room_walls(860, 120, 1680, 560, [("w", 300, 400, "door"), ("s", 1100, 1200, None)])
room_walls(120, 720, 760, 1180, [("n", 320, 420, None), ("e", 880, 980, None)])
room_walls(860, 660, 1380, 1180, [("n", 1100, 1200, "door"), ("w", 880, 980, None), ("e", 820, 1020, None)])
# passage side walls
for x0, x1, y0, y1 in [(760, 860, 300, 400), (760, 860, 880, 980)]:
    walls.append([x0, y0, x1, y0, "wall"]); walls.append([x0, y1, x1, y1, "wall"])
for x0, x1, y0, y1 in [(320, 420, 620, 720), (1100, 1200, 560, 660)]:
    walls.append([x0, y0, x0, y1, "wall"]); walls.append([x1, y0, x1, y1, "wall"])
# rat-run outline
pts = [(1380, 820), (1520, 780), (1640, 860), (1700, 980), (1560, 1060), (1380, 1020)]
for i in range(len(pts) - 1):
    walls.append([*pts[i], *pts[i + 1], "wall"])
# draw thick wall edges so they read on the map
for x1, y1, x2, y2, k in walls:
    if k == "wall":
        d.line([x1, y1, x2, y2], fill=(22, 20, 18, 255), width=12)
    elif k == "door":
        d.line([x1, y1, x2, y2], fill=(104, 70, 38, 255), width=14)

# stairs up in room A (north-west corner)
for i in range(7):
    y = 140 + i * 26
    d.rectangle([140, y, 300, y + 22], fill=(150 - i * 8, 138 - i * 8, 118 - i * 8, 255), outline=(50, 44, 38, 255), width=2)
# room A: lantern hook, a table and stools
d.rectangle([420, 380, 600, 470], fill=(110, 76, 44, 255), outline=(40, 26, 14, 255), width=4)
# room B: barrels and shelves
for i in range(6):
    for j in range(2):
        barrel(960 + i * 100, 220 + j * 90, 36)
d.rectangle([900, 470, 1640, 520], fill=(96, 66, 36, 255), outline=(40, 26, 14, 255), width=4)
for x in range(910, 1630, 40):
    d.rectangle([x, 478, x + 28, 510], fill=(random.randint(140, 210), random.randint(110, 170), 70, 255))
# room C: wine racks
for y in range(780, 1140, 90):
    d.rectangle([160, y, 700, y + 40], fill=(86, 56, 30, 255), outline=(40, 26, 14, 255), width=3)
    for x in range(170, 690, 26):
        d.ellipse([x, y + 8, x + 22, y + 32], fill=(60, 20, 30, 255))
# room D: the old drain grate and spilled sacks
d.rectangle([1030, 860, 1210, 980], fill=(30, 30, 30, 255), outline=(90, 90, 90, 255), width=5)
for x in range(1045, 1205, 22):
    d.line([x, 862, x, 978], fill=(110, 110, 110, 255), width=4)
for _ in range(6):
    x, y = random.randint(900, 1320), random.randint(700, 1150)
    d.ellipse([x, y, x + 70, y + 46], fill=(170, 150, 110, 255), outline=(90, 76, 50, 255), width=3)

img = vignette(img.filter(ImageFilter.SMOOTH), 0.3, 0.6)
img.save(os.path.join(OUT, "chandlery-cellar.webp"), quality=88)
walls_all["cellar"] = walls

with open(os.path.join(OUT, "walls.json"), "w") as f:
    json.dump(walls_all, f)
print("saved", OUT, {k: len(v) for k, v in walls_all.items()})
