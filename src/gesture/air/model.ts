/**
 * The gesture model: a small stack of causal, dilated 1-D convolutions that
 * reads the hand's last two seconds and says, thirty times a second, which
 * gesture (if any) is under way.
 *
 * It was trained on IPN Hand (Benitez-Garcia et al., ICPR 2020; landmarks from
 * IPN HandS, 2025; CC BY 4.0): 200 webcam recordings of 50 people doing the
 * gestures of a touch-free screen, tracked with the same MediaPipe hand model
 * this page runs. About 65 thousand weights, a fraction of a millisecond a frame.
 *
 * This file only runs it. One frame in, class probabilities out; the layers
 * remember their own recent outputs, so nothing is computed twice.
 */

export interface AirModelData {
  /** Channels in every layer. */
  H: number;
  /** Dilation of each block. A block looks at its input now, `d` and `2d` frames ago. */
  DIL: number[];
  /** Inputs per frame. */
  F: number;
  /** Output classes. */
  C: number;
  classes: string[];
  /** Every weight as little-endian float32, base64: w_in[F][H], b_in[H], then per block w[3][H][H], b[H], then w_out[H][C], b_out[C]. */
  weights: string;
  /** Further models of the same kind, trained separately. Their opinions are averaged with this one's. */
  also?: AirModelData[];
}

function decode(b64: string): Float32Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Float32Array(bytes.buffer);
}

interface Block {
  d: number;
  /** [3][H][H] flattened: tap (oldest first), then input channel, then output channel. */
  w: Float32Array;
  b: Float32Array;
  /** The block's last 2d inputs, a ring of rows. */
  ring: Float32Array;
  at: number;
}

export class AirModel {
  readonly classes: string[];
  private readonly H: number;
  private readonly F: number;
  private readonly C: number;
  private readonly wIn: Float32Array;
  private readonly bIn: Float32Array;
  private readonly wOut: Float32Array;
  private readonly bOut: Float32Array;
  private readonly blocks: Block[] = [];
  private readonly h: Float32Array;
  private readonly y: Float32Array;
  private readonly also: AirModel[];
  readonly probs: Float32Array;

  constructor(data: AirModelData) {
    const { H, F, C, DIL } = data;
    this.H = H;
    this.F = F;
    this.C = C;
    this.classes = data.classes;
    const w = decode(data.weights);
    let o = 0;
    const take = (n: number) => {
      const a = w.subarray(o, o + n);
      o += n;
      return a;
    };
    this.wIn = take(F * H);
    this.bIn = take(H);
    for (const d of DIL) this.blocks.push({ d, w: take(3 * H * H), b: take(H), ring: new Float32Array(2 * d * H), at: 0 });
    this.wOut = take(H * C);
    this.bOut = take(C);
    if (o !== w.length) throw new Error('gesture model: unexpected size');
    this.h = new Float32Array(H);
    this.y = new Float32Array(H);
    this.probs = new Float32Array(C);
    this.also = (data.also ?? []).map((d) => {
      if (d.F !== F || d.classes.join() !== data.classes.join()) throw new Error('gesture model: mismatched parts');
      return new AirModel({ ...d, also: undefined });
    });
  }

  reset() {
    for (const b of this.blocks) {
      b.ring.fill(0);
      b.at = 0;
    }
    for (const m of this.also) m.reset();
  }

  /** One frame of inputs in, class probabilities out (the same array every call). */
  step(x: Float32Array): Float32Array {
    const { H, F, C, h, y } = this;
    // input layer
    for (let j = 0; j < H; j++) h[j] = this.bIn[j];
    for (let i = 0; i < F; i++) {
      const xi = x[i];
      if (xi === 0) continue;
      const row = i * H;
      for (let j = 0; j < H; j++) h[j] += xi * this.wIn[row + j];
    }
    for (let j = 0; j < H; j++) if (h[j] < 0) h[j] = 0;

    for (const blk of this.blocks) {
      const { d, w, b, ring } = blk;
      const n = 2 * d;
      // ring[at] holds the input from 2d frames ago; the one from d frames ago sits d rows on
      const old = blk.at * H;
      const mid = ((blk.at + d) % n) * H;
      for (let j = 0; j < H; j++) y[j] = b[j];
      for (let i = 0; i < H; i++) {
        const a0 = ring[old + i];
        const a1 = ring[mid + i];
        const a2 = h[i];
        const r0 = i * H;
        const r1 = H * H + r0;
        const r2 = 2 * H * H + r0;
        if (a0 !== 0) for (let j = 0; j < H; j++) y[j] += a0 * w[r0 + j];
        if (a1 !== 0) for (let j = 0; j < H; j++) y[j] += a1 * w[r1 + j];
        if (a2 !== 0) for (let j = 0; j < H; j++) y[j] += a2 * w[r2 + j];
      }
      // remember this input, then add the block's output on top of it
      for (let i = 0; i < H; i++) ring[old + i] = h[i];
      blk.at = (blk.at + 1) % n;
      for (let j = 0; j < H; j++) if (y[j] > 0) h[j] += y[j];
    }

    // output layer + softmax
    const p = this.probs;
    let max = -Infinity;
    for (let c = 0; c < C; c++) {
      let s = this.bOut[c];
      for (let i = 0; i < H; i++) s += h[i] * this.wOut[i * C + c];
      p[c] = s;
      if (s > max) max = s;
    }
    let sum = 0;
    for (let c = 0; c < C; c++) {
      p[c] = Math.exp(p[c] - max);
      sum += p[c];
    }
    for (let c = 0; c < C; c++) p[c] /= sum;
    if (this.also.length) {
      for (const m of this.also) {
        const q = m.step(x);
        for (let c = 0; c < C; c++) p[c] += q[c];
      }
      const n = this.also.length + 1;
      for (let c = 0; c < C; c++) p[c] /= n;
    }
    return p;
  }
}
