/**
 * Pinch-hold to zoom.
 *
 *   1. Pinch thumb to index and HOLD (~0.4s). A quick pinch is a tap and
 *      belongs to the click detector; only a held one arms zoom.
 *   2. Open to a comfortable "C" and pause briefly. That gap becomes the
 *      reference, so the gesture works whatever your natural hand shape is.
 *   3. Spread wider to zoom in, close the gap to zoom out. Proportional, like
 *      pinch-zoom on a phone: twice the gap, roughly twice the zoom.
 *   4. Stop moving, or open your palm, and the zoom level is kept.
 *
 * Why not the reference site's "hold still 2s to lock": a fixed two-second
 * stillness gate is the step people fail, because landmark jitter alone keeps
 * resetting it. Here the only timed holds are short and the stillness test is
 * applied to a smoothed signal.
 *
 * DOM-free: callers decide what "zoom" means for their page.
 */
import { OneEuroFilter } from './filters/one-euro';

export interface ZoomConfig {
  /** Pinch ratio below which thumb and index count as touching. */
  closeAt: number;
  /** Ratio above which a pinch counts as released. */
  openAt: number;
  /** How long the pinch must be held to arm zoom, ms. Longer than a tap. */
  holdMs: number;
  /** The gap has to open at least this far before it can become the reference. */
  minAnchor: number;
  /** Stillness, in pinch-ratio units per second, below which the gap is "paused". */
  stillRate: number;
  /** Pause needed to set the reference gap, ms. */
  anchorMs: number;
  /** Pause after which a zoom in progress is committed and the mode exits, ms. */
  settleMs: number;
  /** Zoom = start * (gap / reference) ^ exponent. */
  exponent: number;
  min: number;
  max: number;
  /** Changes smaller than this are not reported, to avoid needless relayout. */
  epsilon: number;
  /** Gap ratios within this of 1 hold the starting level, so jitter does not creep it. */
  holdBand: number;
  /**
   * When zoom ends because the palm opens, roll back this far: the fingers
   * move as they let go, and that movement is not a zoom request.
   */
  releaseLookbackMs: number;
}

export const DEFAULT_ZOOM: ZoomConfig = {
  closeAt: 0.2,
  openAt: 0.3,
  // Must outlast the longest tap (450ms), or a slow double-tap arms zoom.
  holdMs: 600,
  minAnchor: 0.35,
  stillRate: 0.6,
  anchorMs: 250,
  settleMs: 1000,
  exponent: 1,
  // Below 100% so zoom out works from the start, not only after zooming in.
  min: 0.5,
  max: 2.5,
  epsilon: 0.004,
  holdBand: 0.08,
  releaseLookbackMs: 300,
};

export type ZoomPhase =
  /** Not zooming. */
  | 'off'
  /** Pinch closed, waiting to see whether it is a tap or a hold. */
  | 'holding'
  /** Held long enough. Waiting for the hand to open and settle on a reference gap. */
  | 'armed'
  /** Live: the gap drives the zoom level. */
  | 'zooming';

export interface ZoomState {
  phase: ZoomPhase;
  /** Current zoom level. */
  zoom: number;
  /** True on the frame the level changed enough to be worth applying. */
  changed: boolean;
  /** 0..1 progress through the current timed step, for UI feedback. */
  progress: number;
}

export class ZoomDetector {
  config: ZoomConfig;
  private phase: ZoomPhase = 'off';
  private zoom = 1;
  private reported = 1;
  private phaseAt = 0;
  private stillSince = 0;
  private startZoom = 1;
  private anchor = 0;
  private lastGap: number | null = null;
  private lastT: number | null = null;
  private gap: OneEuroFilter;
  private history: { t: number; zoom: number }[] = [];

  constructor(config: Partial<ZoomConfig> = {}) {
    this.config = { ...DEFAULT_ZOOM, ...config };
    this.gap = new OneEuroFilter(1.5, 2);
  }

  /** Current level, for callers that restore or display it. */
  get level() {
    return this.zoom;
  }

