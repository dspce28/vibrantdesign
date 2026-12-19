"""Second pass over the videos: find the moment each flick / zoom actually happens, and label just that moment.

A flick up is annotated as one stretch of about a second: get ready, flick, come back. Labelling the whole
stretch teaches a model that "a series of flicks" is one gesture. Here the stroke itself gets the label
(a short pulse right after its fastest frame); the getting ready and the coming back are "nothing".
"""
import sys, json, os, pickle
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from feat import *

from paths import ML as OUT
A = 640 / 480
PULSE = 7
vids = pickle.load(open(f"{OUT}/vids.pkl", "rb"))
stats = {}
for v in vids:
    lm, ok = v["lm"], v["ok"]
    T = len(ok)
    P = np.stack([lm[:, :, 0] * A, lm[:, :, 1]], -1)
    size = np.maximum(np.linalg.norm(P[:, 0] - P[:, 9], axis=-1), 1.3 * np.linalg.norm(P[:, 5] - P[:, 17], axis=-1))
    lab = v["lab"].copy(); w = v["w"].copy()
    events = []
    for c, s, e in v["segments"]:
        if c not in (5, 6, 12, 13): continue
        name = ["TUP", "TDN", None, None, None, None, None, "ZIN", "ZOT"][c - 5]
        st = stats.setdefault(name, {"n": 0, "found": 0, "clean": 0, "pos": [], "speed": [], "len": []})
        st["n"] += 1
        lo, hi = max(1, s - 4), min(T - 1, e + 4)
        idx = [t for t in range(lo, hi + 1) if ok[t]]
        if len(idx) < 4:
            w[s:e + 1] = 0; continue
        S = float(np.median(size[idx]))
        if c in (5, 6):
            sig = P[:, 8, 1] / S * (-1 if c == 5 else 1)      # fingertip height, positive = the way the flick goes
            back = 1
        else:
            sig = np.linalg.norm(P[:, 4] - P[:, 8], axis=-1) / S * (1 if c == 12 else -1)   # thumb-index gap
            back = 2
        sp = np.full(T, -1e9)
        for t in idx:
            tp = t - back
            while tp >= max(0, t - 13) and not ok[tp]: tp -= 1
            if tp < max(0, t - 13) or not ok[tp]: continue
            sp[t] = (sig[t] - sig[tp]) * 30 / (t - tp)
        pk = int(np.argmax(sp[lo:hi + 1])) + lo
        need = 5.0 if c in (5, 6) else 2.5
        if sp[pk] < need:
            w[s:e + 1] = 0; continue                              # cannot tell where it happens: leave it out
        st["found"] += 1; st["pos"].append(pk - s); st["speed"].append(sp[pk])
        # the stretch to copy when making a series: from where the stroke starts to where the hand is back
        a = pk
        while a > lo and ok[a - 1] and sp[a] > 1.0: a -= 1
        base = sig[a]
        top = max(sig[t] for t in range(pk, min(hi, pk + 6) + 1) if ok[t])
        b = min(hi, pk + 3)
        while b < hi and ok[b] and (sig[b] - base) > 0.3 * (top - base): b += 1
        clean = bool(ok[a:b + 1].all()) and (top - base) > 0.5
        if clean: st["clean"] += 1; st["len"].append(b - a + 1)
        # labels: nothing while getting ready, the gesture for a short while from the fastest frame on, nothing again
        cls = MAP[c]
        s0, e0 = min(s, a), max(e, b)
        lab[s0:e0 + 1] = 0; w[s0:e0 + 1] = 1.0
        lab[pk:pk + PULSE] = cls; w[pk:pk + PULSE] = 1.5
        w[max(s0, pk - 2):pk] = 0.0
        w[pk + PULSE:pk + PULSE + 3] = 0.0
        events.append((int(c), int(a), int(pk), int(b), clean))
    v["lab2"] = lab; v["w2"] = w; v["events"] = events
pickle.dump(vids, open(f"{OUT}/vids2.pkl", "wb"))
for k, st in stats.items():
    print(f"{k}: {st['n']} annotated, stroke found in {st['found']}, clean copyable {st['clean']}; fastest frame is median {np.median(st['pos']):.0f} f after the annotated start (10-90% {np.percentile(st['pos'],10):.0f}..{np.percentile(st['pos'],90):.0f}); speed median {np.median(st['speed']):.1f} (10% {np.percentile(st['speed'],10):.1f}); stroke+return median {np.median(st['len']):.0f} f")
