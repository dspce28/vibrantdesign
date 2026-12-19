import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Landmark } from '../../../src/gesture/types';

/** The dataset and everything made from it (see ../train/paths.py). run.sh starts these scripts in this folder. */
export const WORK = resolve(process.env.GESTURE_WORK ?? '../work');
export const BIN = `${WORK}/bin`;
export const SERIES = `${WORK}/series`;
/** The repository's top folder. */
export const REPO = resolve('../../..');
export const CLASSES = ['NOG', 'P1F', 'P2F', 'C1F', 'C2F', 'TUP', 'TDN', 'TLT', 'TRT', 'OP2', '2C1', '2C2', 'ZIN', 'ZOT', 'GRB'];
export const ASPECT = 640 / 480;
export const FPS = 30;

export interface Video {
  video: string;
  split: string;
  frames: number;
  segments: [number, number, number][];
}

export function manifest(): Video[] {
  return JSON.parse(readFileSync(`${BIN}/manifest.json`, 'utf8'));
}

/** frames[i] = 21 landmarks in raw normalised camera coordinates, or null */
export function load(v: Video): (Landmark[] | null)[] {
  const buf = readFileSync(`${BIN}/${v.video}.f32`);
  const f = new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
  const out: (Landmark[] | null)[] = [];
  for (let i = 0; i < v.frames; i++) {
    const o = i * 63;
    if (Number.isNaN(f[o])) {
      out.push(null);
      continue;
    }
    const lm: Landmark[] = [];
    for (let k = 0; k < 21; k++) lm.push({ x: f[o + k * 3], y: f[o + k * 3 + 1], z: f[o + k * 3 + 2] });
    out.push(lm);
  }
  return out;
}

/** class index at each frame */
export function labels(v: Video): Int8Array {
  const l = new Int8Array(v.frames);
  for (const [c, s, e] of v.segments) for (let i = s; i <= e && i < v.frames; i++) l[i] = c;
  return l;
}
