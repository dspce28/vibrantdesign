import sys
sys.path.insert(0, __import__("os").path.dirname(__import__("os").path.abspath(__file__)))
import numpy as np
from common import *

FPS = 30.0
m = manifest()

def signals(a):
    """per-frame signals (isotropic units), NaN where missing"""
    S = dist(a[:, 0], a[:, 9])
    # causal smoothed scale: running median of last 15 valid samples
    Ss = np.full_like(S, np.nan)
    buf = []
    for i, s in enumerate(S):
        if not np.isnan(s):
            buf.append(s)
            if len(buf) > 15:
                buf.pop(0)
        if buf:
            Ss[i] = np.median(buf)
    kc = a[:, [5, 9, 13, 17], :2].mean(1)
    tip = a[:, 8, :2]
    wr = a[:, 0, :2]
    return Ss, kc, tip, wr

def vel(y, Ss, win):
    """signed velocity (up positive) in S/s using sample `win` frames ago, bridging gaps: use nearest valid sample between win and win+9 frames back"""
    n = len(y)
    v = np.full(n, np.nan)
    for i in range(n):
        if np.isnan(y[i]):
            continue
        for back in range(win, win + 10):
            j = i - back
            if j < 0:
                break
            if not np.isnan(y[j]):
                v[i] = -(y[i] - y[j]) / (back / FPS) / Ss[j]
                break
    return v

def events(v, thr, refr=15):
    """indices where |v| crosses thr, with refractory"""
    out = []
    last = -999
    for i, x in enumerate(v):
        if not np.isnan(x) and abs(x) >= thr and i - last > refr:
            out.append((i, np.sign(x)))
            last = i
    return out

names = ["tip", "knuckle", "tip-wrist", "0.5tip+0.5k"]
peaks = {n: {"TUP": [], "TDN": []} for n in names}
bg = {n: {c: [] for c in ("P1F", "P2F", "NOG")} for n in names}   # per-segment max |v|
allv = {n: {c: [] for c in ("P1F", "P2F", "NOG")} for n in names}
dur = {c: 0 for c in ("P1F", "P2F", "NOG")}
WIN = 3
for v in m:
    a = load(v["video"])
    Ss, kc, tip, wr = signals(a)
    sig = {"tip": vel(tip[:, 1], Ss, WIN), "knuckle": vel(kc[:, 1], Ss, WIN), "tip-wrist": vel(tip[:, 1] - wr[:, 1], Ss, WIN)}
    sig["0.5tip+0.5k"] = vel(0.5 * tip[:, 1] + 0.5 * kc[:, 1], Ss, WIN)
    for c, s, e in v["segments"]:
        cn = CLASSES[c]
        lo, hi = max(0, s - 6), min(len(a), e + 7)
        for n in names:
            x = sig[n][lo:hi]
            if cn == "TUP":
                peaks[n][cn].append(np.nanmax(x) if (~np.isnan(x)).any() else np.nan)
            elif cn == "TDN":
                peaks[n][cn].append(-np.nanmin(x) if (~np.isnan(x)).any() else np.nan)
            elif cn in bg[n]:
                x = sig[n][s:e + 1]
                if (~np.isnan(x)).any():
                    bg[n][cn].append(np.nanmax(np.abs(x)))
                    allv[n][cn].append(x)
        if cn in dur:
            dur[cn] += (e - s + 1) / FPS

for n in names:
    print(f"== {n}")
    for c in ("TUP", "TDN"):
        p = np.array(peaks[n][c]); nan = int(np.isnan(p).sum()); p = p[~np.isnan(p)]
        print(f"  {c}: n={len(p)} (+{nan} untracked) peak speed pcts 5/10/25/50/75: " + " ".join(f"{np.percentile(p, q):5.1f}" for q in (5, 10, 25, 50, 75)))
    for c in ("P1F", "P2F", "NOG"):
        x = np.concatenate(allv[n][c])
        for thr in (4, 6, 8, 10, 12):
            cnt = 0
            for seg in allv[n][c]:
                cnt += len(events(seg, thr))
            print(f"  {c}: thr {thr:2d} S/s -> {cnt:5d} events in {dur[c]/60:6.1f} min = {cnt/(dur[c]/60):6.2f}/min", end="")
            for cc in ("TUP", "TDN"):
                p = np.array(peaks[n][cc]); tot = len(p); p = p[~np.isnan(p)]
                print(f" | {cc} recall {100*(p>=thr).sum()/tot:5.1f}%", end="")
            print()
