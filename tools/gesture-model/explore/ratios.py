import sys
sys.path.insert(0, __import__("os").path.dirname(__import__("os").path.abspath(__file__)))
import numpy as np
from common import *
m = manifest()
R = {k: {c: [] for c in ("OP2", "P1F", "TUP")} for k in ("0-5", "0-17", "5-17", "0-13", "5-9", "1-17x")}
for v in m[::4]:
    a = load(v["video"])
    ref = dist(a[:, 0], a[:, 9])
    for c, s, e in v["segments"]:
        cn = CLASSES[c]
        if cn in R["0-5"]:
            sl = slice(s, e + 1)
            R["0-5"][cn].append((dist(a[sl, 0], a[sl, 5]) / ref[sl]))
            R["0-17"][cn].append((dist(a[sl, 0], a[sl, 17]) / ref[sl]))
            R["5-17"][cn].append((dist(a[sl, 5], a[sl, 17]) / ref[sl]))
            R["0-13"][cn].append((dist(a[sl, 0], a[sl, 13]) / ref[sl]))
            R["5-9"][cn].append((dist(a[sl, 5], a[sl, 9]) / ref[sl]))
for k in R:
    for c in R[k]:
        if R[k][c]:
            x = np.concatenate(R[k][c]); x = x[~np.isnan(x)]
            print(k, c, "pcts 5/25/50/75/95:", " ".join(f"{np.percentile(x, q):.2f}" for q in (5, 25, 50, 75, 95)))
