/**
 * Where the hand points on the screen.
 *
 * The pointer follows the middle of the knuckles, not a fingertip: a fingertip
 * swings a whole hand's length when it flicks or taps, the knuckles barely move.
 *
 * The hand works inside an invisible box in the camera picture that maps onto
 * the whole screen. The box is sized in palm sizes, so the same reach crosses
 * the screen whether the hand is near the camera or far from it, and it is not
 * nailed down:
 *   - push past an edge and the box is pushed along, the way a mouse is lifted
 *     and put down again, so the hand can work wherever it is comfortable;
 *   - while the pointer is held (during a flick or a tap) the box rides along
 *     with the hand, so the gesture itself does not move the pointer.
 *
 * It also remembers where the pointer last rested. A tap takes a moment to be
 * recognised and the hand has moved by then; the click belongs where the hand
 * was resting before the tap began, and `recall` puts the pointer back there.
 *
 * No DOM in here.
 */
import { OneEuroFilter } from '../filters/one-euro';
import type { Landmark } from '../types';

export interface PointerConfig {
  /** Hand travel that crosses the whole screen width, in palm sizes. */
  span: number;
  /** Smoothing: lower is steadier at rest (Hz)... */
  minCutoff: number;
  /** ...and this is how quickly it lets go once the hand moves (per px/s). */
  beta: number;
  /** The hand is "resting" below this speed (palm sizes/s), with its shape changing slower than `calmShape`... */
  calmSpeed: number;
  calmShape: number;
  /** ...for this many tracker frames in a row. */
  calmFrames: number;
  /** A resting place older than this is forgotten (ms). */
  recallMs: number;
  /**
   * A finger moving this fast against the palm (palm sizes/s) for `shapeFrames` tracker frames in a row, on a hand
   * that was resting no longer than `shapeFromRest` ms ago, holds the pointer. One frame is not enough: the
   * tracker's own noise makes a resting fingertip jump that fast about once a second.
   */
  shapeFast: number;
  shapeFrames: number;
  shapeFromRest: number;
  /** ...for as long as it keeps moving faster than `shapeRatio` x the hand, and this long after (ms). */
  shapeRatio: number;
  shapeHoldMs: number;
  /** A hand gone for longer than this (ms) starts afresh when it returns. */
  awayMs: number;
}

export const POINTER_DEFAULTS: PointerConfig = {
  span: 2.8,
  minCutoff: 1.1,
  beta: 0.005,
  calmSpeed: 1.2,
  calmShape: 2,
  calmFrames: 3,
  recallMs: 900,
  shapeFast: 3,
  shapeFrames: 2,
  shapeFromRest: 250,
  shapeRatio: 1.3,
  shapeHoldMs: 140,
  awayMs: 1500,
};

/** Below this hand speed (palm sizes/s) the box is left alone: the tracker's tremble is not the hand moving. */
const SLIP_SPEED = 0.5;

export class HandPointer {
  readonly config: PointerConfig;
  /** Pointer position in screen pixels. */
  x = 0;
  y = 0;
  /** True while a hand is steering it. */
  active = false;
  /** True while the pointer is being held still on purpose. */
  held = false;
  /** Hand speed, palm sizes a second. */
  speed = 0;

  private fx: OneEuroFilter;
  private fy: OneEuroFilter;
  private placed = false;
  private bx = 0;
  private by = 0;
  private hx = 0;
  private hy = 0;
  private sizeFast = 0;
  private sizeSlow = 0;
  private lastT = -Infinity;
  private holdUntil = -Infinity;
  private calmRun = 0;
  private fastRun = 0;
  private calm: { t: number; x: number; y: number } | null = null;

  constructor(config: Partial<PointerConfig> = {}) {
    this.config = { ...POINTER_DEFAULTS, ...config };
    this.fx = new OneEuroFilter(this.config.minCutoff, this.config.beta);
    this.fy = new OneEuroFilter(this.config.minCutoff, this.config.beta);
  }

  /** The hand left the picture. */
  release() {
    this.active = false;
    this.held = false;
    this.calmRun = 0;
  }

  /** Keep the pointer where it is for `ms` from `t`: the hand may move, the pointer will not. */
  hold(t: number, ms: number) {
    this.holdUntil = Math.max(this.holdUntil, t + ms);
  }

  /**
   * Put the pointer back where the hand last rested and return that spot. Called when a gesture has
   * just been recognised. Nothing happens if the rest was too long ago, or further than `reach`
   * pixels from where the pointer is now -- then the hand has simply moved on since.
   */
  recall(t: number, width: number, height: number, reach = Infinity): { x: number; y: number } {
    const c = this.calm;
    if (c && t - c.t <= this.config.recallMs && Math.hypot(c.x - this.x, c.y - this.y) <= reach) {
      this.seat(c.x, c.y, width, height);
    }
    return { x: this.x, y: this.y };
  }

  /** How long ago the hand last rested (ms); Infinity if it has not yet. */
  restAge(t: number): number {
    return this.calm ? t - this.calm.t : Infinity;
  }

