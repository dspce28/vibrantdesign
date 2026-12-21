// What does the hand do after a flick? How far it is thrown, when it stops, and whether it comes back to where it was.
//   run.sh flickrest model=<json> [split=test]
import { readFileSync } from 'node:fs';
import { manifest, load, CLASSES, ASPECT, FPS } from './data';
import { AirEngine } from '../../../src/gesture/air/engine';

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const i = a.indexOf('='); return i < 0 ? [a, '1'] : [a.slice(0, i), a.slice(i + 1)]; }));
const parts = args.model.split(',').map((f: string) => JSON.parse(readFileSync(f, 'utf8')));
const model = parts.length > 1 ? { ...parts[0], also: parts.slice(1) } : parts[0];
const STEP = 1000 / FPS;
const vids = manifest().filter((v) => (args.split ?? 'test') === 'all' || v.split === (args.split ?? 'test'));
const q = (a: number[], p: number) => (a.length ? [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] : NaN);
const pct = (n: number, d: number) => `${((100 * n) / Math.max(1, d)).toFixed(0)}%`;

interface Row { g: string; dFire: number; dMax: number; apexMs: number; backMs: number; at: number[]; stillMs: number; stillAt: number; next: string[] }
const rows: Row[] = [];
for (const v of vids) {
  const data = load(v);
  const eng = new AirEngine(model);
  const hx = new Float32Array(data.length), hy = new Float32Array(data.length), sz = new Float32Array(data.length);
  const ok = new Uint8Array(data.length);
  const fires: { f: number; g: string }[] = [];
  for (let i = 0; i < data.length; i++) {
    const lm = data[i];
    for (const e of eng.push(lm, i * STEP, ASPECT)) fires.push({ f: i, g: e.gesture });
    if (!lm) continue;
    ok[i] = 1;
    hx[i] = (1 - (lm[5].x + lm[9].x + lm[13].x + lm[17].x) / 4) * ASPECT;
    hy[i] = (lm[5].y + lm[9].y + lm[13].y + lm[17].y) / 4;
    const long = Math.hypot((lm[0].x - lm[9].x) * ASPECT, lm[0].y - lm[9].y);
    const wide = Math.hypot((lm[5].x - lm[17].x) * ASPECT, lm[5].y - lm[17].y);
    sz[i] = Math.max(long, 1.3 * wide, 1e-4);
  }
  for (const [c, s, e] of v.segments) {
    const cn = CLASSES[c];
    const want = cn === 'TUP' ? 'flick-up' : cn === 'TDN' ? 'flick-down' : null;
    if (!want) continue;
    const f = fires.find((x) => x.g === want && x.f >= s - 4 && x.f <= e + 10);
    if (!f) continue;
    // home: where the hand was just before the gesture began
    let ax = 0, ay = 0, as = 0, n = 0;
    for (let k = Math.max(0, s - 6); k < s; k++) if (ok[k]) { ax += hx[k]; ay += hy[k]; as += sz[k]; n++; }
    if (n < 3) continue;
    ax /= n; ay /= n; as /= n;
    const d = (i: number) => (i < data.length && ok[i] ? Math.hypot(hx[i] - ax, hy[i] - ay) / as : NaN);
    const dFire = d(f.f);
    if (Number.isNaN(dFire)) continue;
    let dMax = 0, apex = f.f;
    for (let k = s; k <= f.f + 30 && k < data.length; k++) { const x = d(k); if (x > dMax) { dMax = x; apex = k; } }
    // back home: within 0.3 palm sizes of where it was, after the apex
    let back = -1;
    for (let k = apex; k <= f.f + 120 && k < data.length; k++) { if (!ok[k]) break; if (d(k) < 0.3) { back = k; break; } }
    // still: stays within 0.08 palm sizes for 150 ms, looked for from 450 ms after the flick was recognised
    let still = -1, anchor = -1;
    for (let k = f.f + 1; k <= f.f + 120 && k < data.length; k++) {
      if (!ok[k]) { anchor = -1; continue; }
      if (anchor < 0 || Math.hypot(hx[k] - hx[anchor], hy[k] - hy[anchor]) > 0.08 * as) anchor = k;
      if (k >= f.f + 14 && (k - anchor) * STEP >= 150) { still = k; break; }
    }
    const next: string[] = [];
    for (const [c2, s2, e2] of v.segments) if (e2 > f.f && s2 < f.f + 90 && s2 > s) next.push(`${CLASSES[c2]}@${((s2 - f.f) * STEP / 1000).toFixed(1)}`);
    rows.push({ g: want, dFire, dMax, apexMs: (apex - f.f) * STEP, backMs: back < 0 ? Infinity : (back - f.f) * STEP, at: [15, 30, 45, 60, 90].map((k) => d(f.f + k)), stillMs: still < 0 ? Infinity : (still - f.f) * STEP, stillAt: still < 0 ? NaN : d(still), next });
  }
}
for (const g of ['flick-up', 'flick-down']) {
  const r = rows.filter((x) => x.g === g);
  console.log(`${g}: ${r.length} recognised flicks; distances in palm sizes from where the hand was before the gesture`);
  console.log(`  when recognised            median ${q(r.map((x) => x.dFire), 0.5).toFixed(2)}   75% ${q(r.map((x) => x.dFire), 0.75).toFixed(2)}   90% ${q(r.map((x) => x.dFire), 0.9).toFixed(2)}`);
  console.log(`  furthest                   median ${q(r.map((x) => x.dMax), 0.5).toFixed(2)}   75% ${q(r.map((x) => x.dMax), 0.75).toFixed(2)}   90% ${q(r.map((x) => x.dMax), 0.9).toFixed(2)}   (reached ${q(r.map((x) => x.apexMs), 0.5).toFixed(0)} ms after it is recognised, 90%: ${q(r.map((x) => x.apexMs), 0.9).toFixed(0)})`);
  [15, 30, 45, 60, 90].forEach((k, j) => { const a = r.map((x) => x.at[j]).filter((x) => !Number.isNaN(x)); console.log(`  ${(k / FPS).toFixed(1)} s after               median ${q(a, 0.5).toFixed(2)}   75% ${q(a, 0.75).toFixed(2)}   90% ${q(a, 0.9).toFixed(2)}   (n=${a.length})`); });
  for (const lim of [600, 1000, 1500, 2000, 3000]) console.log(`  back within 0.3 of home by ${String(lim).padStart(4)} ms: ${pct(r.filter((x) => x.backMs <= lim).length, r.length)}`);
  const st = r.filter((x) => Number.isFinite(x.stillMs));
  console.log(`  comes to a stop: ${pct(st.length, r.length)} within 4 s; after median ${q(st.map((x) => x.stillMs), 0.5).toFixed(0)} ms, 75% ${q(st.map((x) => x.stillMs), 0.75).toFixed(0)}, 90% ${q(st.map((x) => x.stillMs), 0.9).toFixed(0)}; then it is median ${q(st.map((x) => x.stillAt), 0.5).toFixed(2)} from home, 75% ${q(st.map((x) => x.stillAt), 0.75).toFixed(2)}, 90% ${q(st.map((x) => x.stillAt), 0.9).toFixed(2)}`);
  for (const lim of [450, 600, 800, 1000, 1500, 2000]) console.log(`  stopped by ${String(lim).padStart(4)} ms: ${pct(r.filter((x) => x.stillMs <= lim).length, r.length)}`);
}
if (args.v) for (const x of rows.slice(0, 40)) console.log(x.g, x.dFire.toFixed(2), x.dMax.toFixed(2), x.backMs, x.stillMs, x.stillAt.toFixed(2), x.at.map((y) => y.toFixed(2)).join(' '), x.next.join(' '));
