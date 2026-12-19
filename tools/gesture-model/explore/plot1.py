import sys, random
sys.path.insert(0, __import__("os").path.dirname(__import__("os").path.abspath(__file__)))
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from common import *

cls = sys.argv[1]
out = sys.argv[2]
seed = int(sys.argv[3]) if len(sys.argv) > 3 else 1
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
    lo, hi = max(0, s - 25), min(len(a) - 1, e + 25)
    w = a[lo:hi + 1]
    size = dist(w[:, 0], w[:, 9])
    S = np.nanmedian(size)
    t = np.arange(lo, hi + 1) - s
    ref = w[~np.isnan(w[:, 0, 0])][0] if (~np.isnan(w[:, 0, 0])).any() else w[0]
    # up is positive
    ax.plot(t, -(w[:, 5, 1] - ref[5, 1]) / S, label="knuckle y", color="C0")
    ax.plot(t, -(w[:, 8, 1] - ref[8, 1]) / S, label="tip y", color="C1")
    ax.plot(t, -(w[:, 0, 1] - ref[0, 1]) / S, label="wrist y", color="C2", lw=0.8)
    ax.plot(t, (w[:, 5, 0] - ref[5, 0]) / S, label="knuckle x", color="C0", ls=":")
    ax.plot(t, dist(w[:, 8], w[:, 5]) / S, label="|tip-knuckle|", color="C3")
    ax.plot(t, dist(w[:, 8], w[:, 4]) / S, label="|tip-thumb|", color="C4", lw=0.8)
    ax.plot(t, dist(w[:, 12], w[:, 9]) / S, label="|mid tip-mcp|", color="C5", lw=0.8)
    ax.axvspan(0, e - s, color="k", alpha=0.07)
    ax.set_title(f"{vid} {s}-{e} S={S:.2f}", fontsize=8)
    ax.grid(alpha=0.3)
axes.flat[0].legend(fontsize=7)
fig.suptitle(cls)
fig.tight_layout()
fig.savefig(out, dpi=70)
