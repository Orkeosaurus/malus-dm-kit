#!/usr/bin/env python3
"""Judge sound files with a listening model, because Claude cannot hear.

Rule (Dustin, 2026-12-30): every sound file is judged before it goes into the game; a file the model does not hear
as what its name says is replaced, or told to him plainly. The model's word is a check, not a taste.

    python3 tools/judge-sounds.py <file or folder> ...          one line per file: its top labels, and the share of
                                                                 its seconds heard as Speech, Music, Vehicle, Silence
    python3 tools/judge-sounds.py --json <file or folder> ...   the same as JSON

The model is YAMNet (521 everyday sound labels, about 4 MB). Needs ffmpeg, and once per machine:
    pip install ai-edge-litert numpy
The model and its label list are downloaded on first use into ~/.cache/malus-judge-sounds (both hosts are on the
cloud threads' allowed list). It is run in a cloud thread; nothing of it goes on the PC or into the game.

How to read it: it labels each window of about a second, and the numbers are the mean over the windows (0 to 1).
A quiet or very short file gets low numbers; "Music" or "Speech" on most windows of a nature sound is a real fault.
Short dry impacts (a blow, a door) are told apart only roughly.
"""
import csv, json, os, subprocess, sys, urllib.request

MODEL = "https://storage.googleapis.com/mediapipe-models/audio_classifier/yamnet/float32/1/yamnet.tflite"
LABELS = "https://raw.githubusercontent.com/tensorflow/models/master/research/audioset/yamnet/yamnet_class_map.csv"
CACHE = os.path.expanduser("~/.cache/malus-judge-sounds")
WATCH = ["Speech", "Music", "Vehicle", "Silence"]
SOUND = (".ogg", ".wav", ".mp3", ".flac", ".m4a", ".webm")


def fetch(url, name):
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, name)
    if not os.path.exists(path):
        if subprocess.run(["curl", "-sfL", "--max-time", "120", "-o", path + ".part", url]).returncode != 0:
            urllib.request.urlretrieve(url, path + ".part")
        os.replace(path + ".part", path)
    return path


def load():
    import numpy as np
    from ai_edge_litert.interpreter import Interpreter
    names = [r[2] for r in csv.reader(open(fetch(LABELS, "labels.csv"), encoding="utf8"))][1:]
    it = Interpreter(fetch(MODEL, "yamnet.tflite"))
    it.allocate_tensors()
    return np, it, names


def judge(path, np, it, names, most=240):
    i, o = it.get_input_details()[0], it.get_output_details()[0]
    n = int(i["shape"][-1])
    raw = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", path, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"],
                         capture_output=True).stdout
    x = np.frombuffer(raw, dtype=np.float32)
    if not len(x):
        return {"file": path, "ok": False, "why": "ffmpeg read no sound from it"}
    seconds = round(len(x) / 16000, 1)
    if len(x) < n:
        x = np.pad(x, (0, n - len(x)))
    peak = float(np.abs(x).max())
    if peak > 0:
        x = x / peak * 0.7                      # a quiet file is judged as loud as any other
    frames = [x[s:s + n] for s in range(0, len(x) - n + 1, n // 2)]
    if len(frames) > most:
        frames = frames[::len(frames) // most]
    scores = []
    for f in frames:
        it.set_tensor(i["index"], f.reshape(i["shape"]).astype(np.float32))
        it.invoke()
        scores.append(it.get_tensor(o["index"]).reshape(-1))
    s = np.array(scores)
    mean = s.mean(0)
    top = [[names[k], round(float(mean[k]), 2)] for k in mean.argsort()[::-1][:6]]
    share = {w: round(float((s[:, names.index(w)] > 0.3).mean()), 2) for w in WATCH}
    return {"file": path, "ok": True, "seconds": seconds, "heard": top, "share": {k: v for k, v in share.items() if v > 0.02}}


def main(argv):
    as_json = "--json" in argv
    paths = [a for a in argv if not a.startswith("--")]
    if not paths:
        print(__doc__)
        return 2
    files = []
    for p in paths:
        if os.path.isdir(p):
            for root, _, names in os.walk(p):
                files += [os.path.join(root, f) for f in sorted(names) if f.lower().endswith(SOUND)]
        else:
            files.append(p)
    np, it, names = load()
    out = [judge(f, np, it, names) for f in sorted(files)]
    if as_json:
        print(json.dumps(out, indent=1))
    else:
        for r in out:
            if not r["ok"]:
                print(f'{r["file"]}: NOT READ ({r["why"]})')
                continue
            heard = ", ".join(f"{a} {b}" for a, b in r["heard"])
            print(f'{r["file"]}: {r["seconds"]} s | {heard}' + (f' | share of its seconds: {r["share"]}' if r["share"] else ""))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
