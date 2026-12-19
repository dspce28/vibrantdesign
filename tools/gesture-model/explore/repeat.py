"""Repeated flicks: splice each test flick (stroke + return) several times back to back and see what fires.
python3 -I repeat.py <tag> [on] [plot]"""
import sys, pickle
sys.path.insert(0, __import__("os").path.join(__import__("os").path.dirname(__import__("os").path.abspath(__file__)), "..", "train"))
import numpy as np
import train
from feat import *
tag = sys.argv[1]; on = float(sys.argv[2]) if len(sys.argv) > 2 else 0.5
p = pickle.load(open(f"{train.OUT}/{tag}.pkl", "rb"))
A = train.ASPECT
K = 4

def stroke_window(v, s, e, up):
    lm, ok = v["lm"], v["ok"]
    P = np.stack([lm[:, :, 0] * A, lm[:, :, 1]], -1)
    size = np.maximum(np.linalg.norm(P[:, 0] - P[:, 9], axis=-1), 1.3 * np.linalg.norm(P[:, 5] - P[:, 17], axis=-1))
    y = P[:, 8, 1] / np.maximum(np.median(size[s:e + 1]), 1e-4)
    vy = np.zeros(len(y)); vy[1:] = (y[1:] - y[:-1]) * 30
    sign = -1 if up else 1
    sp = vy * sign
    if not ok[s:e + 1].all(): return None      # keep it clean: tracked the whole way
    pk = s + int(np.argmax(sp[s:e + 1]))
    if sp[pk] < 8: return None
    a = pk
    while a > s and sp[a] > 1.5: a -= 1
    y0 = y[a]; travel = abs(y[pk:min(e, pk + 6) + 1] - y0).max()
    b = pk + 3
    while b < e and abs(y[b] - y0) > 0.3 * travel: b += 1
    return a, min(b + 1, e), pk

def splice(v, a, b, k, gap=0):
    """the recording with frames a..b played k times in a row (hand kept continuous)"""
    lm = v["lm"]; ok = v["ok"]
    piece = lm[a:b + 1].copy()
    parts = [lm[:a]]
    kc = lambda f: f[[5, 9, 13, 17]].mean(0)
    cur = None
    for i in range(k):
        q = piece.copy()
        if cur is not None:
            q += (kc(cur) - kc(q[0]))[None, None, :]
            # ease the pose across the joint
            q[0] = (cur + q[0]) / 2
        parts.append(q); cur = q[-1]
        if gap and i < k - 1:
            parts.append(np.repeat(cur[None], gap, 0))
    rest = lm[b + 1:].copy()
    if len(rest): rest += (kc(cur) - kc(lm[b]))[None, None, :]
    parts.append(rest)
    L = np.concatenate(parts)
    n_mid = len(L) - a - len(rest)
    O = np.concatenate([ok[:a], np.ones(n_mid, bool), ok[b + 1:]])
    return {"lm": L, "ok": O}, a, a + n_mid

for gap in (0, 6, 12):
    tot = {"flick up": [0, 0, 0, 0], "flick down": [0, 0, 0, 0]}
    per = []
    hist = {"flick up": np.zeros(K + 3, int), "flick down": np.zeros(K + 3, int)}
    for v in train.test:
        for c, s, e in v["segments"]:
            g = "flick up" if c == 5 else "flick down" if c == 6 else None
            if not g: continue
            w = stroke_window(v, s, e, g == "flick up")
            if not w: continue
            a, b, pk = w
            per.append(b - a + 1 + gap)
            v2, m0, m1 = splice(v, a, b, K, gap)
            pr = train.predict(p, v2)
            ev = [(t, gg) for t, gg in train.decode(pr, on) if m0 - 2 <= t <= m1 + 12]
            same = sum(1 for t, gg in ev if gg == g)
            opp = sum(1 for t, gg in ev if gg in tot and gg != g)
            other = len(ev) - same - opp
            tot[g][0] += 1; tot[g][1] += same; tot[g][2] += opp; tot[g][3] += other
            hist[g][min(same, K + 2)] += 1
    print(f"pause between repeats {gap} frames; one cycle = median {np.median(per):.0f} frames ({np.median(per)/30:.2f} s)")
    for g, (n, same, opp, other) in tot.items():
        print(f"  {g}: {n} sequences of {K}: right-direction fires {same} ({same/(n*K):.2f} per flick), opposite {opp}, other gestures {other}; sequences by number of fires 0..{K+2}: {hist[g].tolist()}")
