/**
 * Turns the model's frame-by-frame opinion into things that happen once.
 *
 * The model says, thirty times a second, how sure it is that a flick, a tap or
 * a zoom is happening right now. A gesture "fires" when that has stayed above a
 * threshold for a couple of frames, and can fire again only after the model has
 * let go of it -- so one flick is one scroll, however long the hand lingers.
 *
 * Two more guards, both learned from watching real hands:
 *  - a gesture can hold others back for a moment (a finger flicking must not
 *    also count as a tap);
 *  - nothing fires in the first instants after a hand comes into view (a hand
 *    being raised looks a lot like a flick up).
 */

export type AirGesture = 'flick-up' | 'flick-down' | 'tap' | 'zoom-in' | 'zoom-out';

export const AIR_GESTURES: AirGesture[] = ['flick-up', 'flick-down', 'tap', 'zoom-in', 'zoom-out'];

export interface GestureRule {
  /** Model classes that count as this gesture. */
  classes: string[];
  /** Fires when their summed probability has been at least `on` for `hold` frames in a row... */
  on: number;
  hold: number;
  /** ...and can fire again once it has fallen below `off`. */
  off: number;
  /** Frames after firing in which it stays silent whatever the model says. */
  quiet: number;
  /** After it fires, these gestures are held back for this many frames. */
  blocks: Partial<Record<AirGesture, number>>;
}

export type DecoderRules = Record<AirGesture, GestureRule>;

/**
 * Frames are 1/30 s. The numbers were chosen on recordings of people the model never trained on,
 * by what ends up happening on screen: the page moving once, the right way.
 *
 * A flick does not hold back the opposite flick, nor a zoom the opposite zoom. The model was taught
 * that the hand coming back is not a gesture; holding the opposite back on top of that only lost
 * real ones. So a quick move counts and a slow return does not, the same for scrolling and zooming.
 */
export const DEFAULT_RULES: DecoderRules = {
  'flick-up': {
    classes: ['TUP'],
    on: 0.5,
    hold: 2,
    off: 0.3,
    quiet: 8,
    blocks: { tap: 12, 'zoom-in': 12, 'zoom-out': 12 },
  },
  'flick-down': {
    classes: ['TDN'],
    on: 0.5,
    hold: 2,
    off: 0.3,
    quiet: 8,
    blocks: { tap: 12, 'zoom-in': 12, 'zoom-out': 12 },
  },
  tap: {
    classes: ['C1F', 'C2F', '2C1', '2C2'],
    on: 0.5,
    hold: 2,
    off: 0.3,
    quiet: 18,
    blocks: { 'flick-up': 6, 'flick-down': 6, 'zoom-in': 12, 'zoom-out': 12 },
  },
  'zoom-in': {
    classes: ['ZIN'],
    on: 0.55,
    hold: 2,
    off: 0.3,
    quiet: 10,
    blocks: { tap: 15 },
  },
  'zoom-out': {
    classes: ['ZOT'],
    on: 0.55,
    hold: 2,
    off: 0.3,
    quiet: 10,
    blocks: { tap: 15 },
  },
};

/** A hand counts as newly arrived after this many frames without one. */
const AWAY = 12;
/** Frames after arriving in which nothing fires. */
const SETTLE = 4;

interface State {
  idx: number[];
  armed: boolean;
  run: number;
  blockedUntil: number;
}

export class Decoder {
  /** How strongly the model sees each gesture right now, 0..1. For on-screen feedback. */
  readonly levels: Record<AirGesture, number> = {
    'flick-up': 0,
    'flick-down': 0,
    tap: 0,
    'zoom-in': 0,
    'zoom-out': 0,
  };
  private readonly state = {} as Record<AirGesture, State>;
  private frame = 0;
  private absent = AWAY + 1;
  private settle = 0;

  constructor(
    classes: string[],
    private readonly rules: DecoderRules = DEFAULT_RULES
  ) {
    for (const g of AIR_GESTURES) {
      const idx = rules[g].classes.map((c) => classes.indexOf(c));
      if (idx.some((i) => i < 0)) throw new Error(`gesture model has no class for ${g}`);
      this.state[g] = { idx, armed: true, run: 0, blockedUntil: 0 };
    }
  }

  reset() {
    this.frame = 0;
    this.absent = AWAY + 1;
    this.settle = 0;
    for (const g of AIR_GESTURES) {
      const s = this.state[g];
      s.armed = true;
      s.run = 0;
      s.blockedUntil = 0;
      this.levels[g] = 0;
    }
  }

  /** One frame of class probabilities in; the gestures that fired on it out (almost always none). */
  update(probs: Float32Array, present: boolean): AirGesture[] {
    this.frame++;
    if (present) {
      if (this.absent > AWAY) this.settle = SETTLE;
      else if (this.settle > 0) this.settle--;
      this.absent = 0;
    } else this.absent++;

    let fired: AirGesture[] | null = null;
    for (const g of AIR_GESTURES) {
      const s = this.state[g];
      const r = this.rules[g];
      let q = 0;
      for (const i of s.idx) q += probs[i];
      this.levels[g] = q;
      if (!s.armed) {
        if (q < r.off) s.armed = true;
        continue;
      }
      if (q < r.on) {
        s.run = 0;
        continue;
      }
      if (this.frame < s.blockedUntil || this.settle > 0) {
        // Seen, but not allowed to count. It must be let go of before it can count again,
        // or it would fire late, the moment the hold-back ends.
        s.armed = false;
        s.run = 0;
        continue;
      }
      if (++s.run < r.hold) continue;
      s.armed = false;
      s.run = 0;
      s.blockedUntil = this.frame + r.quiet;
      (fired ??= []).push(g);
    }
    if (fired) {
      for (const g of fired) {
        const blocks = this.rules[g].blocks;
        for (const other of AIR_GESTURES) {
          const n = blocks[other];
          if (n) this.state[other].blockedUntil = Math.max(this.state[other].blockedUntil, this.frame + n);
        }
      }
    }
    return fired ?? NONE;
  }
}

const NONE: AirGesture[] = [];
