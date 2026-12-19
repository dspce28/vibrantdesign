"""Reference probabilities from the training code, averaged over models: python3 -I dump_probs2.py <tag,tag> <video> <out.f32>"""
import sys, os, pickle
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import train2 as T
tags, vid, out = sys.argv[1].split(","), sys.argv[2], sys.argv[3]
v = next(x for x in T.vids if x["video"] == vid)
pr = np.mean([T.predict(pickle.load(open(f"{T.OUT}/{t}.pkl", "rb")), v) for t in tags], axis=0)
pr.astype("<f4").tofile(out)
print(pr.shape, "tracked %.0f%%" % (100 * v["ok"].mean()))
