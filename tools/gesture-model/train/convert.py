"""Convert IPN HandS MediaPipe-Hands JSON into compact float32 arrays + a manifest.
Usage: python3 -I convert.py <landmarks_dir> <annotations_dir> <out_dir>
One hand per frame is kept (the one that continues the previous frame's hand), like numHands=1 in the browser.
"""
import json, os, sys
import numpy as np

lm_dir, ann_dir, out_dir = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(out_dir, exist_ok=True)
split = {}
for name, tag in (("train_list.txt", "train"), ("test_list.txt", "test")):
    for line in open(os.path.join(ann_dir, "splits", name)):
        v = line.strip()
        if v:
            split[v] = tag

manifest = []
files = sorted(f for f in os.listdir(lm_dir) if f.endswith(".json"))
for fi, f in enumerate(files):
    vid = f[:-5]
    d = json.load(open(os.path.join(lm_dir, f)))
    keys = sorted(d.keys())
    n = len(keys)
    arr = np.full((n, 21, 3), np.nan, dtype=np.float32)
    hand = np.zeros(n, dtype=np.int8)  # 0 none, 1 Right, 2 Left
    two = 0
    prev = None
    for i, k in enumerate(keys):
        assert int(k[-10:-4]) == i + 1, (k, i)
        hands = d[k]["hand_landmarks"]
        if not hands:
            continue
        pts = [np.array([h["landmarks"][str(j)] for j in range(21)], dtype=np.float32) for h in hands]
        if len(pts) > 1:
            two += 1
            if prev is not None:
                c = [float(np.abs(p[[0, 5, 9, 13, 17], :2] - prev[[0, 5, 9, 13, 17], :2]).mean()) for p in pts]
                pick = int(np.argmin(c))
            else:
                pick = 0
        else:
            pick = 0
        arr[i] = pts[pick]
        hand[i] = 1 if hands[pick]["handedness"] == "Right" else 2
        prev = pts[pick]
    segs = []
    for line in open(os.path.join(ann_dir, "temporal_annotations", vid + ".txt")):
        line = line.strip()
        if not line:
            continue
        c, a, b = [int(x) for x in line.split(",")]
        segs.append([c, a - 1, b - 1])  # 0-based inclusive
    arr.tofile(os.path.join(out_dir, vid + ".f32"))
    hand.tofile(os.path.join(out_dir, vid + ".hand"))
    manifest.append({"video": vid, "split": split.get(vid, "?"), "frames": n, "twoHandFrames": two,
                     "detected": int((hand > 0).sum()), "segments": segs})
    if fi % 25 == 0:
        print(fi, vid, n, int((hand > 0).sum()), two, flush=True)
json.dump(manifest, open(os.path.join(out_dir, "manifest.json"), "w"))
print("done", len(manifest))
