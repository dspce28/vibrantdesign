import sys, pickle, time, json, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import jax, jax.numpy as jnp, optax
from feat2 import *

from paths import ML as OUT
ASPECT = 640 / 480
H = int(os.environ.get("H", 64))
DIL = [1, 2, 4, 8, 16]
L = 320
B = 48
EPOCHS = int(os.environ.get("EPOCHS", 60))
STEPS = 60
SEED = int(os.environ.get("SEED", 0))
TAG = os.environ.get("TAG", "n0")
P_SERIES = float(os.environ.get("P_SERIES", 0.3))
C = len(CLASSES)
rng = np.random.default_rng(SEED)

vids = pickle.load(open(f"{OUT}/vids2.pkl", "rb"))
for v in vids:
    v["clean"] = [e for e in v["events"] if e[4]]
subs = sorted(set(v["subject"] for v in vids if v["split"] == "train"))
val_subs = set(subs[::7])
train = [v for v in vids if v["split"] == "train" and v["subject"] not in val_subs]
val = [v for v in vids if v["split"] == "train" and v["subject"] in val_subs]
test = [v for v in vids if v["split"] == "test"]
if os.environ.get("FULL"):  # final model: train on everything but test
    train = train + val
if __name__ == "__main__":
    print(f"train {len(train)} val {len(val)} test {len(test)} videos", flush=True)

PULSE = 7
kc = lambda f: f[[5, 9, 13, 17]].mean(0)

def series(v, ev, k, rng, pause_max=8):
    """The recording with one flick / zoom played k times in a row, as someone scrolling on and on would do.
    Returns landmarks, present, labels, weights and where the series starts and ends."""
    c, a, pk, b, _ = ev
    lm, ok, lab, w = v["lm"], v["ok"], v["lab2"], v["w2"]
    piece = lm[a:b + 1]
    size = max(np.linalg.norm((piece[0, 0] - piece[0, 9]) * [ASPECT, 1]), 1e-3)
    P = [lm[:a]]; O = [ok[:a]]; Y = [lab[:a]]; W = [w[:a]]
    n = a
    stamps = []
    cur = None
    for i in range(k):
        q = piece.copy()
        if cur is not None:
            q += (kc(cur) - kc(q[0]))[None, None, :]
            pause = int(rng.integers(0, pause_max + 1)) if pause_max and rng.random() < 0.6 else 0
            pause = max(pause, 12 - len(piece))
            if pause > 0:
                P.append(np.repeat(cur[None], pause, 0)); O.append(np.ones(pause, bool)); Y.append(np.zeros(pause, lab.dtype)); W.append(np.ones(pause, w.dtype)); n += pause
            # ease from the pose one copy ends in to the pose the next starts in, no faster than a hand would
            far = np.abs((cur - q[0]) * [ASPECT, 1]).max() / size
            nb = int(np.clip(round(far / 0.25), 1, 10))
            fr = (np.arange(1, nb + 1) / (nb + 1))[:, None, None]
            P.append(cur[None] * (1 - fr) + q[0][None] * fr); O.append(np.ones(nb, bool)); Y.append(np.zeros(nb, lab.dtype)); W.append(np.zeros(nb, w.dtype)); n += nb
        P.append(q); O.append(np.ones(len(q), bool)); Y.append(np.zeros(len(q), lab.dtype)); W.append(np.ones(len(q), w.dtype))
        stamps.append(n + pk - a)
        n += len(q); cur = q[-1]
    end = n
    rest = lm[b + 1:] + (kc(cur) - kc(lm[b]))[None, None, :]
    P.append(rest); O.append(ok[b + 1:]); Y.append(lab[b + 1:]); W.append(w[b + 1:])
    P = np.concatenate(P); O = np.concatenate(O); Y = np.concatenate(Y); W = np.concatenate(W)
    cls = MAP[c]
    for s in stamps:
        W[max(a, s - 2):s] = 0.0
        W[s + PULSE:s + PULSE + 3] = np.where(Y[s + PULSE:s + PULSE + 3] == 0, 0.0, W[s + PULSE:s + PULSE + 3])
    for s in stamps:
        Y[s:s + PULSE] = cls; W[s:s + PULSE] = 1.5
    return P, O, Y, W, a, end, stamps

