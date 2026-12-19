import sys
sys.path.insert(0, __import__("os").path.dirname(__import__("os").path.abspath(__file__)))
import numpy as np
from common import *

FPS = 30.0
m = manifest()

def robust_size(a):
    s = np.maximum(dist(a[:, 0], a[:, 9]), 1.3 * dist(a[:, 5], a[:, 17]))
    out = np.full_like(s, np.nan); buf = []
    for i, x in enumerate(s):
        if not np.isnan(x):
            buf.append(x)
            if len(buf) > 15: buf.pop(0)
        if buf: out[i] = np.median(buf)
    return out

def strokes(y, S, lo, hi, vmin=2.0):
    """Split y[lo:hi] (up positive, in S units) into vertical strokes: maximal runs where the 2-frame velocity keeps one sign and exceeds vmin.
    Gaps are bridged by linear interpolation up to 10 frames."""
    idx = np.arange(lo, hi)
    yy = y[lo:hi].copy()
    ok = ~np.isnan(yy)
    if ok.sum() < 4: return []
    yy = np.interp(idx, idx[ok], yy[ok])
    v = np.zeros_like(yy)
    v[2:] = (yy[2:] - yy[:-2]) / (2 / FPS)
    out = []
    i = 0
    n = len(yy)
    while i < n:
        if abs(v[i]) >= vmin:
            sgn = np.sign(v[i]); j = i
            while j + 1 < n and np.sign(v[j + 1]) == sgn and abs(v[j + 1]) >= vmin * 0.5: j += 1
            travel = yy[j] - yy[max(0, i - 2)]
            out.append({"dir": int(sgn), "t0": lo + i - 2, "t1": lo + j, "travel": float(travel), "peak": float(np.max(np.abs(v[i:j + 1])))})
            i = j + 1
        else:
            i += 1
    return out

rows = {"TUP": [], "TDN": []}
for v in m:
    a = load(v["video"])
    S = robust_size(a)
    for name, pt in (("tip", a[:, 8, 1]),):
        y = -pt / S   # up positive, S units (per-frame S: slight distortion, fine for stats)
        for c, s, e in v["segments"]:
            cn = CLASSES[c]
            if cn not in rows: continue
            want = 1 if cn == "TUP" else -1
            st = strokes(y, S, max(0, s - 20), min(len(y), e + 31))
            if not st: continue
            # main stroke = fastest stroke in the wanted direction overlapping the segment
            cand = [k for k in st if k["dir"] == want and k["t1"] >= s - 3 and k["t0"] <= e + 3]
            if not cand:
                rows[cn].append(None); continue
            main = max(cand, key=lambda k: k["peak"])
            i = st.index(main)
            prev = st[i - 1] if i > 0 and st[i - 1]["dir"] == -want and main["t0"] - st[i - 1]["t1"] <= 12 else None
            nxt = st[i + 1] if i + 1 < len(st) and st[i + 1]["dir"] == -want else None
            rows[cn].append({"main": main, "prev": prev, "next": nxt})

for cn in rows:
    R = rows[cn]; ok = [r for r in R if r]
    print(f"== {cn}: {len(R)} segs, main stroke found in {len(ok)}")
    mp = np.array([r["main"]["peak"] for r in ok]); mt = np.array([abs(r["main"]["travel"]) for r in ok]); md = np.array([r["main"]["t1"] - r["main"]["t0"] for r in ok])
    print("  main peak S/s pcts 10/25/50/75/90:", " ".join(f"{np.percentile(mp, q):5.1f}" for q in (10, 25, 50, 75, 90)))
    print("  main travel S   pcts 10/25/50/75/90:", " ".join(f"{np.percentile(mt, q):5.2f}" for q in (10, 25, 50, 75, 90)))
    print("  main duration frames 10/50/90:", " ".join(f"{np.percentile(md, q):4.0f}" for q in (10, 50, 90)))
    wp = [r for r in ok if r["prev"]]
    print(f"  wind-up stroke (opposite, ends <=0.4s before main): {len(wp)} ({100*len(wp)/len(ok):.0f}%)")
    if wp:
        ratio = np.array([r["prev"]["peak"] / r["main"]["peak"] for r in wp]); tr = np.array([abs(r["prev"]["travel"]) / abs(r["main"]["travel"]) for r in wp])
        pk = np.array([r["prev"]["peak"] for r in wp])
        print("    wind-up peak S/s 10/25/50/75/90:", " ".join(f"{np.percentile(pk, q):5.1f}" for q in (10, 25, 50, 75, 90)))
        print("    wind-up/main peak ratio 10/25/50/75/90:", " ".join(f"{np.percentile(ratio, q):5.2f}" for q in (10, 25, 50, 75, 90)), f"| share with wind-up peak >= 6 S/s: {100*(pk>=6).mean():.0f}%  >=8: {100*(pk>=8).mean():.0f}%")
        print("    wind-up/main travel ratio 10/25/50/75/90:", " ".join(f"{np.percentile(tr, q):5.2f}" for q in (10, 25, 50, 75, 90)))
    nx = [r for r in ok if r["next"]]
    print(f"  return stroke found after main: {len(nx)} ({100*len(nx)/len(ok):.0f}%)")
    if nx:
        ratio = np.array([r["next"]["peak"] / r["main"]["peak"] for r in nx]); gap = np.array([r["next"]["t0"] - r["main"]["t1"] for r in nx]); tr = np.array([abs(r["next"]["travel"]) / abs(r["main"]["travel"]) for r in nx])
        print("    return/main peak ratio 10/25/50/75/90:", " ".join(f"{np.percentile(ratio, q):5.2f}" for q in (10, 25, 50, 75, 90)))
        print("    return/main travel ratio 10/25/50/75/90:", " ".join(f"{np.percentile(tr, q):5.2f}" for q in (10, 25, 50, 75, 90)))
        print("    gap main-end -> return-start (frames) 10/25/50/75/90:", " ".join(f"{np.percentile(gap, q):4.0f}" for q in (10, 25, 50, 75, 90)))
