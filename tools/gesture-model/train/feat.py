"""Shared feature definition for the gesture model (must match src/gesture/air/features.ts).

A frame is 21 landmarks in raw normalised camera coordinates. Features (46 per frame):
  42  pose: each landmark relative to the middle of the four knuckles, in palm sizes (x scaled by aspect)
   2  how far the knuckle middle moved since the previous frame, in palm sizes, times 3
   1  log(raw palm size / smoothed palm size) times 4
   1  hand present
Frames are on a fixed 30 Hz grid. Holes of up to 3 frames are filled by interpolation; longer holes are "no hand" (all zeros).
"""
import numpy as np

F = 46
FPS = 30.0
MAX_FILL = 3
EMA_K = 1 - np.exp(-(1000 / FPS) / 450.0)
CLASSES = ["none", "C1F", "C2F", "TUP", "TDN", "TLT", "TRT", "OP2", "2C1", "2C2", "ZIN", "ZOT", "GRB"]
# dataset class ids (NOG P1F P2F C1F C2F TUP TDN TLT TRT OP2 2C1 2C2 ZIN ZOT GRB) -> model class
MAP = np.array([0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])


def fill_gaps(lm):
    """lm: (T,21,3) raw with NaN for missing. Returns filled copy and present mask (T,)."""
    lm = lm.copy()
    ok = ~np.isnan(lm[:, 0, 0])
    T = len(lm)
    idx = np.flatnonzero(ok)
    for a, b in zip(idx[:-1], idx[1:]):
        gap = b - a - 1
        if 0 < gap <= MAX_FILL:
            w = (np.arange(1, gap + 1) / (gap + 1))[:, None, None]
            lm[a + 1:b] = lm[a] * (1 - w) + lm[b] * w
            ok[a + 1:b] = True
    return lm, ok


def features(lm, ok, aspect):
    """lm: (T,21,>=2) filled raw landmarks, ok: (T,) present. Returns (T,46) float32."""
    T = len(lm)
    out = np.zeros((T, F), dtype=np.float32)
    P = np.stack([lm[:, :, 0] * aspect, lm[:, :, 1]], axis=-1)  # (T,21,2)
    K = P[:, [5, 9, 13, 17]].mean(1)
    long = np.hypot(*(P[:, 0] - P[:, 9]).T)
    wide = np.hypot(*(P[:, 5] - P[:, 17]).T)
    raw = np.maximum(np.maximum(long, 1.3 * wide), 1e-4)
    S = 0.0
    prevK = None
    for t in range(T):
        if not ok[t]:
            S = 0.0
            prevK = None
            continue
        S = raw[t] if S == 0.0 else S + (raw[t] - S) * EMA_K
        out[t, :42] = ((P[t] - K[t]) / S).reshape(-1)
        if prevK is not None:
            out[t, 42:44] = (K[t] - prevK) / S * 3.0
        out[t, 44] = np.log(raw[t] / S) * 4.0
        out[t, 45] = 1.0
        prevK = K[t]
    return out
