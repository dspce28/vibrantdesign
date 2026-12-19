"""Load every video once: gap-filled landmarks, present mask, labels, split."""
import sys, json, os, pickle
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from feat import *

from paths import BIN, ML
os.makedirs(ML, exist_ok=True)
man = json.load(open(os.path.join(BIN, "manifest.json")))
vids = []
for v in man:
    raw = np.fromfile(os.path.join(BIN, v["video"] + ".f32"), dtype=np.float32).reshape(-1, 21, 3)
    lm, ok = fill_gaps(raw)
    lm = np.nan_to_num(lm[:, :, :2], nan=0.0).astype(np.float32)
    lab = np.zeros(len(lm), dtype=np.int8)
    w = np.ones(len(lm), dtype=np.float32)
    for c, s, e in v["segments"]:
        mc = MAP[c]
        lab[s:e + 1] = mc
        if mc:
            n = e - s + 1
            w[s:s + int(round(n * 0.3))] = 0.0   # too early to tell: do not train on the first part of a gesture
    subj = v["video"].split("_#")[0]
    vids.append({"video": v["video"], "split": v["split"], "subject": subj, "lm": lm, "ok": ok, "lab": lab, "w": w, "segments": v["segments"]})
pickle.dump(vids, open(os.path.join(ML, "vids.pkl"), "wb"))
subs = sorted(set(v["subject"] for v in vids if v["split"] == "train"))
print(len(vids), "videos;", len(subs), "train subjects;", sum(v["split"] == "test" for v in vids), "test videos")
tot = np.bincount(np.concatenate([v["lab"] for v in vids]), minlength=len(CLASSES))
print({CLASSES[i]: int(n) for i, n in enumerate(tot)})
print("filled frames:", sum(int(v["ok"].sum()) for v in vids), "of", sum(len(v["ok"]) for v in vids))
