# Stand-in drum track for the trailer, built from the page's cue list (film.mjs info): python3 score.py <cues.json> <out.wav>.
# Replaced by the real music in the finished cut. Brief project-files/briefs/trailer.md.
import json, sys, wave
import numpy as np
SR = 48000
d = json.load(open(sys.argv[1])); T = d['total']; cues = d['cues']
n = int(T * SR); out = np.zeros(n + SR * 4, dtype=np.float32)
rng = np.random.default_rng(7)
def add(sig, t, g=1.0):
    i = int(t * SR); out[i:i + len(sig)] += (sig * g).astype(np.float32)
def lpf(x, cutoff):  # FFT brick-ish low-pass, cheap
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X *= 1 / (1 + (f / cutoff) ** 4); return np.fft.irfft(X, len(x))
def drum(f0, f1, dur, click=0.3):
    t = np.arange(int(dur * SR)) / SR
    f = f1 + (f0 - f1) * np.exp(-t / 0.045); ph = 2 * np.pi * np.cumsum(f) / SR
    body = np.sin(ph) * np.exp(-t / (dur / 4.5))
    nz = lpf(rng.standard_normal(len(t)), 1800) * np.exp(-t / 0.03) * click
    return body + nz
hit = drum(120, 52, 0.9); big = drum(95, 38, 2.2, 0.5) + np.pad(drum(150, 60, 0.9), (0, int(1.3 * SR)))[:int(2.2 * SR)] * 0.6
tb = np.arange(int(2.5 * SR)) / SR; crash = lpf(rng.standard_normal(len(tb)), 5000) * np.exp(-tb / 0.6) * 0.25
tl = np.arange(int(4 * SR)) / SR; low = np.sin(2 * np.pi * 36 * tl) * np.exp(-tl / 1.3) * np.minimum(1, tl / 0.02)
tk = np.arange(int(0.03 * SR)) / SR; tick = np.sin(2 * np.pi * 2400 * tk) * np.exp(-tk / 0.004)
for c in cues:
    k, t = c['k'], c['t']
    if k == 'hit': add(hit, t, 0.62)
    elif k == 'big': add(big, t, 0.9); add(crash, t, 1.0)
    elif k == 'low': add(low, t, 0.75)
    elif k == 'tick':
        for j in range(int(1.6 * 15)): add(tick, t + 0.45 + j / 15, 0.10 + 0.05 * (j % 3 == 0))
    elif k == 'swell':
        L = int(2.4 * SR); ts = np.arange(L) / SR; sw = lpf(rng.standard_normal(L), 3500) * (ts / 2.4) ** 3 * 0.30; add(sw, t)
# Drone: low fifth with slow movement
t = np.arange(n) / SR
dr = sum(np.sin(2 * np.pi * f * t + p) * a for f, p, a in [(55, 0, 1), (55.4, 1, .7), (82.4, 2, .55), (110.3, .5, .35), (164.8, 1.7, .12)])
dr *= 0.5 + 0.5 * np.sin(2 * np.pi * 0.07 * t) ** 2
env = np.minimum(1, t / 3.0) * np.minimum(1, np.maximum(0, (T - t) / 3.0))
out[:n] += (dr * env * 0.085).astype(np.float32)
# Title chord under the last cue marked 'big'
tt = [c['t'] for c in cues if c['k'] == 'big'][-1]
L = int(9 * SR); tc = np.arange(L) / SR
ch = sum(np.sin(2 * np.pi * f * tc) + 0.5 * np.sin(2 * np.pi * f * 1.004 * tc + 1) for f in (110, 164.8, 220, 261.6, 329.6))
ch = lpf(ch, 900) * np.minimum(1, tc / 0.4) * np.exp(-tc / 4.0) * 0.045
add(ch, tt)
# Simple hall: decaying noise impulse, 22% wet, stereo from two impulses
def hall(x, seed):
    r = np.random.default_rng(seed); L = int(1.8 * SR); ti = np.arange(L) / SR
    ir = r.standard_normal(L) * np.exp(-ti / 0.45); ir = lpf(ir, 4000); ir /= np.sqrt((ir ** 2).sum())
    N = len(x) + L; return np.fft.irfft(np.fft.rfft(x, N) * np.fft.rfft(ir, N), N)[:len(x)]
dry = out[:n + SR * 2].astype(np.float64)
st = np.stack([dry + 0.22 * hall(dry, 1), dry + 0.22 * hall(dry, 2)], 1)
st[-SR * 2:] *= np.linspace(1, 0, SR * 2)[:, None]
st = np.tanh(st * 1.4) / np.tanh(1.4); st *= 0.89 / np.abs(st).max()
w = wave.open(sys.argv[2], 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
w.writeframes((st[:n + SR] * 32767).astype('<i2').tobytes()); w.close()
print('wrote', sys.argv[2], round((n + SR) / SR, 2), 's')
