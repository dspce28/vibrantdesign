"""When does the model fire relative to the actual stroke? python3 -I timing.py <tag> [on]"""
import sys, pickle
sys.path.insert(0, __import__("os").path.join(__import__("os").path.dirname(__import__("os").path.abspath(__file__)), "..", "train"))
import numpy as np
import train
from feat import *
tag = sys.argv[1]; on = float(sys.argv[2]) if len(sys.argv) > 2 else 0.5
p = pickle.load(open(f"{train.OUT}/{tag}.pkl", "rb"))
A = train.ASPECT
rows = {"flick up": [], "flick down": []}
hold = {"flick up": [], "flick down": [], "click": []}
tail = {"flick up": [], "flick down": [], "click": []}
for v in train.test:
    pr = train.predict(p, v)
    lm, ok = v["lm"], v["ok"]
    P = np.stack([lm[:, :, 0] * A, lm[:, :, 1]], -1)
    size = np.maximum(np.linalg.norm(P[:, 0] - P[:, 9], axis=-1), 1.3 * np.linalg.norm(P[:, 5] - P[:, 17], axis=-1))
    vy = np.zeros(len(P)); vy[1:] = (P[1:, 8, 1] - P[:-1, 8, 1]) / np.maximum(size[1:], 1e-4) * 30
    vy[~ok] = 0; vy[1:][~ok[:-1]] = 0
    for c, s, e in v["segments"]:
        for g in ("flick up", "flick down", "click"):
            if c not in train.GT[g]: continue
            q = pr[:, train.GROUPS[g]].sum(1)
            fire = None
            for t in range(max(1, s - 3), min(len(q), e + 11)):
                if q[t] >= on and q[t - 1] >= on:
                    fire = t; break
            if fire is None: continue
            # how long it stays switched on, and how long after the annotated end
            t = fire
            while t < len(q) and q[t] >= 0.3: t += 1
            hold[g].append(t - fire); tail[g].append(t - e)
            if g != "click":
                seg = vy[s:e + 1]
                pk = s + (np.argmin(seg) if g == "flick up" else np.argmax(seg))
                rows[g].append((fire - pk, fire - s, (e - s + 1), abs(vy[pk])))
pc = lambda a, q: np.percentile(a, q)
for g, r in rows.items():
    r = np.array(r)
    print(f"{g}: n={len(r)}  fires after fastest frame: median {np.median(r[:,0]):.0f} f, 10-90% {pc(r[:,0],10):.0f}..{pc(r[:,0],90):.0f} | after segment start: median {np.median(r[:,1]):.0f} | segment length median {np.median(r[:,2]):.0f} | peak speed median {np.median(r[:,3]):.1f} S/s")
    print("   histogram of (fire - peak) frames:", np.histogram(r[:, 0], bins=[-30, -10, -5, -2, 0, 2, 4, 6, 8, 10, 15, 20, 30, 60])[0].tolist())
for g in hold:
    print(f"{g}: stays on for median {np.median(hold[g]):.0f} f (10-90% {pc(hold[g],10):.0f}..{pc(hold[g],90):.0f}); switches off {np.median(tail[g]):.0f} f after the annotated end (10-90% {pc(tail[g],10):.0f}..{pc(tail[g],90):.0f})")
