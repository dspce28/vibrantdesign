"""Write the repeated-gesture test sequences for the browser-code harness: python3 -I make_series.py"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import train2 as T
from paths import SERIES as OUT
os.makedirs(OUT, exist_ok=True)
names = {5: "flick-up", 6: "flick-down", 12: "zoom-in", 13: "zoom-out"}
meta = []
r = np.random.default_rng(7)
n = 0
for v in T.test:
    for ev in v["clean"]:
        for pause in (0, 8):
            lm, ok, _, _, a, end, stamps = T.series(v, ev, 4, r, pause_max=pause)
            lo = max(0, a - 240); hi = min(len(ok), end + 90)
            arr = np.zeros((hi - lo, 21, 3), dtype=np.float32)
            arr[:, :, :2] = lm[lo:hi]
            arr[~ok[lo:hi]] = np.nan
            f = f"s{n:04d}.f32"; n += 1
            arr.tofile(f"{OUT}/{f}")
            meta.append({"file": f, "frames": int(hi - lo), "gesture": names[ev[0]], "pause": pause, "start": int(a - lo), "end": int(end - lo), "stamps": [int(s - lo) for s in stamps]})
json.dump(meta, open(f"{OUT}/meta.json", "w"))
print(len(meta), "sequences")
