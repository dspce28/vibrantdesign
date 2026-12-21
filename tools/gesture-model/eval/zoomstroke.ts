// When a zoom-in and a zoom-out fire close together, can the strokes themselves say which was meant?
// For every recorded zoom: the events that fire and, for each, how fast the thumb-index gap was changing
// (palm sizes a second) and how sure the model was.
//   run.sh zoomstroke model=<json> [split=test] [v=1]
import { readFileSync } from 'node:fs';
import { manifest, load, CLASSES, ASPECT, FPS } from './data';
import type { Landmark } from '../../../src/gesture/types';
import { AirEngine } from '../../../src/gesture/air/engine';
import type { AirGesture } from '../../../src/gesture/air/decoder';

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const i = a.indexOf('='); return i < 0 ? [a, '1'] : [a.slice(0, i), a.slice(i + 1)]; }));
const model = JSON.parse(readFileSync(args.model, 'utf8'));
const STEP = 1000 / FPS;
const d = (a: Landmark, b: Landmark) => Math.hypot((a.x - b.x) * ASPECT, a.y - b.y);
const gapOf = (lm: Landmark[]) => d(lm[4], lm[8]) / Math.max(d(lm[0], lm[9]), 1.3 * d(lm[5], lm[17]), 1e-4);

type Row = { name: string; key: string; ev: { g: 'I' | 'O'; f: number; speed: number; level: number; gap: number }[]; gap0: number; gapEnd: number };
const rows: Row[] = [];
for (const v of manifest().filter((x) => x.split === (args.split ?? 'test'))) {
  const data = load(v);
  const gap = data.map((lm) => (lm ? gapOf(lm) : NaN));
  const eng = new AirEngine(model);
  const ev: { f: number; g: AirGesture; level: number }[] = [];
  const lvIn: number[] = [], lvOut: number[] = [];
  for (let i = 0; i < data.length; i++) {
    const out = eng.push(data[i], i * STEP, ASPECT);
    lvIn.push(eng.levels['zoom-in']); lvOut.push(eng.levels['zoom-out']);
    for (const e of out) ev.push({ f: Math.round(e.t / STEP), g: e.gesture, level: 0 });
  }
  // fastest change of the gap in the half second before an event, signed the way the event goes
  const speed = (f: number, sign: number) => {
    let best = 0;
    for (let t = Math.max(2, f - 14); t <= Math.min(gap.length - 1, f + 1); t++) {
      if (Number.isNaN(gap[t]) || Number.isNaN(gap[t - 2])) continue;
      best = Math.max(best, (sign * (gap[t] - gap[t - 2]) * FPS) / 2);
    }
    return best;
  };
  const peak = (a: number[], f: number) => Math.max(...a.slice(Math.max(0, f - 6), f + 4));
  const at = (f: number) => { for (let k = 0; k < 8; k++) { const x = gap[Math.min(gap.length - 1, Math.max(0, f + k))]; if (!Number.isNaN(x)) return x; } return NaN; };
  for (const [c, s, e] of v.segments) {
    const name = CLASSES[c];
    if (name !== 'ZIN' && name !== 'ZOT') continue;
    const inside = ev.filter((x) => x.f >= s - 6 && x.f <= e + 20 && (x.g === 'zoom-in' || x.g === 'zoom-out'));
    rows.push({
      name,
      key: inside.map((x) => (x.g === 'zoom-in' ? 'I' : 'O')).join('') || '-',
      ev: inside.map((x) => ({ g: x.g === 'zoom-in' ? 'I' : 'O', f: x.f - s, speed: speed(x.f, x.g === 'zoom-in' ? 1 : -1), level: peak(x.g === 'zoom-in' ? lvIn : lvOut, x.f), gap: at(x.f) })),
      gap0: at(Math.max(0, s - 3)),
      gapEnd: at(e + 12),
    });
  }
}
const f1 = (x: number) => x.toFixed(1);
const q = (a: number[], p: number) => (a.length ? [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] : NaN);
for (const name of ['ZIN', 'ZOT']) {
  const single = rows.filter((r) => r.name === name && r.ev.length === 1);
  console.log(`${name}: single events n=${single.length}: stroke speed median ${f1(q(single.map((r) => r.ev[0].speed), 0.5))} (10%: ${f1(q(single.map((r) => r.ev[0].speed), 0.1))}), gap before ${f1(q(single.map((r) => r.gap0), 0.5))}, gap after ${f1(q(single.map((r) => r.gapEnd), 0.5))}`);
}
console.log('pairs "zoom-in then zoom-out" (I speed, O speed, levels, gap before -> at I -> at O -> after):');
let okSpeed = 0, okLevel = 0, okEnd = 0, n = 0;
for (const r of rows.filter((x) => x.key === 'IO')) {
  const [a, b] = r.ev;
  const bySpeed = b.speed > a.speed ? 'ZOT' : 'ZIN';
  const byLevel = b.level > a.level ? 'ZOT' : 'ZIN';
  const byEnd = r.gapEnd < r.gap0 ? 'ZOT' : 'ZIN';
  n++; if (bySpeed === r.name) okSpeed++; if (byLevel === r.name) okLevel++; if (byEnd === r.name) okEnd++;
  if (args.v) console.log(`  ${r.name}  I ${f1(a.speed)} at ${a.f}  O ${f1(b.speed)} at ${b.f}  levels ${a.level.toFixed(2)}/${b.level.toFixed(2)}  gap ${f1(r.gap0)} -> ${f1(a.gap)} -> ${f1(b.gap)} -> ${f1(r.gapEnd)}  speed says ${bySpeed}`);
}
console.log(`pairs: ${n}; the faster stroke names the gesture in ${okSpeed}, the surer event in ${okLevel}, "ends more closed than it began = zoom out" in ${okEnd}`);
