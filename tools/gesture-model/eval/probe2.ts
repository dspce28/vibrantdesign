// 1) how fast does a resting hand's shape appear to change (tracker noise)?  2) does a clip behave the same after a pause / with uneven timing?
import { readFileSync } from 'node:fs';
import { manifest, load, ASPECT, FPS, REPO } from './data';
import type { Landmark } from '../../../src/gesture/types';
import { AirEngine } from '../../../src/gesture/air/engine';
import { HandPointer } from '../../../src/gesture/air/pointer';
const model = JSON.parse(readFileSync(`${REPO}/public/models/air-gestures.json`, 'utf8'));
const STEP = 1000 / FPS;
const q = (a: number[], p: number) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))];
const rest: number[] = [], sizes: number[] = [];
let n = 0;
for (const v of manifest().filter((x) => x.split === 'test').slice(0, 20)) {
  const data = load(v);
  const eng = new AirEngine(model);
  const ptr = new HandPointer({ shapeFast: Infinity });
  let calm = 0;
  for (let i = 0; i < data.length; i++) {
    const lm = data[i];
    eng.push(lm, i * STEP, ASPECT);
    if (!lm) { ptr.release(); calm = 0; continue; }
    ptr.update(lm, i * STEP, ASPECT, 1440, 900, eng.shapeSpeed);
    calm = ptr.speed < 0.4 ? calm + 1 : 0;
    if (calm > 10) { rest.push(eng.shapeSpeed); n++; sizes.push(Math.hypot((lm[0].x - lm[9].x) * ASPECT, lm[0].y - lm[9].y)); }
  }
}
console.log(`resting hand (${n} frames): shape speed median ${q(rest, 0.5).toFixed(2)}, 90% ${q(rest, 0.9).toFixed(2)}, 99% ${q(rest, 0.99).toFixed(2)} palm sizes/s; above 2: ${((100 * rest.filter((x) => x > 2).length) / n).toFixed(1)}%, above 3: ${((100 * rest.filter((x) => x > 3).length) / n).toFixed(1)}%; palm size median ${q(sizes, 0.5).toFixed(3)} of the picture height (10%: ${q(sizes, 0.1).toFixed(3)})`);

const unpack = (f: number[] | null): Landmark[] | null => (f ? Array.from({ length: 21 }, (_, k) => ({ x: f[2 * k], y: f[2 * k + 1], z: 0 })) : null);
for (const name of process.argv.slice(2)) {
  const c = JSON.parse(readFileSync(`${REPO}/tools/gesture-model/browser-test/clips/${name}.json`, 'utf8'));
  const frames: (Landmark[] | null)[] = c.frames.map(unpack);
  const run = (lead: number, jitter: number, seed: number) => {
    let s = seed;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const eng = new AirEngine(model);
    const ev: string[] = [];
    let t = 0;
    for (let i = 0; i < lead; i++) { for (const e of eng.push(null, t, ASPECT)) ev.push(e.gesture); t += STEP; }
    t += lead ? 1700 : 0;
    frames.forEach((lm, i) => { const tt = t + i * STEP + (rnd() * 2 - 1) * jitter; for (const e of eng.push(lm, tt, ASPECT)) ev.push(`${e.gesture}@${i}`); });
    return ev.join(' ') || '-';
  };
  console.log(`${name}: clean [${run(0, 0, 1)}]  after a pause [${run(20, 0, 1)}]  uneven timing ±8ms [${[1, 2, 3, 4, 5, 6].map((k) => run(20, 8, k)).join(' | ')}]  ±15ms [${[1, 2, 3, 4, 5, 6].map((k) => run(20, 15, k)).join(' | ')}]`);
}
