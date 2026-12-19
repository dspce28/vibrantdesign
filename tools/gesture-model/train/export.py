"""Pack trained models for the browser: python3 -I export.py <tag>[,<tag>...] <out.json>

With several tags the first is the main model and the others go into its "also" list;
the browser averages what they say (src/gesture/air/model.ts).
"""
import sys, os, json, base64
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from paths import ML


def pack(tag):
    m = json.load(open(os.path.join(ML, f"{tag}.json")))
    parts = [np.asarray(m["w_in"], dtype="<f4").ravel(), np.asarray(m["b_in"], dtype="<f4")]
    for b in m["blocks"]:
        parts += [np.asarray(b["w"], dtype="<f4").ravel(), np.asarray(b["b"], dtype="<f4")]
    parts += [np.asarray(m["w_out"], dtype="<f4").ravel(), np.asarray(m["b_out"], dtype="<f4")]
    w = np.concatenate(parts)
    print(tag, len(w), "weights")
    return {"H": m["H"], "DIL": m["DIL"], "F": m["F"], "C": m["C"], "classes": m["classes"], "weights": base64.b64encode(w.tobytes()).decode()}


tags, out = sys.argv[1].split(","), sys.argv[2]
models = [pack(t) for t in tags]
if len(models) > 1:
    models[0]["also"] = models[1:]
json.dump(models[0], open(out, "w"), separators=(",", ":"))
print("->", out)
