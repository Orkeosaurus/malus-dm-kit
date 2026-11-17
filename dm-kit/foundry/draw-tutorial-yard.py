"""Draws the tutorial scene map: the walled yard behind the Crooked Anvil inn.

40 x 28 yards at 50 px per yard (2 yards = 100 px), so the image is 2000 x 1400.
Output: Data\\worlds\\malus\\maps\\tutorial\\practice-yard.webp
Station positions (image px) are printed and must match build-tutorial.js.
"""
import os, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H, YD = 2000, 1400, 50
OUT = os.path.expandvars(r"%LOCALAPPDATA%\FoundryVTT\Data\worlds\malus\maps\tutorial")
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(7)
random.seed(7)


def noise(scale, amp):
    small = rng.random((H // scale + 2, W // scale + 2))
    img = Image.fromarray((small * 255).astype("uint8")).resize((W, H), Image.BICUBIC)
    return (np.asarray(img, dtype="float32") / 255 - 0.5) * amp


# ground: packed mud with straw, a bit of fine grit
base = np.array([112, 92, 66], dtype="float32")
n = noise(40, 40) + noise(8, 18) + noise(2, 10)
ground = np.clip(base[None, None, :] + n[..., None] * np.array([1, 0.9, 0.7]), 0, 255)
img = Image.fromarray(ground.astype("uint8"), "RGB")
d = ImageDraw.Draw(img, "RGBA")

# puddles
for cx, cy, rx, ry in [(1450, 950, 70, 35), (620, 1050, 50, 22), (1150, 560, 40, 18)]:
    d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=(60, 58, 52, 200))
    d.ellipse([cx - rx + 8, cy - ry + 5, cx + rx - 14, cy + ry - 8], fill=(85, 88, 86, 140))

# cobbled path from the gate (south) to the inn door (north)
for y in range(170, 1340, 26):
    for x in range(930 + (13 if (y // 26) % 2 else 0), 1080, 26):
        c = random.randint(115, 150)
        d.rounded_rectangle([x, y, x + 22, y + 22], 5, fill=(c, c - 6, c - 14, 255), outline=(70, 62, 52, 255))

# straw scatter
for _ in range(900):
    x, y = random.randint(80, W - 80), random.randint(180, H - 80)
    a = random.random() * 6.28
    l = random.randint(6, 16)
    d.line([x, y, x + l * np.cos(a), y + l * np.sin(a)], fill=(196, 170, 96, 150), width=2)

# outer stone wall (2 yd ring), gate gap on the south side
WALL = (88, 84, 80, 255)
def stones(x0, y0, x1, y1):
    d.rectangle([x0, y0, x1, y1], fill=WALL)
    for y in range(y0, y1, 22):
        off = 0 if (y // 22) % 2 else 18
        for x in range(x0 - off, x1, 36):
            c = random.randint(110, 145)
            d.rectangle([max(x, x0) + 2, y + 2, min(x + 34, x1) - 2, min(y + 20, y1) - 2], fill=(c, c - 3, c - 8, 255))
stones(0, 1330, 900, H)          # south wall, west of gate
stones(1110, 1330, W, H)         # south wall, east of gate
stones(0, 150, 70, H)            # west wall
stones(W - 70, 150, W, H)        # east wall
# gate: two wooden leaves standing open
for gx, sgn in [(900, 1), (1110, -1)]:
    d.polygon([(gx, 1330), (gx, 1400), (gx + sgn * 26, 1390), (gx + sgn * 26, 1320)], fill=(92, 62, 36, 255), outline=(40, 28, 18, 255))

# the inn's back wall along the north edge, with a door and two windows
d.rectangle([0, 0, W, 150], fill=(64, 46, 34, 255))                    # roof
for x in range(0, W, 40):
    d.line([x, 0, x + 20, 150], fill=(52, 36, 26, 255), width=3)
d.rectangle([0, 130, W, 160], fill=(150, 140, 120, 255), outline=(60, 50, 40, 255))  # timber-framed wall
d.rectangle([965, 125, 1045, 165], fill=(96, 64, 34, 255), outline=(30, 20, 12, 255))  # back door
for wx in (500, 1500):
    d.rectangle([wx, 132, wx + 70, 156], fill=(230, 196, 110, 255), outline=(40, 30, 20, 255))  # lit windows

def shadow(box, r=10):
    x0, y0, x1, y1 = box
    d.rounded_rectangle([x0 + 8, y0 + 10, x1 + 8, y1 + 10], r, fill=(0, 0, 0, 70))

def crate(x, y, s=90):
    shadow([x, y, x + s, y + s], 4)
    d.rectangle([x, y, x + s, y + s], fill=(150, 110, 62, 255), outline=(60, 40, 20, 255), width=4)
    d.line([x, y, x + s, y + s], fill=(90, 62, 32, 255), width=5)
    d.line([x + s, y, x, y + s], fill=(90, 62, 32, 255), width=5)

def barrel(cx, cy, r=38):
    d.ellipse([cx - r + 7, cy - r + 9, cx + r + 7, cy + r + 9], fill=(0, 0, 0, 70))
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(122, 84, 46, 255), outline=(50, 34, 18, 255), width=4)
    d.ellipse([cx - r + 10, cy - r + 10, cx + r - 10, cy + r - 10], outline=(70, 70, 74, 255), width=4)

# STATION 1 (NW): hay pile with a lost coin
hx, hy = 330, 420
d.ellipse([hx - 170 + 10, hy - 110 + 14, hx + 170 + 10, hy + 110 + 14], fill=(0, 0, 0, 70))
for i in range(260):
    a, rr = random.random() * 6.28, random.random() ** 0.6
    x, y = hx + 160 * rr * np.cos(a), hy + 100 * rr * np.sin(a)
    c = random.randint(170, 220)
    d.line([x, y, x + random.randint(-18, 18), y + random.randint(-10, 10)], fill=(c, c - 30, 80, 255), width=4)

# STATION 2 (NE): stacked crates and barrels against the wall (Climb), lamp post
for (x, y) in [(1620, 230), (1715, 230), (1810, 230), (1715, 325), (1810, 325)]:
    crate(x, y)
d.rectangle([1735, 250, 1885, 300], outline=(60, 40, 20, 180), width=2)
barrel(1580, 380); barrel(1660, 440)

# STATION 3 (W): the pedlar's stall (Haggle, Evaluate) with awning
sx, sy = 170, 760
shadow([sx, sy, sx + 260, sy + 120])
d.rectangle([sx, sy, sx + 260, sy + 120], fill=(132, 96, 58, 255), outline=(50, 34, 18, 255), width=4)
for i, col in enumerate([(160, 40, 40, 235), (220, 200, 160, 235)] * 4):
    d.rectangle([sx - 20 + i * 37, sy - 70, sx + 17 + i * 37, sy - 10], fill=col)
d.rectangle([sx - 20, sy - 70, sx + 280, sy - 10], outline=(60, 20, 20, 255), width=3)
for i in range(6):   # wares
    d.ellipse([sx + 20 + i * 38, sy + 40, sx + 46 + i * 38, sy + 66], fill=(random.randint(120, 220), random.randint(90, 180), 60, 255), outline=(40, 30, 20, 255))

# STATION 4 (centre east): chalk sparring ring (opposed tests, combat)
rcx, rcy, rr = 1400, 800, 230
d.ellipse([rcx - rr, rcy - rr, rcx + rr, rcy + rr], outline=(236, 232, 214, 230), width=8)
d.ellipse([rcx - rr + 14, rcy - rr + 14, rcx + rr - 14, rcy + rr - 14], fill=(126, 104, 74, 90))
# weapon rack beside it
d.rectangle([1700, 620, 1730, 900], fill=(96, 64, 34, 255), outline=(40, 26, 14, 255), width=3)
for y in range(640, 890, 42):
    d.line([1690, y, 1780, y - 30], fill=(170, 170, 176, 255), width=6)
# practice post (pell)
d.ellipse([1180, 1060, 1240, 1120], fill=(0, 0, 0, 70))
d.ellipse([1170, 1050, 1230, 1110], fill=(140, 100, 60, 255), outline=(50, 34, 18, 255), width=5)

# STATION 5 (SW): the well and the rat-gnawed cellar hatch (the fight)
wx, wy = 520, 1150
d.ellipse([wx - 80 + 8, wy - 80 + 10, wx + 80 + 8, wy + 80 + 10], fill=(0, 0, 0, 80))
d.ellipse([wx - 80, wy - 80, wx + 80, wy + 80], fill=(120, 116, 110, 255), outline=(60, 58, 54, 255), width=6)
d.ellipse([wx - 52, wy - 52, wx + 52, wy + 52], fill=(20, 26, 30, 255))
d.line([wx - 90, wy, wx + 90, wy], fill=(96, 64, 34, 255), width=10)
hx2, hy2 = 260, 1120
d.rectangle([hx2, hy2, hx2 + 120, hy2 + 90], fill=(70, 48, 28, 255), outline=(30, 20, 12, 255), width=5)
for x in range(hx2 + 20, hx2 + 120, 25):
    d.line([x, hy2, x, hy2 + 90], fill=(50, 34, 20, 255), width=3)
d.polygon([(hx2 + 95, hy2 + 90), (hx2 + 120, hy2 + 70), (hx2 + 120, hy2 + 90)], fill=(10, 8, 6, 255))  # gnawed corner
# a few loose barrels and a cart by the gate
barrel(1250, 1250, 34); barrel(1320, 1270, 34)
cx0, cy0 = 640, 640
shadow([cx0, cy0, cx0 + 220, cy0 + 110])
d.rectangle([cx0, cy0, cx0 + 220, cy0 + 110], fill=(140, 100, 58, 255), outline=(50, 34, 18, 255), width=5)
for wy2 in (cy0 - 12, cy0 + 102):
    d.rectangle([cx0 + 30, wy2, cx0 + 80, wy2 + 20], fill=(60, 44, 28, 255))
    d.rectangle([cx0 + 140, wy2, cx0 + 190, wy2 + 20], fill=(60, 44, 28, 255))
d.line([cx0 + 220, cy0 + 55, cx0 + 330, cy0 + 55], fill=(96, 64, 34, 255), width=8)

# vignette
v = Image.new("L", (W, H), 0)
ImageDraw.Draw(v).rectangle([0, 0, W, H], fill=0)
yy, xx = np.mgrid[0:H, 0:W]
dist = np.sqrt(((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2)
shade = np.clip(1.08 - 0.28 * dist ** 2, 0.6, 1)[..., None]
out = (np.asarray(img, dtype="float32") * shade).clip(0, 255).astype("uint8")
Image.fromarray(out).filter(ImageFilter.SMOOTH).save(os.path.join(OUT, "practice-yard.webp"), quality=88)
print("saved", os.path.join(OUT, "practice-yard.webp"))
