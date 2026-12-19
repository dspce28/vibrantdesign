/**
 * Hand tracker frames in, gestures out.
 *
 *   tracker frames (whatever rate the device manages)
 *     -> a steady 30 Hz stream            features.ts  GridResampler
 *     -> 46 numbers per frame             features.ts  FeatureExtractor
 *     -> "what is the hand doing now"     model.ts     AirModel
 *     -> things that happen once          decoder.ts   Decoder
 *
 * No DOM in here: it runs the same in the page, in a worker or in a test.
 */
import type { Landmark } from '../types';
import { Decoder, type AirGesture, type DecoderRules } from './decoder';
import { FeatureExtractor, GridResampler } from './features';
import { AirModel, type AirModelData } from './model';

export interface AirEvent {
  gesture: AirGesture;
  /** Time of the frame it fired on, on the tracker's clock (ms). */
  t: number;
}

export class AirEngine {
  private readonly resampler = new GridResampler();
  private readonly features = new FeatureExtractor();
  private readonly model: AirModel;
  private readonly decoder: Decoder;
  private readonly lastPose = new Float32Array(42);
  private hasPose = false;
  /**
   * How fast the hand is changing shape: the quickest landmark's speed relative to the knuckles,
   * in palm sizes a second. Zero for a hand that only travels; high while a finger taps or flicks.
   */
  shapeSpeed = 0;

  constructor(data: AirModelData, rules?: DecoderRules) {
    this.model = new AirModel(data);
    this.decoder = new Decoder(this.model.classes, rules);
  }

  /** How strongly the model sees each gesture right now, 0..1. */
  get levels(): Readonly<Record<AirGesture, number>> {
    return this.decoder.levels;
  }

  reset() {
    this.resampler.reset();
    this.features.reset();
    this.model.reset();
    this.decoder.reset();
    this.hasPose = false;
    this.shapeSpeed = 0;
  }

  /**
   * Feed one tracker frame: 21 landmarks in raw camera coordinates (0..1), or null for "no hand".
   * `t` is when the picture was taken (ms), `aspect` the camera picture's width over height.
   * Returns the gestures that completed with this frame, almost always none.
   */
  push(landmarks: Landmark[] | null, t: number, aspect: number): AirEvent[] {
    let events: AirEvent[] | null = null;
    for (const g of this.resampler.push(landmarks, t)) {
      const x = this.features.next(g.frame, aspect);
      if (g.frame) {
        if (this.hasPose) {
          let most = 0;
          for (let i = 0; i < 42; i += 2) {
            const d = Math.hypot(x[i] - this.lastPose[i], x[i + 1] - this.lastPose[i + 1]);
            if (d > most) most = d;
          }
          this.shapeSpeed = most * 30;
        }
        this.lastPose.set(x.subarray(0, 42));
        this.hasPose = true;
      } else {
        this.hasPose = false;
        this.shapeSpeed = 0;
      }
      for (const gesture of this.decoder.update(this.model.step(x), g.frame !== null)) {
        (events ??= []).push({ gesture, t: g.t });
      }
    }
    return events ?? NONE;
  }
}

const NONE: AirEvent[] = [];
