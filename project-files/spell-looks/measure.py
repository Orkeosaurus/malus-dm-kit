# How much of its frame a clip fills: the numbers of FILL in area-looks.js (#178 Build 3).
#   python3 -I project-files/spell-looks/measure.py <pack folder> <names.json> <part of a database name> [more parts]
# For each clip: its size and length; e10, e20, e35: how far from its middle it still shows (its alpha at its strongest over the
# clip, averaged round the circle, over .1, .2, .35), as a share of half its width; bb: the box its picture lies in, as shares of
# the frame (left, right, top, bottom: a breath's box); hide: how much of the ground it hides on average. FILL is about e20.
import sys, os, json, subprocess
import numpy as np
from concurrent.futures import ProcessPoolExecutor
if len(sys.argv) < 4: sys.exit("usage: measure.py <pack folder> <names.json> <part of a name> [more]")
PACK, NAMES, PARTS = sys.argv[1], json.load(open(sys.argv[2])), sys.argv[3:]
file = lambda k: os.path.join(PACK, NAMES[k].split("/", 2)[2])

def measure(k):
    f = file(k)
    j = json.loads(subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=codec_name,width,height:format=duration", "-of", "json", f], capture_output=True, text=True).stdout)
    s = j["streams"][0]; w, h, d = s["width"], s["height"], float(j["format"]["duration"]); W, H = 160, max(2, round(80 * h / w) * 2)
    raw = subprocess.run(["ffmpeg", "-v", "error", "-threads", "1", "-c:v", "libvpx-vp9" if s["codec_name"] == "vp9" else "libvpx", "-i", f, "-vf", f"fps={min(8, 40 / d)},scale={W}:{H}:flags=area",
                          "-pix_fmt", "rgba", "-f", "rawvideo", "-"], capture_output=True).stdout
    al = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 4)[..., 3].astype(np.float32) / 255; most, mean = al.max(0), al.mean(0)
    y, x = np.mgrid[0:H, 0:W]; r = np.hypot((x + .5) / W - .5, ((y + .5) / H - .5) * H / W) * 2
    round_ = [most[(r >= q) & (r < q + .02)] for q in np.arange(0, 1, .02)]; round_ = np.array([a.mean() if a.size else 0 for a in round_])
    edge = lambda t: round(float((np.where(round_ > t)[0].max() + 1) * .02), 2) if (round_ > t).any() else 0
    ys, xs = np.where(most > .25); box = [round(float(v), 3) for v in (xs.min() / W, (xs.max() + 1) / W, ys.min() / H, (ys.max() + 1) / H)] if len(xs) else None
    return k, dict(w=w, h=h, secs=round(d, 2), e10=edge(.1), e20=edge(.2), e35=edge(.35), bb=box, hide=round(float(mean[r < (edge(.2) or 1)].mean()), 2))

if __name__ == "__main__":
    with ProcessPoolExecutor(os.cpu_count()) as ex:
        for k, m in ex.map(measure, [k for k in NAMES if any(p in k for p in PARTS) and os.path.exists(file(k))]): print(k, *[f"{a}={b}" for a, b in m.items()])