  /** Move the box so that the hand, where it is now, points at (x, y). */
  private seat(x: number, y: number, width: number, height: number) {
    const { w, h } = this.box(width, height);
    this.bx = this.hx - (x / width - 0.5) * w;
    this.by = this.hy - (y / height - 0.5) * h;
    this.x = x;
    this.y = y;
    this.fx.reset();
    this.fy.reset();
  }

  private box(width: number, height: number) {
    const w = this.config.span * this.sizeSlow;
    return { w, h: (w * height) / width };
  }

  /**
   * One tracker frame: 21 landmarks in raw camera coordinates.
   * `aspect` is the camera picture's width over height, `shapeSpeed` how fast the hand is changing shape
   * (palm sizes/s, from the gesture engine).
   */
  update(lm: Landmark[], t: number, aspect: number, width: number, height: number, shapeSpeed: number) {
    const c = this.config;
    // the hand as the person sees it in a mirror, in units of the picture's height
    const hx = (1 - (lm[5].x + lm[9].x + lm[13].x + lm[17].x) / 4) * aspect;
    const hy = (lm[5].y + lm[9].y + lm[13].y + lm[17].y) / 4;
    const long = Math.hypot((lm[0].x - lm[9].x) * aspect, lm[0].y - lm[9].y);
    const wide = Math.hypot((lm[5].x - lm[17].x) * aspect, lm[5].y - lm[17].y);
    const raw = Math.max(long, 1.3 * wide, 1e-4);

    const gap = t - this.lastT;
    // a clock that went backwards is a tracker that was restarted
    const fresh = !this.placed || gap > c.awayMs || gap < 0;
    if (fresh || gap <= 0) {
      this.sizeFast = this.sizeSlow = raw;
      this.speed = 0;
    } else {
      this.sizeFast += (raw - this.sizeFast) * (1 - Math.exp(-gap / 450));
      this.sizeSlow += (raw - this.sizeSlow) * (1 - Math.exp(-gap / 2000));
      this.speed = (Math.hypot(hx - this.hx, hy - this.hy) / this.sizeFast / gap) * 1000;
    }
    const dx = hx - this.hx;
    const dy = hy - this.hy;
    this.hx = hx;
    this.hy = hy;
    this.lastT = t;
    const { w, h } = this.box(width, height);

    if (fresh) {
      // A hand coming into view picks the pointer up where it was left (in the middle, the first time).
      if (!this.placed) {
        this.x = width / 2;
        this.y = height / 2;
      }
      this.placed = true;
      this.seat(this.x, this.y, width, height);
      this.calm = null;
      this.calmRun = 0;
      this.fastRun = 0;
      this.holdUntil = -Infinity;
    } else {
      // A finger starts to tap or flick: the hand rocks with it, and the pointer should not.
      // Only a hand that was still can start this; a hand on its way somewhere is just being moved.
      const fast = shapeSpeed > c.shapeFast && shapeSpeed > c.shapeRatio * this.speed;
      this.fastRun = fast ? this.fastRun + 1 : 0;
      if (fast && (t < this.holdUntil || (this.fastRun >= c.shapeFrames && this.restAge(t) <= c.shapeFromRest))) this.hold(t, c.shapeHoldMs);
      this.held = t < this.holdUntil;
      if (this.held) {
        this.bx += dx;
        this.by += dy;
      }
    }

    // Keep the box where the whole hand can still be seen. The correction is slipped in while the
    // hand moves, never while it rests, so the pointer does not creep on its own.
    const s = this.sizeSlow;
    const loX = Math.min(0.6 * s + w / 2, aspect / 2);
    const hiX = Math.max(aspect - 0.6 * s - w / 2, aspect / 2);
    const loY = Math.min(1.0 * s + h / 2, 0.5);
    const hiY = Math.max(1 - 0.4 * s - h / 2, 0.5);
    const slip = fresh ? Infinity : this.held || this.speed < SLIP_SPEED ? 0 : 0.35 * Math.hypot(dx, dy);
    const pull = (v: number, lo: number, hi: number) => (v < lo ? Math.min(lo, v + slip) : v > hi ? Math.max(hi, v - slip) : v);
    this.bx = pull(this.bx, loX, hiX);
    this.by = pull(this.by, loY, hiY);

    let u = (hx - this.bx) / w + 0.5;
    let v = (hy - this.by) / h + 0.5;
    // past an edge: the box is pushed along
    if (u < 0) {
      this.bx += u * w;
      u = 0;
    } else if (u > 1) {
      this.bx += (u - 1) * w;
      u = 1;
    }
    if (v < 0) {
      this.by += v * h;
      v = 0;
    } else if (v > 1) {
      this.by += (v - 1) * h;
      v = 1;
    }
    this.x = this.fx.filter(u * width, t);
    this.y = this.fy.filter(v * height, t);
    this.active = true;

    if (!this.held && this.speed < c.calmSpeed && shapeSpeed < c.calmShape) this.calmRun++;
    else this.calmRun = 0;
    if (this.calmRun >= c.calmFrames) this.calm = { t, x: this.x, y: this.y };
  }
}
