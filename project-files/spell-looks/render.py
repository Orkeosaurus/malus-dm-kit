# The video of every spell's look, second step: draws each one as Foundry would, over the real map (issue #180).
#   python3 -I render.py <plan.json> <folder of backgrounds> <out folder> [--still] [--half] [--only id,id]
# Backgrounds: the first frame of each lore's clip in the film of 2026-12-30 (spell-<lore>.png, prayer.png): the sandbox map,
# the real wizard and the orc, nothing playing yet. A piece is placed, sized, sped up, faded and recoloured as Sequencer
# does it: PIXI's ColorMatrix sums (hue, saturate, brightness), a tint before them, premultiplied alpha. What lies under the
# tokens is drawn first and the tokens laid over it again. --still: four moments of each in one row, to look at.
# A plan of areas (plan.mjs --areas) is drawn on ground.py's wider map, its folder given in place of the backgrounds: its own tokens
# are set down on it and the ring the players see is drawn round the area, so a burst can be judged against its true size.
import sys, os, json, subprocess, math
import numpy as np, cv2
from concurrent.futures import ProcessPoolExecutor
cv2.setNumThreads(1)
FPS, S, W, H = 30, 209.3, 1920, 1080

def matrix(c):
    m = np.eye(3)
    for k, v in (c or {}).items():
        if k == "hue":
            a = math.radians(v); cs, sn = math.cos(a), math.sin(a); w = 1 / 3; q = math.sqrt(w)
            A, B, C = cs + (1 - cs) * w, w * (1 - cs) - q * sn, w * (1 - cs) + q * sn
            n = np.array([[A, B, C], [C, A, B], [B, C, A]])
        elif k == "saturate":
            x = v * 2 / 3 + 1; y = (x - 1) * -.5; n = np.full((3, 3), y); np.fill_diagonal(n, x)
        elif k == "brightness": n = np.eye(3) * v
        else: raise SystemExit("unknown " + k)
        m = m @ n
    return m

def probe(f):
    j = json.loads(subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=codec_name,width,height:format=duration", "-of", "json", f], capture_output=True, text=True).stdout)
    s = j["streams"][0]; return s["codec_name"], s["width"], s["height"], float(j["format"]["duration"])

class Piece:
    def __init__(s, p, k):
        codec, w, h, d = probe(p["file"]); s.p = p; own = d * 1000 / p["rate"]
        s.start = p["delay"]; s.skip = p.get("skip", 0) / p["rate"]; s.len = p["ms"] or own - s.skip; s.fade = p["fade"]; s.rise = p.get("rise", 0); s.dim = p.get("opacity", 1)
        s.m = matrix(p["colour"]).astype(np.float32)
        if p["tint"]: s.m = s.m @ np.diag([int(p["tint"][i:i + 2], 16) / 255 for i in (1, 3, 5)]).astype(np.float32)
        s.plain = np.allclose(s.m, np.eye(3))
        if p["to"]:
            dx, dy = p["to"]["x"] - p["from"]["x"], p["to"]["y"] - p["from"]["y"]
            pad = 200 if p["flies"] else 0; f = math.hypot(dx, dy) / (w - 2 * pad)
            s.size = (w * f * k, h * f * k); s.turn = math.degrees(math.atan2(dy, dx)); s.anchor = pad * f * k
        else:
            sw, sh = p["size"]; s.size = (sw * k, (sh if sh else sw * h / w) * k); s.turn = p.get("turn", 0)
        s.at = (p["from"]["x"] * k, p["from"]["y"] * k)
        s.w, s.h = max(2, round(s.size[0] / 2) * 2), max(2, round(s.size[1] / 2) * 2)
        s.dec = ["ffmpeg", "-v", "error", "-threads", "1", "-c:v", "libvpx-vp9" if codec == "vp9" else "libvpx", *(["-stream_loop", "-1"] if s.len > own - s.skip + 40 else []), "-i", p["file"],
                 "-vf", f"setpts=PTS/{p['rate']},fps={FPS},scale={s.w}:{s.h}:flags=bilinear", "-pix_fmt", "rgba", "-f", "rawvideo", "-"]
        s.pipe = None; s.n = 0; s.last = None
    def frame(s, t):
        t -= s.start
        if t < 0 or t >= s.len: return None
        if s.pipe is None: s.pipe = subprocess.Popen(s.dec, stdout=subprocess.PIPE, bufsize=s.w * s.h * 4)
        want = int((t + s.skip) * FPS / 1000)
        while s.n <= want:
            b = s.pipe.stdout.read(s.w * s.h * 4)
            if len(b) < s.w * s.h * 4: s.n = 10 ** 9; break
            s.last = b; s.n += 1
        if s.last is None: return None
        a = np.frombuffer(s.last, np.uint8).reshape(s.h, s.w, 4).astype(np.float32) / 255
        rgb, al = a[..., :3], a[..., 3:]
        if not s.plain: rgb = np.maximum(rgb @ s.m.T, 0)
        left = s.len - t; o = (min(1, left / s.fade) if s.fade else 1) * (min(1, t / s.rise) if s.rise else 1) * s.dim
        out = np.concatenate([np.minimum(rgb * al, 1), al], 2) * o
        k = 1
        f = s.p["fall"]
        if f and t < f["ms"]: k = f["from"] + (1 - f["from"]) * (t / f["ms"]) ** 2
        return out, k
    def close(s):
        if s.pipe: s.pipe.kill(); s.pipe.stdout.close(); s.pipe.wait()

def lay(img, got, pc):
    src, k = got; h, w = src.shape[:2]
    if pc.p["to"] or pc.turn:
        a = math.radians(pc.turn); M = np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0]], np.float32)
        ox, oy = pc.anchor if pc.p["to"] else w / 2, h / 2
        M[:, 2] = [pc.at[0] - (M[0, 0] * ox + M[0, 1] * oy), pc.at[1] - (M[1, 0] * ox + M[1, 1] * oy)]
    else: M = np.array([[k, 0, pc.at[0] - k * w / 2], [0, k, pc.at[1] - k * h / 2]], np.float32)
    c = (M[:, :2] @ np.array([[0, w, 0, w], [0, 0, h, h]], np.float32)) + M[:, 2:]
    x0, y0 = np.maximum(np.floor(c.min(1)).astype(int), 0); x1, y1 = np.minimum(np.ceil(c.max(1)).astype(int), [img.shape[1], img.shape[0]])
    if x1 <= x0 or y1 <= y0: return
    M[:, 2] -= [x0, y0]
    s = cv2.warpAffine(src, M, (int(x1 - x0), int(y1 - y0)), flags=cv2.INTER_LINEAR)
    r = img[y0:y1, x0:x1]; r *= 1 - s[..., 3:]; r += s[..., :3]; np.minimum(r, 1, out=r)

