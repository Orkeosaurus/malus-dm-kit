#!/usr/bin/env python3
"""Measure sound files for a fight's sounds (background sounds #174, Build 2): how loud each is, and where its beat is.

    python3 tools/wfrp-sounds/measure.py <folder> [name ...]     one line per file, as effects-sounds.js FILES has it

loud: the loudest 200 ms, in dB (a blow is over in less than a second, so a mean over the whole file would say little);
at: when its loudest moment comes, ms after skip; skip: the ms of near silence before it (30 dB under its peak), which
the game jumps over. Needs ffmpeg and numpy. Run in a cloud thread; the audio itself is never in the repo.
"""
import os, subprocess, sys
import numpy as np

RATE = 44100


def measure(path):
    raw = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", path, "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"], capture_output=True).stdout
    x = np.frombuffer(raw, dtype=np.float32).astype(np.float64)
    if not len(x) or not np.abs(x).max():
        return None

    def loudest(ms):
        n = int(RATE * ms / 1000)
        y = np.pad(x, (0, max(0, n - len(x))))
        c = np.cumsum(np.concatenate([[0], y ** 2]))
        r = np.sqrt(np.maximum(c[n:] - c[:-n], 0) / n)
        i = int(r.argmax())
        return 20 * np.log10(max(r[i], 1e-6)), 1000 * (i + n / 2) / RATE

    skip = 1000 * int(np.argmax(np.abs(x) > np.abs(x).max() * 10 ** (-30 / 20))) / RATE
    skip = int(skip) if skip >= 30 else 0
    return {"loud": round(loudest(200)[0], 1), "at": max(0, int(loudest(50)[1]) - skip), "skip": skip, "ms": int(1000 * len(x) / RATE)}


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    root, names = sys.argv[1], sys.argv[2:]
    for d, _, files in sorted(os.walk(root)):
        for f in sorted(files):
            name = os.path.relpath(os.path.join(d, f), root).replace(os.sep, "/")
            if not f.endswith((".ogg", ".wav", ".mp3")) or (names and not any(name.startswith(n) for n in names)):
                continue
            m = measure(os.path.join(d, f))
            print(f'"{name}": {{ loud: {m["loud"]}, at: {m["at"]}{", skip: %d" % m["skip"] if m["skip"] else ""} }},   // {m["ms"]} ms' if m else f"{name}: no sound read from it")
