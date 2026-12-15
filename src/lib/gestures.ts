/**
 * Turns hand landmarks (MediaPipe's 21 points per hand, in camera space) into
 * pointer intents. No DOM in here, so it can be fed by a camera or by a test.
 *
 *   open hand, moving ............ move the pointer
 *   pinch and let go ............. click (the pointer holds still while pinched)
 *   pinch, then lean up or down .. scroll, and keep scrolling while held: the
 *                                  further from where the pinch began, the faster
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
  /** Speed the content should travel at, in viewports per second. Negative y: content moves up. Holds until the next rate. */
  | { type: "rate"; vx: number; vy: number }
  /** Multiply the current zoom by `factor`, keeping (x, y) in place. */
  | { type: "zoom"; factor: number; x: number; y: number }
  | { type: "mode"; mode: Mode };

const WRIST = 0, THUMB_TIP = 4, INDEX_MCP = 5, INDEX_TIP = 8, MIDDLE_MCP = 9, PINKY_MCP = 17;

// Thumb-to-index gap as a share of palm size. Two thresholds so a pinch does not flicker.
const PINCH_ON = 0.38;
const PINCH_OFF = 0.58;
// The part of the camera frame that maps onto the whole screen. Kept well inside
// the picture so every corner can be reached with the hand still in view.
const BOX = { left: 0.2, right: 0.8, top: 0.16, bottom: 0.7 };
// How far (viewport fraction) a pinched hand must lean before it scrolls. Closing
// the fingers always nudges the hand, so anything inside this is still a click.
const DEAD_Y = 0.07;
const DEAD_X = 0.1;
const CLICK_MAX_MS = 1500;
const LOST_MS = 400;
const ZOOM_GAIN = 1.7; // >1: less hand travel for the same zoom

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** Lean beyond the dead zone → speed in viewports per second: gentle at first, fast when far. */
const speed = (lean: number, dead: number) => {
  const m = Math.abs(lean) - dead;
  return m <= 0 ? 0 : Math.sign(lean) * Math.min(7, 5 * m + 28 * m * m);
};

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
  pos: Pt; // smoothed pointer position, viewport fraction, kept on screen
  free: Pt; // the same but not clamped to the screen: hands may spread past it when zooming
  sx: Smooth;
  sy: Smooth;
  pinched: boolean;
  seen: number;
  trail: { t: number; p: Pt }[];
  // while pinched
  start: Pt | null;
  startT: number;
  clickAt: Pt | null;
  scrolling: boolean;
  spent: boolean; // this pinch already did something else (zoom); ignore it until released
};

export class GestureEngine {
  private hands: Tracked[] = [];
  private primary: Tracked | null = null;
  private zoomDist: number | null = null;
  private mode: Mode = "none";
  private moving = false; // a non-zero rate is out

