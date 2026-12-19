import sys
sys.path.insert(0, __import__("os").path.dirname(__import__("os").path.abspath(__file__)))
import numpy as np
from common import *
for line in open(sys.argv[1]):
    line = line.strip()
    if not line: continue
    vid, rng, cn = line.rsplit(":", 2)
    s, e = [int(x) for x in rng.split("-")]
    a = load(vid)
    lo, hi = max(0, s - 12), min(len(a), e + 16)
    S = np.nanmedian(np.maximum(dist(a[lo:hi, 0], a[lo:hi, 9]), 1.3 * dist(a[lo:hi, 5], a[lo:hi, 17])))
    y = -(a[lo:hi, 8, 1]) / S
    base = np.nanmedian(y[:12]) if (~np.isnan(y[:12])).any() else np.nanmedian(y)
    out = []
    for i, v in enumerate(y):
        mark = "|" if lo + i == s or lo + i == e + 1 else ""
        out.append(mark + ("  ." if np.isnan(v) else f"{v - base:+.1f}"))
    print(f"{vid} {s}-{e} S={S:.2f}\n   " + " ".join(out))
