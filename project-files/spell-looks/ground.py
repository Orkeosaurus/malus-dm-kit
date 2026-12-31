# The areas' film (#178 Build 3), first step: a wider map to draw them on, and the tokens cut out to set down on it.
#   python3 -I ground.py <folder of backgrounds> <every-effect.mp4> <out folder>
# Backgrounds are the spell film's own (render.py): the sandbox map's round square with a caster and a target on it. Here it is
# shrunk to half, its two tokens painted over with cobbles from beside them, and its stones laid over the whole picture.
# The troll and the wolf come from the film of every effect. Out: ground.png, and <look>.png for each token, 1 square wide.
import sys, os, subprocess
import numpy as np, cv2
S, W, H = 209.3, 1920, 1080
bgs, film, out = sys.argv[1:4]; os.makedirs(out, exist_ok=True)

def read(who): return cv2.imread(os.path.join(bgs, who + ".png"))
def disc(n, r):
    y, x = np.mgrid[0:n, 0:n] - (n - 1) / 2; return np.clip(r - np.hypot(x, y) + .5, 0, 1)
def cut(img, x, y, r, name, mask=None):
    """A token out of a picture: the round of radius r about x, y (or the mask given), as wide as its square."""
    n = round(r / .492); x0, y0 = round(x - n / 2), round(y - n / 2); a = img[y0:y0 + n, x0:x0 + n]
    m = disc(n, r) if mask is None else mask[y0:y0 + n, x0:x0 + n]
    cv2.imwrite(os.path.join(out, name + ".png"), np.dstack([a, (m * 255).astype(np.uint8)]))

half = cv2.resize(read("spell-fire"), (W // 2, H // 2), interpolation=cv2.INTER_AREA).astype(np.float32); s = S / 2
for x, dx in ((480 - 1.5 * s, 150), (480 + 1.5 * s, -150)):      # cobbles from beside each token, over it
    x0, y0, n = round(x - 70), 270 - 70, 140; m = cv2.GaussianBlur(disc(n, 58).astype(np.float32), (0, 0), 3)[..., None]
    half[y0:y0 + n, x0:x0 + n] = half[y0:y0 + n, x0:x0 + n] * (1 - m) + half[y0:y0 + n, x0 + dx:x0 + dx + n] * m
cobbles = half[125:535, 160:745]                                 # all stones: laid over the whole picture, turned over at each edge
ch, cw = cobbles.shape[:2]; top, left = (H - ch) // 2, (W - cw) // 2
big = cv2.copyMakeBorder(cobbles, top, H - top - ch, left, W - left - cw, cv2.BORDER_REFLECT)
cv2.imwrite(os.path.join(out, "ground.png"), np.clip(big + .5, 0, 255).astype(np.uint8))

for look, who in dict(bright="spell-fire", celestial="spell-heavens", gold="spell-metal", amber="spell-beasts", jade="spell-life", hierophant="spell-light", amethyst="spell-death",
                      grey="spell-shadow", wizard="spell-petty", hedge="spell-hedgecraft", cultist="spell-dark", priest="prayer").items(): cut(read(who), 960 - 1.5 * S, 540, S * .492, look)
cut(read("spell-fire"), 960 + 1.5 * S, 540, S * .492, "orc")
for look in ("soldier", "engineer", "slayer"): cut(read("spell-life"), 960 + 1.5 * S, 540, S * .492, look)
def still(t):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", str(t), "-i", film, "-frames:v", "1", "-pix_fmt", "bgr24", "-f", "rawvideo", "-"], capture_output=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(H, W, 3)
cut(still(112), 636, 452, 222, "troll")
w = still(108); m = np.zeros((H, W), np.uint8)                   # the wolf leaves its round: cut along its outline, with the round
cv2.grabCut(w, m, (400, 330, 350, 320), np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_RECT)
m = np.where((m == 1) | (m == 3), 1, 0).astype(np.float32); cv2.circle(m, (638, 452), 110, 1, -1); m = cv2.GaussianBlur(m, (0, 0), 1)
cut(w, 575, 452, 170, "wolf", m)