def tracker_rate(lm, ok, f, rng):
    """What the browser's resampler makes of a tracker that runs at f frames a second with an uneven beat."""
    n = len(ok)
    step = 30.0 / f
    u = np.cumsum(step * rng.uniform(0.8, 1.2, int(n / step) + 4)) - step * rng.uniform(0, 1)
    u = u[(u >= 0) & (u <= n - 1)]
    i0 = np.floor(u).astype(int); fr = (u - i0); i1 = np.minimum(i0 + 1, n - 1)
    good = ok[i0] & ok[i1]
    u = u[good]; i0 = i0[good]; i1 = i1[good]; fr = fr[good][:, None, None]
    if len(u) < 2:
        return lm, np.zeros(n, bool)
    sv = lm[i0] * (1 - fr) + lm[i1] * fr
    t = np.arange(n)
    j = np.clip(np.searchsorted(u, t, side="right") - 1, 0, len(u) - 2)
    span = u[j + 1] - u[j]
    wgt = (t - u[j]) / span
    okk = (wgt >= 0) & (wgt <= 1) & (span <= MAX_FILL + 1 + 1e-6)
    wg = np.clip(wgt, 0, 1)[:, None, None]
    return (sv[j] * (1 - wg) + sv[j + 1] * wg).astype(np.float32), okk

def sample_batch():
    X = np.zeros((B, L, 21, 2), dtype=np.float32); OK = np.zeros((B, L), dtype=bool)
    Y = np.zeros((B, L), dtype=np.int32); W = np.zeros((B, L), dtype=np.float32)
    for b in range(B):
        v = train[rng.integers(len(train))]
        r = rng.uniform(0.8, 1.25)                      # play faster or slower
        need = int(np.ceil(L * r)) + 2
        if v["clean"] and rng.random() < P_SERIES:       # someone flicking again and again
            ev = v["clean"][rng.integers(len(v["clean"]))]
            vl, vo, vy, vw, a, end, _ = series(v, ev, int(rng.integers(2, 5)), rng)
            T = len(vo)
            s = int(np.clip(a - rng.integers(20, 200), 0, max(0, T - need)))
        else:
            vl, vo, vy, vw = v["lm"], v["ok"], v["lab2"], v["w2"]
            T = len(vo)
            s = rng.integers(0, max(1, T - need))
        src = np.clip(s + np.arange(L) * r, 0, T - 1.001)
        i0 = np.floor(src).astype(int); fr = (src - i0)[:, None, None]
        lm = vl[i0] * (1 - fr) + vl[i0 + 1] * fr
        ok = vo[i0] & vo[i0 + 1]
        near = np.round(src).astype(int)
        y = vy[near].astype(np.int32); w = vw[near].copy()
        if rng.random() < 0.5:                           # the other hand
            lm[..., 0] = 1 - lm[..., 0]
            y = np.where(y == 5, 6, np.where(y == 6, 5, y))
        a_ = np.deg2rad(rng.uniform(-15, 15))            # a tilted camera or wrist
        cx, cy = 0.5 * ASPECT, 0.5
        x = lm[..., 0] * ASPECT - cx; yy = lm[..., 1] - cy
        lm = np.stack([(x * np.cos(a_) - yy * np.sin(a_) + cx) / ASPECT, x * np.sin(a_) + yy * np.cos(a_) + cy], axis=-1)
        size = np.linalg.norm((lm[:, 0] - lm[:, 9]) * [ASPECT, 1], axis=-1)[:, None, None]
        lm = lm + rng.normal(0, rng.uniform(0, 0.012), lm.shape) * size / np.array([ASPECT, 1.0])   # shakier tracking
        if rng.random() < 0.6:                           # a slower, uneven tracker
            lm, ok = tracker_rate(lm, ok, rng.uniform(11, 30), rng)
        if rng.random() < 0.3:                           # the tracker loses the hand for a moment
            for _ in range(rng.integers(1, 3)):
                t0 = rng.integers(0, L - 12); ok[t0:t0 + rng.integers(4, 11)] = False
        X[b] = lm; OK[b] = ok; Y[b] = y; W[b] = w
    return batch_features(X, OK, ASPECT), Y, W

# ── model: a small causal convolution stack ──────────────────────────────────
def init(key):
    ks = jax.random.split(key, len(DIL) + 2)
    he = lambda k, shape, fan: jax.random.normal(k, shape) * np.sqrt(2.0 / fan)
    return {
        "w_in": he(ks[0], (F, H), F), "b_in": jnp.zeros(H),
        "blocks": [{"w": he(ks[i + 1], (3, H, H), 3 * H) * 0.7, "b": jnp.zeros(H)} for i in range(len(DIL))],
        "w_out": he(ks[-1], (H, C), H) * 0.5, "b_out": jnp.zeros(C),
    }

