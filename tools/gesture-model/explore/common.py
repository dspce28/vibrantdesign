import json, os
import numpy as np

BIN = os.path.join(os.environ.get("GESTURE_WORK") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "work"), "bin")
CLASSES = ["NOG", "P1F", "P2F", "C1F", "C2F", "TUP", "TDN", "TLT", "TRT", "OP2", "2C1", "2C2", "ZIN", "ZOT", "GRB"]
ASPECT = 640 / 480

def manifest():
    return json.load(open(os.path.join(BIN, "manifest.json")))

def load(vid):
    """(n,21,3) with x scaled so both axes are in image-height units; NaN where no hand."""
    a = np.fromfile(os.path.join(BIN, vid + ".f32"), dtype=np.float32).reshape(-1, 21, 3).copy()
    a[:, :, 0] *= ASPECT
    return a

def dist(a, b):
    return np.hypot(a[..., 0] - b[..., 0], a[..., 1] - b[..., 1])
