"""Feature definition for the gesture model, second version (must match src/gesture/air/features.ts).

A frame is 21 landmarks in raw normalised camera coordinates. Features (46 per frame):
  42  pose: each landmark relative to the middle of the four knuckles, in palm sizes (x scaled by aspect), clipped to +-8
   2  how far the knuckle middle moved since it was last seen (up to 12 frames ago), in palm sizes, times 3, clipped to +-12
   1  log(raw palm size / smoothed palm size) times 4, clipped to +-8
   1  hand present
Frames are on a fixed 30 Hz grid. Holes of up to 3 frames are filled by interpolation; longer holes are "no hand" (all zeros).
"""
import numpy as np

F = 46
FPS = 30.0
MAX_FILL = 3
MAX_JUMP = 12
EMA_K = 1 - np.exp(-(1000 / FPS) / 450.0)
CLASSES = ["none", "C1F", "C2F", "TUP", "TDN", "TLT", "TRT", "OP2", "2C1", "2C2", "ZIN", "ZOT", "GRB"]
# dataset class ids (NOG P1F P2F C1F C2F TUP TDN TLT TRT OP2 2C1 2C2 ZIN ZOT GRB) -> model class
MAP = np.array([0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])


def features(lm, ok, aspect):
    """lm: (T,21,>=2) filled raw landmarks, ok: (T,) present. Returns (T,46) float32."""
    T = len(lm)
    out = np.zeros((T, F), dtype=np.float32)
    P = np.stack([lm[:, :, 0] * aspect, lm[:, :, 1]], axis=-1).astype(np.float64)
    K = P[:, [5, 9, 13, 17]].mean(1)
    long = np.hypot(*(P[:, 0] - P[:, 9]).T)
    wide = np.hypot(*(P[:, 5] - P[:, 17]).T)
    raw = np.maximum(np.maximum(long, 1.3 * wide), 1e-4)
    S = 0.0
    lastK = None
    miss = 0
    for t in range(T):
        if not ok[t]:
            S = 0.0
            miss += 1
            continue
        S = raw[t] if S == 0.0 else S + (raw[t] - S) * EMA_K
        out[t, :42] = np.clip((P[t] - K[t]) / S, -8, 8).reshape(-1)
        if lastK is not None and miss <= MAX_JUMP:
            out[t, 42:44] = np.clip((K[t] - lastK) / S * 3.0, -12, 12)
        out[t, 44] = np.clip(np.log(raw[t] / S) * 4.0, -8, 8)
        out[t, 45] = 1.0
        lastK = K[t]
        miss = 0
    return out


def batch_features(lm, ok, aspect):
    """lm (B,T,21,2) raw normalised, ok (B,T) -> (B,T,46). Same numbers as features(), a batch at a time."""
    Bn, T = ok.shape
    P = np.stack([lm[..., 0] * aspect, lm[..., 1]], axis=-1).astype(np.float64)
    K = P[:, :, [5, 9, 13, 17]].mean(2)
    long = np.linalg.norm(P[:, :, 0] - P[:, :, 9], axis=-1)
    wide = np.linalg.norm(P[:, :, 5] - P[:, :, 17], axis=-1)
    raw = np.maximum(np.maximum(long, 1.3 * wide), 1e-4)
    out = np.zeros((Bn, T, F), dtype=np.float32)
    S = np.zeros(Bn)
    lastK = np.zeros((Bn, 2)); seen = np.zeros(Bn, dtype=bool); miss = np.zeros(Bn, dtype=int)
    for t in range(T):
        o = ok[:, t]
        S = np.where(o, np.where(S == 0, raw[:, t], S + (raw[:, t] - S) * EMA_K), 0.0)
        Ss = np.where(o, S, 1.0)
        out[:, t, :42] = np.where(o[:, None], np.clip((P[:, t] - K[:, t, None]) / Ss[:, None, None], -8, 8).reshape(Bn, 42), 0)
        mv = o & seen & (miss <= MAX_JUMP)
        out[:, t, 42:44] = np.where(mv[:, None], np.clip((K[:, t] - lastK) / Ss[:, None] * 3.0, -12, 12), 0)
        out[:, t, 44] = np.where(o, np.clip(np.log(raw[:, t] / Ss) * 4.0, -8, 8), 0)
        out[:, t, 45] = o
        lastK = np.where(o[:, None], K[:, t], lastK); seen = seen | o
        miss = np.where(o, 0, miss + 1)
    return out