  /** @param aspect camera frame width / height, used to measure distances evenly. */
  update(input: Hand[], t: number, aspect = 4 / 3): GestureEvent[] {
    const out: GestureEvent[] = [];
    const unmatched = new Set(this.hands);
    const now: Tracked[] = [];

    for (const lm of input.slice(0, 2)) {
      if (!lm || lm.length < 21) continue;
      const k = lm[INDEX_MCP];
      // mirror x: the user sees themselves as in a mirror
      const raw = {
        x: (1 - k.x - BOX.left) / (BOX.right - BOX.left),
        y: (k.y - BOX.top) / (BOX.bottom - BOX.top),
      };
      let h: Tracked | null = null;
      let best = 0.45;
      for (const c of unmatched) {
        const d = Math.hypot(c.raw.x - raw.x, c.raw.y - raw.y);
        if (d < best) { best = d; h = c; }
      }
      if (h) unmatched.delete(h);
      else h = { raw, pos: raw, free: raw, sx: new Smooth(), sy: new Smooth(), pinched: false, seen: t, trail: [], start: null, startT: 0, clickAt: null, scrolling: false, spent: false };
      h.raw = raw;
      h.free = { x: h.sx.next(raw.x, t), y: h.sy.next(raw.y, t) };
      h.pos = { x: clamp(h.free.x, 0, 1), y: clamp(h.free.y, 0, 1) };
      h.seen = t;
      h.trail.push({ t, p: h.pos });
      while (h.trail.length > 1 && t - h.trail[0].t > 500) h.trail.shift();

      // palm size from two spans, so it holds up when the hand tilts toward the camera
      const d2 = (a: Pt, b: Pt) => Math.hypot((a.x - b.x) * aspect, a.y - b.y);
      const palm = Math.max(d2(lm[WRIST], lm[MIDDLE_MCP]), d2(lm[INDEX_MCP], lm[PINKY_MCP]) * 1.25) || 1e-6;
      const gap = d2(lm[THUMB_TIP], lm[INDEX_TIP]) / palm;
      const was = h.pinched;
      h.pinched = was ? gap < PINCH_OFF : gap < PINCH_ON;
      if (h.pinched && !was) {
        h.start = h.pos;
        h.startT = t;
        h.scrolling = false;
        h.spent = false;
        // closing the fingers nudges the hand; click where the pointer rested just before
        const before = h.trail.find((s) => t - s.t <= 220) ?? h.trail[0];
        h.clickAt = before.p;
      }
      now.push(h);
    }

    // hands that dropped out for a moment keep their state; long gone ones are released
    for (const h of unmatched) {
      if (t - h.seen < LOST_MS) now.push(h);
      else if (h === this.primary) this.primary = null;
    }
    this.hands = now;
    const live = now.filter((h) => h.seen === t);
    const pinched = live.filter((h) => h.pinched);

    // ── zoom: both hands pinched ─────────────────────────────────────────────
    if (pinched.length === 2) {
      const [a, b] = pinched;
      const d = Math.hypot(a.free.x - b.free.x, a.free.y - b.free.y);
      if (this.zoomDist !== null && d > 0.05 && this.zoomDist > 0.05) {
        const factor = clamp(Math.pow(d / this.zoomDist, ZOOM_GAIN), 0.75, 1.35);
        if (Math.abs(factor - 1) > 0.006) {
          out.push({ type: "zoom", factor, x: (a.pos.x + b.pos.x) / 2, y: (a.pos.y + b.pos.y) / 2 });
          this.zoomDist = d;
        }
      } else this.zoomDist = d;
      a.spent = b.spent = true; // letting go after a zoom is neither a click nor a scroll
      a.scrolling = b.scrolling = false;
      this.rate(0, 0, out);
      this.setMode("zoom", out);
      return out;
    }
    // one hand flickered out or let go a moment early: wait, do not start scrolling with the other
    if (this.mode === "zoom" && now.some((h) => h.pinched && h.spent)) {
      this.zoomDist = null;
      return out;
    }
    this.zoomDist = null;

    // ── pointer hand: stay with the same one unless it left or the other pinches ──
    if (!this.primary || !live.includes(this.primary)) {
      if (this.primary && this.hands.includes(this.primary)) return out; // briefly out of sight: hold everything
      this.primary = pinched[0] ?? live[0] ?? null;
    } else if (!this.primary.pinched && pinched[0]) this.primary = pinched[0];
    const h = this.primary;
    if (!h) {
      this.rate(0, 0, out);
      this.setMode("none", out);
      return out;
    }

    if (h.pinched && h.start) {
      // the pointer holds still while pinched, so the click lands where it was aimed
      const at = h.clickAt ?? h.start;
      out.push({ type: "move", x: at.x, y: at.y, pinched: true });
      if (!h.spent) {
        const lx = h.pos.x - h.start.x, ly = h.pos.y - h.start.y;
        const vx = speed(lx, DEAD_X), vy = speed(ly, DEAD_Y);
        if (vx || vy) h.scrolling = true;
        if (h.scrolling) this.rate(vx, vy, out);
      }
      this.setMode(h.scrolling ? "scroll" : "pinch", out);
    } else {
      if (h.start) {
        // just released
        if (!h.scrolling && !h.spent && t - h.startT < CLICK_MAX_MS && h.clickAt) out.push({ type: "click", x: h.clickAt.x, y: h.clickAt.y });
        h.start = h.clickAt = null;
        h.scrolling = h.spent = false;
      }
      this.rate(0, 0, out);
      out.push({ type: "move", x: h.pos.x, y: h.pos.y, pinched: false });
      this.setMode("point", out);
    }
    return out;
  }

  private rate(vx: number, vy: number, out: GestureEvent[]) {
    if (!vx && !vy && !this.moving) return;
    this.moving = !!(vx || vy);
    out.push({ type: "rate", vx, vy });
  }

  private setMode(m: Mode, out: GestureEvent[]) {
    if (m !== this.mode) {
      this.mode = m;
      out.push({ type: "mode", mode: m });
    }
  }
}
