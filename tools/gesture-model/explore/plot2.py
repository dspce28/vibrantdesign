import sys, random
sys.path.insert(0, __import__("os").path.dirname(__import__("os").path.abspath(__file__)))
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from common import *

def ang(u, v):
    c = (u * v).sum(-1) / (np.linalg.norm(u, axis=-1) * np.linalg.norm(v, axis=-1) + 1e-9)
    return np.degrees(np.arccos(np.clip(c, -1, 1)))

cls = sys.argv[1]; out = sys.argv[2]; seed = int(sys.argv[3]) if len(sys.argv) > 3 else 1
ci = CLASSES.index(cls)
m = manifest()
random.seed(seed)
segs = [(v["video"], s, e) for v in m for c, s, e in v["segments"] if c == ci]
random.shuffle(segs)
segs = segs[:20]
fig, axes = plt.subplots(4, 5, figsize=(22, 13))
cache = {}
for ax, (vid, s, e) in zip(axes.flat, segs):
    a = cache.get(vid)
    if a is None:
        a = cache[vid] = load(vid)
    lo, hi = max(0, s - 20), min(len(a) - 1, e + 20)
    w = a[lo:hi + 1].copy()
    w[:, :, 2] *= ASPECT
    S = np.nanmedian(dist(w[:, 0], w[:, 9]))
    t = np.arange(lo, hi + 1) - s
    kc = w[:, [5, 9, 13, 17], :2].mean(1)
    ref = kc[~np.isnan(kc[:, 0])][0] if (~np.isnan(kc[:, 0])).any() else kc[0]
    for dim, name, col in ((3, "3d", "C3"), (2, "2d", "C1")):
        p = w[:, :, :dim]
        curl = ang(p[:, 5] - p[:, 0], p[:, 6] - p[:, 5]) + ang(p[:, 6] - p[:, 5], p[:, 7] - p[:, 6]) + ang(p[:, 7] - p[:, 6], p[:, 8] - p[:, 7])
        ax.plot(t, curl / 100, color=col, label=f"index curl {name} /100deg")
        mc = ang(p[:, 9] - p[:, 0], p[:, 10] - p[:, 9]) + ang(p[:, 10] - p[:, 9], p[:, 11] - p[:, 10]) + ang(p[:, 11] - p[:, 10], p[:, 12] - p[:, 11])
        ax.plot(t, mc / 100, color=col, lw=0.7, ls="--", label=f"middle curl {name}")
    ax.plot(t, dist(w[:, 8], w[:, 5]) / S, color="C2", label="|tip-knuckle|/S")
    ax.plot(t, -(kc[:, 1] - ref[1]) / S, color="C0", label="knuckle-centre y (up+)")
    ax.plot(t, (kc[:, 0] - ref[0]) / S, color="C0", ls=":", label="knuckle-centre x")
    ax.plot(t, dist(w[:, 8], w[:, 4]) / S, color="C4", lw=0.8, label="|tip-thumb|/S")
    ax.axvspan(0, e - s, color="k", alpha=0.07)
    ax.set_title(f"{vid} {s}-{e} S={S:.2f}", fontsize=8)
    ax.grid(alpha=0.3)
axes.flat[0].legend(fontsize=7)
fig.suptitle(cls)
fig.tight_layout()
fig.savefig(out, dpi=70)
