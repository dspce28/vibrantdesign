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
 * A flick throws the whole hand out, and it comes back in its own time: at
 * once, or after a look at the page. None of that is pointing. After a flick
 * (`settle`) the pointer waits until the hand has stopped, and the box keeps
 * account of how far it went along with the throw: when the hand comes back
 * that way, the box comes back with it. Thrown out and brought back, the hand
 * ends where it began and so does the pointer, however long the way back took.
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
  /** The hand has stopped when it has stayed within `stillReach` palm sizes for `stillMs`. */
  stillReach: number;
  stillMs: number;
  /** After a flick, the hand's way back is taken up by the box for this long (ms). */
  oweMs: number;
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
  stillReach: 0.08,
  stillMs: 150,
  oweMs: 4000,
};

/** Below this hand speed (palm sizes/s) the box is left alone: the tracker's tremble is not the hand moving. */
const SLIP_SPEED = 0.5;
/** On an upright screen the box is never narrower or lower than this many palm sizes. */
const PORTRAIT_LEAST = 1.2;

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
  /** True once the hand has stopped (it may still tremble). */
  still = false;

  private fx: OneEuroFilter;
  private fy: OneEuroFilter;
  private placed = false;
  /** The camera picture's width over height. */
  private aspect = 4 / 3;
  private bx = 0;
  private by = 0;
  private hx = 0;
  private hy = 0;
  private sizeFast = 0;
  private sizeSlow = 0;
  private lastT = -Infinity;
  private holdUntil = -Infinity;
  /** After a flick the pointer waits for the hand to stop, but no longer than this. */
  private waitUntil = -Infinity;
  private calmRun = 0;
  private fastRun = 0;
  /** Where the pointer last rested, and where the hand was then (in the picture). */
  private calm: { t: number; x: number; y: number; hx: number; hy: number } | null = null;
  /** Where the hand has been staying, and since when. */
  private stay: { x: number; y: number; t: number } | null = null;
  /**
   * What the box owes after a flick: how far it went along with the hand (x, y, in the picture). While the
   * pointer is held (`open`) that still grows. After that, `back` is how far the hand has come back along
   * that line and `given` how much of it the box has followed. `given` is the furthest `back` so far, no
   * more: a hand that trembles, or goes further out and returns, gets nothing twice, and one that has come
   * all the way back has been given everything.
   */
  private owe: { x: number; y: number; until: number; open: boolean; back: number; given: number } | null = null;

  constructor(config: Partial<PointerConfig> = {}) {
    this.config = { ...POINTER_DEFAULTS, ...config };
    this.fx = new OneEuroFilter(this.config.minCutoff, this.config.beta);
    this.fy = new OneEuroFilter(this.config.minCutoff, this.config.beta);
  }

  /** The hand left the picture. */
  release() {
    this.active = false;
    this.held = false;
    this.still = false;
    this.calmRun = 0;
  }

  /** Keep the pointer where it is for `ms` from `t`: the hand may move, the pointer will not. */
  hold(t: number, ms: number) {
    this.holdUntil = Math.max(this.holdUntil, t + ms);
  }

  /**
   * A flick has just been recognised. The pointer goes back to where the hand last rested (as with `recall`)
   * and stays there until the hand has stopped once, `min` ms at least and `max` at most. What the box moves
   * for this is remembered, and given back when the hand comes back the way it was thrown.
   */
  settle(t: number, width: number, height: number, min: number, max: number): { x: number; y: number } {
    const c = this.calm;
    const back = c !== null && t - c.t <= this.config.recallMs;
    this.hold(t, min);
    this.waitUntil = Math.max(this.waitUntil, t + max);
    // a stop only counts from here on
    this.stay = null;
    this.still = false;
    // In a row of flicks the box still owes for the earlier ones, and has kept count of how it moved since.
    const o = this.owe;
    const bx = this.bx;
    const by = this.by;
    if (back) this.seat(c.x, c.y, width, height);
    if (o) {
      this.reopen(o);
      o.x += this.bx - bx;
      o.y += this.by - by;
      o.until = t + this.config.oweMs;
    } else {
      this.owe = { x: back ? this.hx - c.hx : 0, y: back ? this.hy - c.hy : 0, until: t + this.config.oweMs, open: true, back: 0, given: 0 };
    }
    return { x: this.x, y: this.y };
  }

  /** The pointer is held again: what is still owed becomes the starting point, and grows with the hand. */
  private reopen(o: NonNullable<HandPointer['owe']>) {
    if (o.open) return;
    const far = Math.hypot(o.x, o.y);
    const left = far > 0 ? 1 - o.given / far : 0;
    o.x *= left;
    o.y *= left;
    o.open = true;
    o.back = 0;
    o.given = 0;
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
    const s = this.sizeSlow;
    const w = this.config.span * s;
    const h = (w * height) / width;
    if (height <= width) return { w, h };
    // A phone held upright: a box of the screen's shape can be taller than the camera's picture, and the
    // menu at the top then lies where the hand is already out of view. Keep it to what a whole hand can
    // cover (the same margins as in `update`), but never so small that the pointer turns jumpy.
    const least = PORTRAIT_LEAST * s;
    return { w: Math.min(w, Math.max(least, this.aspect - 1.2 * s)), h: Math.min(h, Math.max(least, 1 - 1.4 * s)) };
  }

  /**
   * One tracker frame: 21 landmarks in raw camera coordinates.
   * `aspect` is the camera picture's width over height, `shapeSpeed` how fast the hand is changing shape
   * (palm sizes/s, from the gesture engine).
   */
  update(lm: Landmark[], t: number, aspect: number, width: number, height: number, shapeSpeed: number) {
    const c = this.config;
    this.aspect = aspect;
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
    if (fresh || !this.stay || Math.hypot(hx - this.stay.x, hy - this.stay.y) > c.stillReach * this.sizeFast) this.stay = { x: hx, y: hy, t };
    this.still = t - this.stay.t >= c.stillMs;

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
      this.waitUntil = -Infinity;
      this.owe = null;
    } else {
      // A finger starts to tap or flick: the hand rocks with it, and the pointer should not.
      // Only a hand that was still can start this; a hand on its way somewhere is just being moved.
      const fast = shapeSpeed > c.shapeFast && shapeSpeed > c.shapeRatio * this.speed;
      this.fastRun = fast ? this.fastRun + 1 : 0;
      if (fast && (t < this.holdUntil || (this.fastRun >= c.shapeFrames && this.restAge(t) <= c.shapeFromRest))) this.hold(t, c.shapeHoldMs);
      if (this.still) this.waitUntil = -Infinity;
      this.held = t < this.holdUntil || t < this.waitUntil;
      const o = this.owe;
      if (this.held) {
        this.bx += dx;
        this.by += dy;
        if (o) {
          this.reopen(o);
          o.x += dx;
          o.y += dy;
        }
      } else if (o) {
        // The hand is coming back the way the flick threw it: the box comes back with it.
        o.open = false;
        const far = Math.hypot(o.x, o.y);
        if (t > o.until || far - o.given < 1e-4) this.owe = null;
        else {
          o.back -= (dx * o.x + dy * o.y) / far;
          const reach = Math.min(far, o.back);
          if (reach > o.given) {
            const k = (reach - o.given) / far;
            this.bx -= k * o.x;
            this.by -= k * o.y;
            o.given = reach;
          }
        }
      }
    }

    // Keep the box where the whole hand can still be seen. The correction is slipped in while the
    // hand moves, never while it rests, so the pointer does not creep on its own; and not while the
    // box is out for a flick, because it is about to come back by itself.
    const s = this.sizeSlow;
    const loX = Math.min(0.6 * s + w / 2, aspect / 2);
    const hiX = Math.max(aspect - 0.6 * s - w / 2, aspect / 2);
    const loY = Math.min(1.0 * s + h / 2, 0.5);
    const hiY = Math.max(1 - 0.4 * s - h / 2, 0.5);
    const slip = fresh ? Infinity : this.held || this.owe || this.speed < SLIP_SPEED ? 0 : 0.35 * Math.hypot(dx, dy);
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
    if (this.calmRun >= c.calmFrames) this.calm = { t, x: this.x, y: this.y, hx, hy };
  }
}
