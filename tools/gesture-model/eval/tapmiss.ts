// Why are some recorded taps missed? For every single tap in the test set: was the hand tracked, how sure was the model, what did it think instead.
import { readFileSync } from 'node:fs';
import { manifest, load, CLASSES, ASPECT, FPS } from './data';
import { AirEngine } from '../../../src/gesture/air/engine';
import { AirModel } from '../../../src/gesture/air/model';
import { FeatureExtractor, GridResampler } from '../../../src/gesture/air/features';
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const i = a.indexOf('='); return i < 0 ? [a, '1'] : [a.slice(0, i), a.slice(i + 1)]; }));
const parts = args.model.split(',').map((f: string) => JSON.parse(readFileSync(f, 'utf8')));
const model = parts.length > 1 ? { ...parts[0], also: parts.slice(1) } : parts[0];
const STEP = 1000 / FPS;
const rows: { hit: boolean; s: string }[] = [];
for (const v of manifest().filter((x) => x.split === 'test')) {
  const data = load(v);
  const eng = new AirEngine(model);
  const m = new AirModel(model), fe = new FeatureExtractor(), rs = new GridResampler();
  const tap = new Float32Array(data.length), fires: number[] = [];
  const all: { f: number; g: string }[] = [];
  const top: string[] = [];
  const tipY = new Float32Array(data.length);
  for (let i = 0; i < data.length; i++) {
    const lm = data[i];
    for (const e of eng.push(lm, i * STEP, ASPECT)) { all.push({ f: i, g: e.gesture }); if (e.gesture === 'tap') fires.push(i); }
    tap[i] = eng.levels.tap;
    for (const g of rs.push(lm, i * STEP)) {
      const p = m.step(fe.next(g.frame, ASPECT));
      let b = 1;
      for (let c = 1; c < p.length; c++) if (p[c] > p[b]) b = c;
      top[i] = `${m.classes[b]}:${p[b].toFixed(2)}`;
    }
    if (lm) {
      const size = Math.max(Math.hypot((lm[0].x - lm[9].x) * ASPECT, lm[0].y - lm[9].y), 1e-4);
      const ky = (lm[5].y + lm[9].y + lm[13].y + lm[17].y) / 4;
      tipY[i] = (lm[8].y - ky) / size;
    } else tipY[i] = NaN;
  }
  for (const [c, s, e] of v.segments) {
    const cn = CLASSES[c];
    if (cn !== 'C1F' && cn !== 'C2F') continue;
    const hit = fires.some((f) => f >= s - 6 && f <= e + 20);
    let present = 0, mx = 0, at = s, lo = Infinity, hi = -Infinity;
    for (let i = s; i <= e; i++) { if (data[i]) present++; if (!Number.isNaN(tipY[i])) { lo = Math.min(lo, tipY[i]); hi = Math.max(hi, tipY[i]); } }
    for (let i = Math.max(0, s - 6); i <= Math.min(data.length - 1, e + 20); i++) if (tap[i] > mx) { mx = tap[i]; at = i; }
    rows.push({ hit, s: `${cn} ${hit ? 'hit ' : 'MISS'} len ${String(e - s + 1).padStart(3)} tracked ${((100 * present) / (e - s + 1)).toFixed(0).padStart(3)}%  fingertip travel ${(hi - lo).toFixed(2)} palms  best tap level ${mx.toFixed(2)}  model's top non-none there: ${top[at] ?? '?'}  best at ${at - s}  levels from s-70: ${Array.from(tap.subarray(Math.max(0, s - 70), Math.min(tap.length, e + 21))).map((x) => Math.round(x * 9)).join('')}  tracked: ${data.slice(Math.max(0, s - 70), e + 21).map((x) => (x ? '1' : '0')).join('')}  nearby: ${all.filter((x) => x.f >= s - 45 && x.f <= e + 30).map((x) => `${x.g}@${x.f - s}`).join(' ') || '-'}` });
  }
}
const miss = rows.filter((r) => !r.hit), hit = rows.filter((r) => r.hit);
const med = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const num = (r: { s: string }, re: RegExp) => Number(re.exec(r.s)![1]);
console.log(`single taps: ${hit.length} hit, ${miss.length} missed`);
for (const [n, g] of [['hit', hit], ['missed', miss]] as [string, typeof rows][])
  console.log(`  ${n}: median length ${med(g.map((r) => num(r, /len\s+(\d+)/)))} f, tracked ${med(g.map((r) => num(r, /tracked\s+(\d+)/)))}%, fingertip travel ${med(g.map((r) => num(r, /travel ([\d.]+)/))).toFixed(2)} palms, best level ${med(g.map((r) => num(r, /level ([\d.]+)/))).toFixed(2)}`);
console.log(miss.filter((r) => /level 1\.00/.test(r.s)).map((r) => r.s).join('\n'));
