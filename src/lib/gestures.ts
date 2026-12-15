/**
 * Turns hand landmarks (MediaPipe's 21 points per hand, in camera space) into
 * pointer intents. No DOM in here, so it can be fed by a camera or by a test.
 *
 *   open hand, moving ............ move the pointer
 *   quick pinch (thumb + index) .. click
 *   pinch and drag ............... scroll, like dragging a touch screen
 *   pinch with both hands ........ zoom: pull apart to zoom in, push together to zoom out
 */

export type Pt = { x: number; y: number };
/** 21 landmarks, x/y in 0..1 of the camera frame, not mirrored. */
export type Hand = Pt[];
export type Mode = "none" | "point" | "pinch" | "scroll" | "zoom";

export type GestureEvent =
  /** Pointer position as a fraction of the viewport. */
  | { type: "move"; x: number; y: number; pinched: boolean }
  | { type: "click"; x: number; y: number }
  /** Hand travel since the last frame, as a fraction of the viewport. */
  | { type: "scroll"; dx: number; dy: number }
  /** Speed at release, viewport fractions per second. */
  | { type: "fling"; vy: number }
  /** Multiply the current zoom by `factor`, keeping (x, y) in place. */
  | { type: "zoom"; factor: number; x: number; y: number }
  | { type: "mode"; mode: Mode };

const WRIST = 0, THUMB_TIP = 4, INDEX_MCP = 5, INDEX_TIP = 8, MIDDLE_MCP = 9;

// Thumb-to-index gap as a share of palm length. Two thresholds so a pinch does not flicker.
const PINCH_ON = 0.32;
const PINCH_OFF = 0.5;
// The part of the camera frame that maps onto the whole screen, so the edges
// can be reached without the hand leaving the picture.
const BOX = { left: 0.14, right: 0.86, top: 0.1, bottom: 0.72 };
const DRAG_START = 0.03; // travel (viewport fraction) before a pinch becomes a drag
const CLICK_MAX_MS = 800;
const LOST_MS = 350;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** One Euro filter: steady when the hand is still, quick when it moves. */
class Smooth {
  private x: number | null = null;
  private dx = 0;
  private t = 0;
  constructor(private minCutoff = 1.4, private beta = 9) {}
  private static alpha(cutoff: number, dt: number) {
    const tau = 1 / (2 * Math.PI * cutoff);
    return 1 / (1 + tau / dt);
  }
  next(v: number, t: number) {
    if (this.x === null) {
      this.x = v;
      this.t = t;
      return v;
    }
    const dt = Math.max(1e-3, (t - this.t) / 1000);
    this.t = t;
    const d = (v - this.x) / dt;
    this.dx += Smooth.alpha(1, dt) * (d - this.dx);
    this.x += Smooth.alpha(this.minCutoff + this.beta * Math.abs(this.dx), dt) * (v - this.x);
    return this.x;
  }
}

type Tracked = {
  raw: Pt; // unsmoothed, for matching hands between frames
  pos: Pt; // smoothed pointer position, viewport fraction
  sx: Smooth;
  sy: Smooth;
  pinched: boolean;
  seen: number;
  trail: { t: number; p: Pt }[];
  // while pinched
  start: Pt | null;
  startT: number;
  clickAt: Pt | null;
  dragged: boolean;
  last: Pt | null;
  vy: number;
};

export class GestureEngine {
  private hands: Tracked[] = [];
  private primary: Tracked | null = null;
  private zoomDist: number | null = null;
  private mode: Mode = "none";