  /** True while zoom owns the hand: scroll, cursor and taps must stand down. */
  get busy() {
    return this.phase === 'armed' || this.phase === 'zooming';
  }

  /** Set the level from outside (a reset button, say). */
  setLevel(z: number) {
    this.zoom = clamp(z, this.config.min, this.config.max);
    this.reported = this.zoom;
  }

  /** Hand left the frame: abandon any gesture in progress, keep the level. */
  reset(): ZoomState {
    this.enter('off', 0);
    this.gap.reset();
    this.lastGap = null;
    this.lastT = null;
    return this.state(0);
  }

  update(pinch: number, palmOpen: boolean, t: number): ZoomState {
    const c = this.config;
    const gap = this.gap.filter(pinch, t);
    const rate =
      this.lastGap !== null && this.lastT !== null && t > this.lastT
        ? Math.abs(gap - this.lastGap) / ((t - this.lastT) / 1000)
        : 0;
    this.lastGap = gap;
    this.lastT = t;

    const still = rate < c.stillRate;
    if (!still) this.stillSince = t;

    // An open palm always means "rest" and ends whatever was in progress.
    if (palmOpen && this.phase !== 'off') {
      if (this.phase === 'zooming') this.rollBack(t);
      this.enter('off', t);
    }

    switch (this.phase) {
      case 'off':
        // Raw ratio, not the filtered one: a tap must be caught without lag.
        if (pinch < c.closeAt && !palmOpen) this.enter('holding', t);
        break;

      case 'holding':
        if (pinch > c.openAt) this.enter('off', t); // released early: it was a tap
        else if (t - this.phaseAt >= c.holdMs) {
          this.startZoom = this.zoom;
          this.enter('armed', t);
        }
        break;

      case 'armed':
        if (gap >= c.minAnchor && t - this.stillSince >= c.anchorMs) {
          this.anchor = gap;
          this.enter('zooming', t);
        }
        break;

      case 'zooming': {
        let ratio = Math.max(0.05, gap) / this.anchor;
        // Dead band around the reference, measured from its edge so the level
        // ramps from the start value instead of jumping.
        if (Math.abs(ratio - 1) <= c.holdBand) ratio = 1;
        else ratio = ratio > 1 ? ratio - c.holdBand : ratio + c.holdBand;
        this.zoom = clamp(this.startZoom * Math.pow(ratio, c.exponent), c.min, c.max);
        this.history.push({ t, zoom: this.zoom });
        while (this.history.length && this.history[0].t < t - 2000) this.history.shift();
        // Settled: the user has stopped adjusting. Keep the level, release the hand.
        if (t - this.stillSince >= c.settleMs && t - this.phaseAt >= c.settleMs) {
          this.enter('off', t);
        }
        break;
      }
    }

    return this.state(t);
  }

  /** Restore the level from just before the release began. */
  private rollBack(t: number) {
    const cutoff = t - this.config.releaseLookbackMs;
    for (let i = this.history.length - 1; i >= 0; i--) {
      if (this.history[i].t <= cutoff) {
        this.zoom = this.history[i].zoom;
        return;
      }
    }
    if (this.history.length) this.zoom = this.startZoom;
  }

  private enter(phase: ZoomPhase, t: number) {
    if (phase === 'zooming' || phase === 'off') this.history = [];
    this.phase = phase;
    this.phaseAt = t;
    this.stillSince = t;
  }

  private state(t: number): ZoomState {
    const c = this.config;
    let changed = false;
    if (Math.abs(this.zoom - this.reported) >= c.epsilon) {
      this.reported = this.zoom;
      changed = true;
    }
    const progress =
      this.phase === 'holding' ? clamp((t - this.phaseAt) / c.holdMs, 0, 1)
      : this.phase === 'armed' ? clamp((t - this.stillSince) / c.anchorMs, 0, 1)
      : 0;
    return { phase: this.phase, zoom: this.zoom, changed, progress };
  }
}

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}
