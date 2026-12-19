/**
 * Turns the tracker's frames into the steady stream the gesture model reads.
 *
 * The model was trained on 30 frames a second. A browser delivers whatever the
 * device manages, with an uneven beat and the odd dropped frame, so the frames
 * are first laid onto a fixed 30 Hz grid: short holes (up to three grid steps)
 * are bridged by interpolation, longer ones are passed on as "no hand".
 *
 * Each grid frame then becomes 46 numbers that do not depend on where the hand
 * is in the picture or how far it is from the camera:
 *   42  the 21 landmarks relative to the middle of the knuckles, in palm sizes
 *    2  how far that middle moved since it was last seen, in palm sizes (x3).
 *       "Last seen" may be up to 12 frames back: a fast flick often blurs the
 *       hand out of the tracker's sight, and where it comes back is the clue.
 *    1  how the palm looks right now against its usual size (log ratio, x4)
 *    1  hand present
 *
 * Keep in step with the training code (docs/gesture-model.md).
 */
import type { Landmark } from '../types';

export const FEATURES = 46;
export const GRID_HZ = 30;
const STEP = 1000 / GRID_HZ;
/** Longest hole bridged by interpolation, in grid steps. */
const MAX_FILL = 3;
const SIZE_EMA = 1 - Math.exp(-STEP / 450);
/** Longest absence across which the hand's movement is still reported, in grid steps. */
const MAX_JUMP = 12;

const clip = (v: number, lim: number) => (v > lim ? lim : v < -lim ? -lim : v);

/** One frame on the 30 Hz grid: 21 points as x0,y0,x1,y1..., or null when there is no hand. */
export type GridFrame = Float32Array | null;

/**
 * Lays tracker frames onto the 30 Hz grid.
 * `push` returns the grid frames that became certain with this tracker frame, oldest first.
 */
export class GridResampler {
  private prev: Float32Array | null = null;
  private prevT = 0;
  /** Time of the next grid frame to hand out. */
  private next = 0;
  private started = false;

  reset() {
    this.prev = null;
    this.started = false;
  }

  push(landmarks: Landmark[] | null, t: number): { frame: GridFrame; t: number }[] {
    const out: { frame: GridFrame; t: number }[] = [];
    if (!this.started) {
      this.started = true;
      this.next = t;
    }
    // After a long silence (a hidden tab, a stalled camera) there is nothing to catch up on.
    // A couple of seconds of "no hand" is all the model needs to forget what came before.
    if (t - this.next > 3000 || t < this.prevT) {
      for (let i = 0; i < 70; i++) out.push({ frame: null, t: this.next + i * STEP });
      this.next = t;
      this.prev = null;
    }
    const reach = (MAX_FILL + 1) * STEP + 1e-6;
    if (!landmarks) {
      // No hand in this frame. It may be back within a step or two, in which case the hole is
      // bridged, so grid frames are only given out as empty once that can no longer happen.
      if (this.prev && t - this.prevT < reach - 2e-6) return out;
      this.prev = null;
      while (this.next <= t + 1e-6) {
        out.push({ frame: null, t: this.next });
        this.next += STEP;
      }
      return out;
    }
    const cur = new Float32Array(42);
    for (let i = 0; i < 21; i++) {
      cur[i * 2] = landmarks[i].x;
      cur[i * 2 + 1] = landmarks[i].y;
    }
    const p = this.prev;
    if (p && t - this.prevT <= reach) {
      const span = t - this.prevT;
      while (this.next <= t + 1e-6) {
        const w = span > 0 ? Math.min(1, Math.max(0, (this.next - this.prevT) / span)) : 1;
        if (w >= 1 - 1e-9) out.push({ frame: cur, t: this.next });
        else {
          const f = new Float32Array(42);
          for (let i = 0; i < 42; i++) f[i] = p[i] * (1 - w) + cur[i] * w;
          out.push({ frame: f, t: this.next });
        }
        this.next += STEP;
      }
    } else {
      // First sight of the hand, or back after a real absence: the grid restarts on this frame.
      while (this.next < t - 1e-6) {
        out.push({ frame: null, t: this.next });
        this.next += STEP;
      }
      out.push({ frame: cur, t });
      this.next = t + STEP;
    }
    this.prev = cur;
    this.prevT = t;
    return out;
  }
}

/** Grid frames in, model inputs out. */
export class FeatureExtractor {
  private size = 0;
  private kx = 0;
  private ky = 0;
  private seen = false;
  /** Empty frames since the hand was last seen. */
  private miss = 0;
  readonly out = new Float32Array(FEATURES);

  reset() {
    this.size = 0;
    this.seen = false;
    this.miss = 0;
  }

  /** `aspect` is the camera picture's width over height. Returns the same array every call. */
  next(frame: GridFrame, aspect: number): Float32Array {
    const o = this.out;
    if (!frame) {
      o.fill(0);
      this.size = 0;
      this.miss++;
      return o;
    }
    const X = (i: number) => frame[i * 2] * aspect;
    const Y = (i: number) => frame[i * 2 + 1];
    const kx = (X(5) + X(9) + X(13) + X(17)) / 4;
    const ky = (Y(5) + Y(9) + Y(13) + Y(17)) / 4;
    const long = Math.hypot(X(0) - X(9), Y(0) - Y(9));
    const wide = Math.hypot(X(5) - X(17), Y(5) - Y(17));
    const raw = Math.max(long, 1.3 * wide, 1e-4);
    this.size = this.size === 0 ? raw : this.size + (raw - this.size) * SIZE_EMA;
    const s = this.size;
    for (let i = 0; i < 21; i++) {
      o[i * 2] = clip((X(i) - kx) / s, 8);
      o[i * 2 + 1] = clip((Y(i) - ky) / s, 8);
    }
    const moved = this.seen && this.miss <= MAX_JUMP;
    o[42] = moved ? clip(((kx - this.kx) / s) * 3, 12) : 0;
    o[43] = moved ? clip(((ky - this.ky) / s) * 3, 12) : 0;
    o[44] = clip(Math.log(raw / s) * 4, 8);
    o[45] = 1;
    this.kx = kx;
    this.ky = ky;
    this.seen = true;
    this.miss = 0;
    return o;
  }
}
