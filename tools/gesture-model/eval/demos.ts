// Cuts the three how-to loops shown in the panel (a flick, a click, a zoom) out of the test recordings and
// writes src/gesture/air/demos.ts. Each stretch is replayed through the engine first: a loop that the reader
// itself does not recognise would teach the wrong movement.
//   run.sh demos model=<json> [out=<file.ts>]
import { readFileSync, writeFileSync } from 'node:fs';
import { manifest, load, ASPECT, FPS, REPO } from './data';
import { AirEngine } from '../../../src/gesture/air/engine';

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const i = a.indexOf('='); return i < 0 ? [a, '1'] : [a.slice(0, i), a.slice(i + 1)]; }));
const model = JSON.parse(readFileSync(args.model, 'utf8'));
const out = args.out ?? `${REPO}/src/gesture/air/demos.ts`;
const STEP = 1000 / FPS;

/** name in the site, recording, first and last frame shown, the gesture that must fire inside, what it shows */
const WANT: { name: string; video: string; from: number; to: number; expect: string; shows: string }[] = [
  { name: 'flick', video: '1CM42_30_R_#145', from: 1499, to: 1547, expect: 'flick-up', shows: 'the fingers flick up from a loose hand and come back' },
  { name: 'tap', video: '4CM11_18_R_#46', from: 278, to: 326, expect: 'tap', shows: 'the index finger shoots out of a loose hand and curls back' },
  { name: 'zoom', video: '1CM1_1_R_#217', from: 34, to: 66, expect: 'zoom-in', shows: 'thumb and index finger snap apart' },
];

const vids = manifest();
const b64 = (bytes: Uint8Array) => Buffer.from(bytes).toString('base64');
const parts: string[] = [];
for (const w of WANT) {
  const v = vids.find((x) => x.video === w.video);
  if (!v) throw new Error(`no recording ${w.video}`);
  if (v.split !== 'test') throw new Error(`${w.video} is a training recording`);
  const data = load(v);
  const clip = data.slice(w.from, w.to + 1);
  if (clip.some((f) => !f)) throw new Error(`${w.name}: a frame without a hand`);
  // replay with a lead-in, as the engine would meet it
  const eng = new AirEngine(model);
  const lead = Math.max(0, w.from - 60);
  const fired: { g: string; f: number }[] = [];
  let t = 0;
  for (let i = 0; i < 20; i++) eng.push(null, (t += STEP), ASPECT);
  for (let i = lead; i <= Math.min(data.length - 1, w.to + 20); i++) for (const e of eng.push(data[i], (t += STEP), ASPECT)) fired.push({ g: e.gesture, f: i });
  const inside = fired.filter((e) => e.f >= w.from && e.f <= w.to + 10);
  if (!inside.some((e) => e.g === w.expect)) throw new Error(`${w.name}: ${w.expect} does not fire in ${w.from}..${w.to} (fired: ${JSON.stringify(fired)})`);
  // the box the hand moves in, in units of the picture's height
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const f of clip) for (const p of f!) { x0 = Math.min(x0, p.x * ASPECT); x1 = Math.max(x1, p.x * ASPECT); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
  const bytes = new Uint8Array(clip.length * 42);
  clip.forEach((f, i) => f!.forEach((p, k) => {
    bytes[i * 42 + 2 * k] = Math.round(((p.x * ASPECT - x0) / (x1 - x0)) * 255);
    bytes[i * 42 + 2 * k + 1] = Math.round(((p.y - y0) / (y1 - y0)) * 255);
  }));
  const firesAt = inside.find((e) => e.g === w.expect)!.f - w.from;
  console.log(`  ${w.name}: ${clip.length} frames of ${w.video} ${w.from}..${w.to}, ${w.expect} fires at frame ${firesAt}; everything fired around it: ${fired.map((e) => `${e.g}@${e.f - w.from}`).join(' ')}`);
  parts.push(`  /** ${w.shows[0].toUpperCase()}${w.shows.slice(1)}. Recording ${w.video}, frames ${w.from} to ${w.to}; the reader fires at frame ${firesAt} of the loop. */\n  ${w.name}: {\n    fps: ${FPS},\n    aspect: ${((x1 - x0) / (y1 - y0)).toFixed(3)},\n    peak: ${firesAt},\n    points:\n      '${b64(bytes)}',\n  },`);
}
writeFileSync(out, `/**
 * Three short loops of recorded hands for the panel's how-to pictures: a flick, a click, a zoom.
 *
 * Each is a stretch of a test recording of the IPN Hand dataset (CC BY 4.0, see docs/gesture-model.md)
 * on which the gesture reader fires, so the picture shows a movement the reader knows.
 *
 * Made by tools/gesture-model/eval/demos.ts. Do not edit by hand.
 */
export interface Demo {
  /** Frames a second. */
  fps: number;
  /** The box the hand moves in: width over height. */
  aspect: number;
  /** The frame on which the reader recognises the gesture. */
  peak: number;
  /** frames x 21 landmarks x (x, y), one byte each, 0..255 across the box, base64. Camera view, not mirrored. */
  points: string;
}

export const DEMOS = {
${parts.join('\n')}
} satisfies Record<string, Demo>;
`);
console.log(`wrote ${out}`);