def disc(k, c):
    y, x = np.mgrid[0:round(H * k), 0:round(W * k)]
    return np.clip((S * .492 * k - np.hypot(x - c[0] * k, y - c[1] * k)) / (1.2 * k) + .5, 0, 1).astype(np.float32)[..., None]

def known(s, bgdir, k, w, h):
    who = s["cast"].replace("-area", ""); f = os.path.join(bgdir, ("prayer" if who == "faith" else "spell-" + who) + ".png")
    bg = cv2.cvtColor(cv2.imread(f), cv2.COLOR_BGR2RGB); bg = cv2.resize(bg, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    main = [(960 - 1.5 * S, 540), (960 + 1.5 * S, 540)]; masks = [disc(k, c) for c in main]
    for c in s["tokens"][2:]:                                     # an area's other two targets: the same orc, set down again
        dx, dy = round((c[0] - main[1][0]) * k), round((c[1] - main[1][1]) * k)
        m = disc(k, c); t = np.roll(bg, (dy, dx), (0, 1)); bg = bg * (1 - m) + t * m; masks.append(m)
    mask = np.maximum.reduce(masks)
    return bg, mask

def field(s, bgdir, k, w, h):
    """An area's map: the wide ground, the ring drawn on it, and each token of the shot set down (ground.py)."""
    load = lambda n: cv2.imread(os.path.join(bgdir, n + ".png"), -1).astype(np.float32) / 255
    g = load("ground")[..., 2::-1]; z = s["square"] / (S / 2)
    if z > 1: a, b = round(H / z / 2), round(W / z / 2); g = g[H // 2 - a:H // 2 + a, W // 2 - b:W // 2 + b]
    bg = cv2.resize(g, (w, h), interpolation=cv2.INTER_AREA if z <= 1 else cv2.INTER_LINEAR); r = s.get("ring")
    if r:                                                         # as area-lasting.js's Region looks: its colour, thin, and a stronger edge
        c = [int(r["colour"][i:i + 2], 16) / 255 for i in (1, 3, 5)]; m = np.zeros((h, w), np.uint8); e = m.copy(); px = lambda p: (round(p[0] * k), round(p[1] * k)); t = max(2, round(4 * k))
        if "r" in r: cv2.circle(m, px(r["at"]), round(r["r"] * k), 255, -1, cv2.LINE_AA); cv2.circle(e, px(r["at"]), round(r["r"] * k), 255, t, cv2.LINE_AA)
        else:
            a, b = np.array(r["from"]), np.array(r["to"]); u = (b - a) / np.hypot(*(b - a)); v = np.array([-u[1], u[0]]) * r["half"]
            q = np.array([a + v, b + v, b - v, a - v]) * k; q = q.round().astype(np.int32); cv2.fillPoly(m, [q], 255, cv2.LINE_AA); cv2.polylines(e, [q], True, 255, t, cv2.LINE_AA)
        o = np.maximum(m / 255 * .18, e / 255 * .85)[..., None].astype(np.float32); bg = bg * (1 - o) + np.array(c, np.float32) * o
    mask = np.zeros((h, w, 1), np.float32)
    for f in s["field"]:
        n = round(f["size"] * k); t = cv2.resize(load(f["look"]), (n, n), interpolation=cv2.INTER_AREA); x, y = round(f["at"][0] * k - n / 2), round(f["at"][1] * k - n / 2)
        x0, y0, x1, y1 = max(x, 0), max(y, 0), min(x + n, w), min(y + n, h)
        if x1 <= x0 or y1 <= y0: continue
        t = t[y0 - y:y1 - y, x0 - x:x1 - x]; al = t[..., 3:]
        bg[y0:y1, x0:x1] = bg[y0:y1, x0:x1] * (1 - al) + t[..., 2::-1] * al; mask[y0:y1, x0:x1] = np.maximum(mask[y0:y1, x0:x1], al)
    return bg.astype(np.float32), mask

def one(a):
    s, bgdir, out, still, half = a; k = .5 if half else 1; w, h = round(W * k), round(H * k)
    bg, mask = (field if "field" in s else known)(s, bgdir, k, w, h)
    ps = [Piece(p, k) for p in s["pieces"]]; end = max(p.start + p.len for p in ps) + 150; n = int(end * FPS / 1000)
    path = os.path.join(out, s["id"] + (".png" if still else ".mp4"))
    enc = None if still else subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w}x{h}", "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "veryfast", "-crf", "16",
                                               "-pix_fmt", "yuv420p", "-threads", "1", path], stdin=subprocess.PIPE)
    keep = {int(n * q) for q in ((.08, .2, .36, .8) if "field" in s else (.18, .36, .52, .7))}; row = []
    for i in range(n):
        t = i * 1000 / FPS; img = bg.copy(); any_below = False
        if still and i not in keep:
            continue
        for p in ps:
            if p.p["below"] and (g := p.frame(t)): lay(img, g, p); any_below = True
        if any_below: img = img * (1 - mask) + bg * mask
        for p in ps:
            if not p.p["below"] and (g := p.frame(t)): lay(img, g, p)
        u = (img * 255 + .5).astype(np.uint8)
        if still: row.append(u)
        else: enc.stdin.write(u.tobytes())
    for p in ps: p.close()
    if still:
        if "field" in s: row = [np.concatenate(row[:2], 1), np.concatenate(row[2:], 1)]
        cv2.imwrite(path, cv2.cvtColor(np.concatenate(row, 0 if "field" in s else 1), cv2.COLOR_RGB2BGR))
    else: enc.stdin.close(); enc.wait()
    return s["id"], n / FPS

if __name__ == "__main__":
    a = [x for x in sys.argv[1:] if not x.startswith("--")]; o = sys.argv[1:]
    plan = json.load(open(a[0])); only = a[3].split(",") if "--only" in o else None; os.makedirs(a[2], exist_ok=True)
    todo = [(s, a[1], a[2], "--still" in o, "--half" in o) for s in plan if not only or s["id"] in only]
    with ProcessPoolExecutor(os.cpu_count()) as ex: secs = dict(ex.map(one, todo))
    f = os.path.join(a[2], "secs.json"); old = json.load(open(f)) if os.path.exists(f) else {}
    json.dump({**old, **secs}, open(f, "w")); print(len(secs), "looks,", round(sum(secs.values())), "seconds of film")