  /** @param aspect camera frame width / height, used to measure distances evenly. */
  update(input: Hand[], t: number, aspect = 4 / 3): GestureEvent[] {
    const out: GestureEvent[] = [];
    const free = new Set(this.hands);
    const now: Tracked[] = [];

    for (const lm of input.slice(0, 2)) {
      if (!lm || lm.length < 21) continue;
      const k = lm[INDEX_MCP];
      // mirror x: the user sees themselves as in a mirror
      const raw = {
        x: clamp((1 - k.x - BOX.left) / (BOX.right - BOX.left), 0, 1),
        y: clamp((k.y - BOX.top) / (BOX.bottom - BOX.top), 0, 1),
      };
      let h: Tracked | null = null;
      let best = 0.35;
      for (const c of free) {
        const d = Math.hypot(c.raw.x - raw.x, c.raw.y - raw.y);
        if (d < best) { best = d; h = c; }
      }
      if (h) free.delete(h);
      else h = { raw, pos: raw, sx: new Smooth(), sy: new Smooth(), pinched: false, seen: t, trail: [], start: null, startT: 0, clickAt: null, dragged: false, last: null, vy: 0 };
      h.raw = raw;
      h.pos = { x: h.sx.next(raw.x, t), y: h.sy.next(raw.y, t) };
      h.seen = t;
      h.trail.push({ t, p: h.pos });
      while (h.trail.length > 1 && t - h.trail[0].t > 400) h.trail.shift();

      const d2 = (a: Pt, b: Pt) => Math.hypot((a.x - b.x) * aspect, a.y - b.y);
      const palm = d2(lm[WRIST], lm[MIDDLE_MCP]) || 1e-6;
      const gap = d2(lm[THUMB_TIP], lm[INDEX_TIP]) / palm;
      const was = h.pinched;
      h.pinched = was ? gap < PINCH_OFF : gap < PINCH_ON;
      if (h.pinched && !was) {
        h.start = h.pos;
        h.startT = t;
        h.last = h.pos;
        h.dragged = false;
        h.vy = 0;
        // closing the fingers nudges the hand; click where the pointer rested just before
        const before = h.trail.find((s) => t - s.t <= 160) ?? h.trail[0];
        h.clickAt = before.p;
      }
      now.push(h);
    }

    // hands that dropped out for a moment keep their state; long gone ones are released
    for (const h of free) {
      if (t - h.seen < LOST_MS) now.push(h);
      else if (h === this.primary) this.primary = null;
    }
    this.hands = now;
    const live = now.filter((h) => h.seen === t);
    const pinched = live.filter((h) => h.pinched);

    // ── zoom: both hands pinched ─────────────────────────────────────────────
    if (pinched.length === 2) {
      const [a, b] = pinched;
      const d = Math.hypot(a.pos.x - b.pos.x, a.pos.y - b.pos.y);
      if (this.zoomDist !== null && d > 0.05 && this.zoomDist > 0.05) {
        const factor = clamp(d / this.zoomDist, 0.8, 1.25);
        if (Math.abs(factor - 1) > 0.004) {
          out.push({ type: "zoom", factor, x: (a.pos.x + b.pos.x) / 2, y: (a.pos.y + b.pos.y) / 2 });
          this.zoomDist = d;
        }
      } else this.zoomDist = d;
      a.dragged = b.dragged = true; // letting go after a zoom is not a click
      a.last = b.last = null;
      a.vy = b.vy = 0;
      this.setMode("zoom", out);
      return out;
    }
    this.zoomDist = null;

    // ── pointer hand: stay with the same one unless it left or the other pinches ──
    if (!this.primary || !live.includes(this.primary)) {
      if (this.primary && this.hands.includes(this.primary)) {
        // briefly out of sight: hold everything
        return out;
      }
      this.primary = pinched[0] ?? live[0] ?? null;
    } else if (!this.primary.pinched && pinched[0]) this.primary = pinched[0];
    const h = this.primary;
    if (!h) {
      this.setMode("none", out);
      return out;
    }

    out.push({ type: "move", x: h.pos.x, y: h.pos.y, pinched: h.pinched });

    if (h.pinched) {
      if (!h.dragged && h.start && Math.hypot(h.pos.x - h.start.x, h.pos.y - h.start.y) > DRAG_START) {
        h.dragged = true;
        h.last = h.pos;
      }
      if (h.dragged) {
        if (h.last) {
          const dx = h.pos.x - h.last.x, dy = h.pos.y - h.last.y;
          if (dx || dy) out.push({ type: "scroll", dx, dy });
          const prev = h.trail[h.trail.length - 2];
          if (prev && t > prev.t) h.vy += (((h.pos.y - prev.p.y) / (t - prev.t)) * 1000 - h.vy) * 0.5;
        }
        h.last = h.pos;
      }
      this.setMode(h.dragged ? "scroll" : "pinch", out);
    } else {
      if (h.start) {
        // just released
        if (!h.dragged && t - h.startT < CLICK_MAX_MS && h.clickAt) out.push({ type: "click", x: h.clickAt.x, y: h.clickAt.y });
        else if (h.dragged && h.last && Math.abs(h.vy) > 0.4) out.push({ type: "fling", vy: h.vy });
        h.start = h.last = h.clickAt = null;
      }
      this.setMode("point", out);
    }
    return out;
  }

  private setMode(m: Mode, out: GestureEvent[]) {
    if (m !== this.mode) {
      this.mode = m;
      out.push({ type: "mode", mode: m });
    }
  }
}