def forward(p, x, key=None, drop=0.0):
    """x (B,T,F) -> logits (B,T,C). Causal: output t sees inputs <= t."""
    h = jax.nn.relu(x @ p["w_in"] + p["b_in"])
    for blk, d in zip(p["blocks"], DIL):
        pad = jnp.pad(h, ((0, 0), (2 * d, 0), (0, 0)))
        T = h.shape[1]
        y = pad[:, 0:T] @ blk["w"][0] + pad[:, d:d + T] @ blk["w"][1] + pad[:, 2 * d:2 * d + T] @ blk["w"][2] + blk["b"]
        y = jax.nn.relu(y)
        if key is not None and drop > 0:
            key, k2 = jax.random.split(key)
            y = y * jax.random.bernoulli(k2, 1 - drop, y.shape) / (1 - drop)
        h = h + y
    return h @ p["w_out"] + p["b_out"]

CW = jnp.array([0.35] + [1.0] * (C - 1))
def loss_fn(p, x, y, w, key):
    lg = forward(p, x, key, 0.15)
    ce = optax.softmax_cross_entropy_with_integer_labels(lg, y)
    ww = w * CW[y]
    return (ce * ww).sum() / ww.sum()

sched = optax.warmup_cosine_decay_schedule(0.0, 3e-3, 100, EPOCHS * STEPS, 3e-5)
opt = optax.chain(optax.clip_by_global_norm(1.0), optax.adamw(sched, weight_decay=2e-4))

@jax.jit
def step(p, st, x, y, w, key):
    l, g = jax.value_and_grad(loss_fn)(p, x, y, w, key)
    up, st = opt.update(g, st, p)
    return optax.apply_updates(p, up), st, l

fwd = jax.jit(lambda p, x: jax.nn.softmax(forward(p, x), -1))

def predict_lm(p, lm, ok):
    f = features(lm, ok, ASPECT)
    T = len(f); n = int(np.ceil(T / 1024) * 1024)
    x = np.zeros((1, n, F), dtype=np.float32); x[0, :T] = f
    return np.asarray(fwd(p, jnp.asarray(x)))[0, :T]

def predict(p, v):
    return predict_lm(p, v["lm"], v["ok"])

# ── events from frame probabilities ──────────────────────────────────────────
GROUPS = {"flick up": [3], "flick down": [4], "click": [1, 2, 8, 9], "zoom in": [10], "zoom out": [11]}
DS = ["NOG", "P1F", "P2F", "C1F", "C2F", "TUP", "TDN", "TLT", "TRT", "OP2", "2C1", "2C2", "ZIN", "ZOT", "GRB"]
GT = {"flick up": [5], "flick down": [6], "click": [3, 4, 10, 11], "zoom in": [12], "zoom out": [13]}

def decode(pr, on=0.5, off=0.3, hold=2):
    ev = []
    for g, cls in GROUPS.items():
        q = pr[:, cls].sum(1)
        armed = True; run = 0
        for t in range(len(q)):
            if armed:
                run = run + 1 if q[t] >= on else 0
                if run >= hold:
                    ev.append((t, g)); armed = False; run = 0
            elif q[t] < off:
                armed = True
    return sorted(ev)

def score(p, data, on=0.5, verbose=True, probs=None):
    res = {g: {"n": 0, "hit": 0, "extra": 0, "fp": 0, "lat": []} for g in GROUPS}
    fpby = {}
    mins = 0.0; facc = [0, 0]
    for vi, v in enumerate(data):
        pr = probs[vi] if probs is not None else predict(p, v)
        mins += len(pr) / FPS / 60
        m = v["w2"] > 0
        facc[0] += int((pr.argmax(1)[m] == v["lab2"][m]).sum()); facc[1] += int(m.sum())
        ev = decode(pr, on)
        used = [False] * len(ev)
        lab15 = np.zeros(len(pr), dtype=int)
        for c, s, e in v["segments"]:
            lab15[s:e + 1] = c
        for c, s, e in v["segments"]:
            for g in GROUPS:
                if c in GT[g]:
                    res[g]["n"] += 1
                    inside = [i for i, (t, gg) in enumerate(ev) if gg == g and s - 4 <= t <= e + 10 and not used[i]]
                    if inside:
                        res[g]["hit"] += 1; res[g]["extra"] += len(inside) - 1
                        res[g]["lat"].append(ev[inside[0]][0] - s)
                        for i in inside: used[i] = True
        for i, (t, g) in enumerate(ev):
            if not used[i]:
                res[g]["fp"] += 1
                k = (g, DS[lab15[t]]); fpby[k] = fpby.get(k, 0) + 1
    out = {}
    for g, r in res.items():
        out[g] = (r["hit"] / max(1, r["n"]), r["fp"] / mins)
        if verbose:
            top = sorted(((n, k[1]) for k, n in fpby.items() if k[0] == g), reverse=True)[:6]
            print(f"  {g:10s} recall {100*r['hit']/max(1,r['n']):5.1f}% ({r['hit']}/{r['n']})  false {r['fp']:4d} = {r['fp']/mins:5.2f}/min  extra {r['extra']:3d}  median delay {np.median(r['lat']) if r['lat'] else 0:4.0f} f | false by class: " + " ".join(f"{k}:{n}" for n, k in top), flush=True)
    return out, facc[0] / max(1, facc[1])

