// What does a recorded "click" look like, and which kinds does the reader see?
// For every click in the recordings: how far the clicking finger is stretched out before, during and after
// (fingertip to knuckle, in palm sizes), and whether a tap fired.
//   pop: the finger was curled, shoots out, (mostly) curls again
//   dip: the finger was out, bends, comes back out          <- what "tap the air" suggests to most people
//   run.sh taptypes model=<json> [split=test] [v=1]
import { readFileSync } from 'node:fs';
import { manifest, load, CLASSES, ASPECT, FPS } from './data';
import type { Landmark } from '../../../src/gesture/types';
import { AirEngine } from '../../../src/gesture/air/engine';

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const i = a.indexOf('='); return i < 0 ? [a, '1'] : [a.slice(0, i), a.slice(i + 1)]; }));
const model = JSON.parse(readFileSync(args.model, 'utf8'));
const STEP = 1000 / FPS;
const TAPS = ['C1F', 'C2F', '2C1', '2C2'];
const ext = (lm: Landmark[] | null, tip: number, mcp: number) => {
  if (!lm) return NaN;
  const P = lm.map((p) => [p.x * ASPECT, p.y]);
  const d = (a: number, b: number) => Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]);
  return d(tip, mcp) / Math.max(d(0, 9), 1.3 * d(5, 17), 1e-4);
};
const med = (a: number[]) => { const b = a.filter((x) => !Number.isNaN(x)).sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : NaN; };
type Row = { cls: string; pre: number; lo: number; hi: number; post: number; hit: boolean; kind: string; video: string; s: number };
const rows: Row[] = [];
for (const v of manifest().filter((x) => x.split === (args.split ?? 'test'))) {
  const data = load(v);
  const eng = new AirEngine(model);
  const taps: number[] = [];
  for (let i = 0; i < data.length; i++) for (const e of eng.push(data[i], i * STEP, ASPECT)) if (e.gesture === 'tap') taps.push(Math.round(e.t / STEP));
  for (const [c, s, e] of v.segments) {
    const cls = CLASSES[c];
    if (!TAPS.includes(cls)) continue;
    const x = (i: number) => (i >= 0 && i < data.length ? ext(data[i], 8, 5) : NaN);
    const pre = med(Array.from({ length: 10 }, (_, k) => x(s - 12 + k)));
    const post = med(Array.from({ length: 10 }, (_, k) => x(e + 3 + k)));
    const inside = Array.from({ length: e - s + 1 }, (_, k) => x(s + k)).filter((q) => !Number.isNaN(q));
    const lo = inside.length ? Math.min(...inside) : NaN, hi = inside.length ? Math.max(...inside) : NaN;
    const kind = Number.isNaN(pre) || !inside.length ? 'unseen before'
      : pre < 0.6 && hi - pre >= 0.3 ? 'pop'
      : pre >= 0.6 && pre - lo >= 0.25 ? 'dip'
      : pre >= 0.6 && hi - pre >= 0.25 ? 'stretch'
      : 'hardly moves';
    rows.push({ cls, pre, lo, hi, post, hit: taps.some((f) => f >= s - 6 && f <= e + 20), kind, video: v.video, s });
  }
}
const pc = (a: number, n: number) => `${((100 * a) / Math.max(1, n)).toFixed(0).padStart(3)}%`;
console.log(`${rows.length} recorded clicks`);
for (const group of [TAPS, ['C1F'], ['C2F'], ['2C1'], ['2C2']]) {
  const rs = rows.filter((r) => group.includes(r.cls));
  console.log(group.length > 1 ? 'all clicks' : group[0]);
  for (const kind of ['pop', 'dip', 'stretch', 'hardly moves', 'unseen before']) {
    const k = rs.filter((r) => r.kind === kind);
    if (!k.length) continue;
    console.log(`  ${kind.padEnd(14)} n=${String(k.length).padStart(3)} (${pc(k.length, rs.length)} of them)  tap fired ${pc(k.filter((r) => r.hit).length, k.length)}   finger before ${med(k.map((r) => r.pre)).toFixed(2)}, least ${med(k.map((r) => r.lo)).toFixed(2)}, most ${med(k.map((r) => r.hi)).toFixed(2)}, after ${med(k.map((r) => r.post)).toFixed(2)}`);
  }
}
if (args.v) for (const r of rows) console.log(`${r.video} ${r.cls} s=${r.s} ${r.kind} pre ${r.pre.toFixed(2)} lo ${r.lo.toFixed(2)} hi ${r.hi.toFixed(2)} post ${r.post.toFixed(2)} ${r.hit ? 'HIT' : 'miss'}`);
