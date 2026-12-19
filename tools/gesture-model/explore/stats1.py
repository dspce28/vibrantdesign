import sys
sys.path.insert(0, __import__("os").path.dirname(__import__("os").path.abspath(__file__)))
import numpy as np
from common import *

m = manifest()
per = {c: {"n": 0, "frames": 0, "det": 0, "len": [], "size": [], "detfrac": []} for c in CLASSES}
for v in m:
    a = load(v["video"])
    ok = ~np.isnan(a[:, 0, 0])
    size = dist(a[:, 0], a[:, 9])
    for c, s, e in v["segments"]:
        p = per[CLASSES[c]]
        p["n"] += 1
        p["frames"] += e - s + 1
        p["det"] += int(ok[s:e + 1].sum())
        p["len"].append(e - s + 1)
        p["detfrac"].append(ok[s:e + 1].mean())
        if ok[s:e + 1].any():
            p["size"].append(float(np.nanmedian(size[s:e + 1])))
print(f"{'cls':4} {'segs':>5} {'frames':>7} {'det%':>6} {'len med':>7} {'p10':>4} {'p90':>4} {'segs<50%det':>11} {'size med':>8} {'p10':>5} {'p90':>5}")
for c in CLASSES:
    p = per[c]
    L = np.array(p["len"]); D = np.array(p["detfrac"]); Sz = np.array(p["size"])
    print(f"{c:4} {p['n']:5d} {p['frames']:7d} {100*p['det']/p['frames']:6.1f} {np.median(L):7.0f} {np.percentile(L,10):4.0f} {np.percentile(L,90):4.0f} {int((D<0.5).sum()):11d} {np.median(Sz):8.3f} {np.percentile(Sz,10):5.3f} {np.percentile(Sz,90):5.3f}")