def series_test(p, data, on=0.5, k=4, verbose=True):
    """Each flick and zoom played k times in a row: how many of them fire, and does anything else?"""
    r2 = np.random.default_rng(1)
    names = {5: "flick up", 6: "flick down", 12: "zoom in", 13: "zoom out"}
    opposite = {"flick up": "flick down", "flick down": "flick up", "zoom in": "zoom out", "zoom out": "zoom in"}
    out = {}
    for pause in (0, 8):
        tot = {g: [0, 0, 0, 0] for g in names.values()}
        for v in data:
            for ev in v["clean"]:
                g = names[ev[0]]
                lm, ok, _, _, a, end, stamps = series(v, ev, k, r2, pause_max=0) if pause == 0 else series(v, ev, k, r2, pause_max=pause)
                lo = max(0, a - 200); hi = min(len(ok), end + 60)
                pr = predict_lm(p, lm[lo:hi], ok[lo:hi])
                evs = [(t + lo, gg) for t, gg in decode(pr, on)]
                got = sum(1 for s in stamps if any(gg == g and s - 2 <= t <= s + PULSE + 3 for t, gg in evs))
                opp = sum(1 for t, gg in evs if gg == opposite[g] and a - 5 <= t <= end + 15)
                same_extra = sum(1 for t, gg in evs if gg == g and a - 5 <= t <= end + 15) - got
                tot[g][0] += k; tot[g][1] += got; tot[g][2] += opp; tot[g][3] += max(0, same_extra)
        out[pause] = {g: (t[1] / max(1, t[0]), t[2] / max(1, t[0]), t[3] / max(1, t[0])) for g, t in tot.items()}
        if verbose:
            print(f"  series of {k}, pauses up to {pause} f: " + " | ".join(f"{g}: {100*r[0]:.0f}% fire, {100*r[1]:.0f}% opposite, {100*r[2]:.0f}% extra" for g, r in out[pause].items()), flush=True)
    return out

if __name__ == "__main__":
    key = jax.random.PRNGKey(SEED)
    p = init(key)
    st = opt.init(p)
    t0 = time.time()
    for ep in range(EPOCHS):
        tot = 0.0
        for i in range(STEPS):
            x, y, w = sample_batch()
            key, k2 = jax.random.split(key)
            p, st, l = step(p, st, jnp.asarray(x), jnp.asarray(y), jnp.asarray(w), k2)
            tot += float(l)
        if ep % 10 == 9 or ep == EPOCHS - 1:
            print(f"epoch {ep+1} loss {tot/STEPS:.4f} ({time.time()-t0:.0f}s)", flush=True)
            if val:
                o, acc = score(p, val, verbose=False)
                print("  val frame acc %.3f | " % acc + " ".join(f"{g}: {100*r:.0f}%/{f:.1f}" for g, (r, f) in o.items()), flush=True)
    flat = {"H": H, "DIL": DIL, "F": F, "C": C, "classes": CLASSES,
            "w_in": np.asarray(p["w_in"]).tolist(), "b_in": np.asarray(p["b_in"]).tolist(),
            "blocks": [{"w": np.asarray(b["w"]).tolist(), "b": np.asarray(b["b"]).tolist()} for b in p["blocks"]],
            "w_out": np.asarray(p["w_out"]).tolist(), "b_out": np.asarray(p["b_out"]).tolist()}
    json.dump(flat, open(f"{OUT}/{TAG}.json", "w"))
    pickle.dump(jax.tree_util.tree_map(np.asarray, p), open(f"{OUT}/{TAG}.pkl", "wb"))
    print("== test", flush=True)
    for on in (0.4, 0.5, 0.6):
        print(f" threshold {on}")
        o, acc = score(p, test, on)
        series_test(p, test, on)
    print("test frame acc %.3f" % acc)
