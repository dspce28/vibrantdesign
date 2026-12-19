// When a zoom-in and a zoom-out fire close together, which one was meant? Looks for something that tells them apart.
import { readFileSync } from 'node:fs';
import { manifest, load, CLASSES, ASPECT, FPS } from './data';
import { AirEngine } from '../../../src/gesture/air/engine';
import { DEFAULT_RULES, type DecoderRules } from '../../../src/gesture/air/decoder';
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const i = a.indexOf('='); return i < 0 ? [a, '1'] : [a.slice(0, i), a.slice(i + 1)]; }));
const parts = args.model.split(',').map((f: string) => JSON.parse(readFileSync(f, 'utf8')));
const model = parts.length > 1 ? { ...parts[0], also: parts.slice(1) } : parts[0];
const rules: DecoderRules = JSON.parse(JSON.stringify(DEFAULT_RULES));
rules['zoom-in'].blocks = { tap: 15 };
rules['zoom-out'].blocks = { tap: 15 };
const STEP = 1000 / FPS;
const rows: string[] = [];
const tally: Record<string, number> = {};
for (const v of manifest().filter((x) => x.split === (args.split ?? 'test'))) {
  const data = load(v);
  const eng = new AirEngine(model, rules);
  const zi = new Float32Array(data.length), zo = new Float32Array(data.length), gap = new Float32Array(data.length);
  const fires: { f: number; g: string }[] = [];
  for (let i = 0; i < data.length; i++) {
    const lm = data[i];
    for (const e of eng.push(lm, i * STEP, ASPECT)) if (e.gesture.startsWith('zoom')) fires.push({ f: i, g: e.gesture });
    zi[i] = eng.levels['zoom-in']; zo[i] = eng.levels['zoom-out'];
    if (lm) {
      const size = Math.max(Math.hypot((lm[0].x - lm[9].x) * ASPECT, lm[0].y - lm[9].y), 1e-4);
      gap[i] = Math.hypot((lm[4].x - lm[8].x) * ASPECT, lm[4].y - lm[8].y) / size;
    } else gap[i] = NaN;
  }
  for (const [c, s, e] of v.segments) {
    const cn = CLASSES[c];
    if (cn !== 'ZIN' && cn !== 'ZOT') continue;
    const fs = fires.filter((x) => x.f >= s - 6 && x.f <= e + 20);
    const seq = fs.map((x) => (x.g === 'zoom-in' ? 'I' : 'O')).join('');
    tally[`${cn}:${seq || '-'}`] = (tally[`${cn}:${seq || '-'}`] ?? 0) + 1;
    if (fs.length === 2 && fs[0].g !== fs[1].g) {
      const pk = (a: Float32Array, f: number) => { let m = 0, n = 0; for (let k = Math.max(0, f - 12); k <= Math.min(a.length - 1, f + 12); k++) { if (a[k] > m) m = a[k]; if (a[k] > 0.5) n++; } return `${m.toFixed(2)}/${n}`; };
      const a0 = fs[0].g === 'zoom-in' ? zi : zo, a1 = fs[1].g === 'zoom-in' ? zi : zo;
      const g = (f: number) => (Number.isNaN(gap[Math.max(0, Math.min(gap.length - 1, f))]) ? ' nan' : gap[Math.max(0, Math.min(gap.length - 1, f))].toFixed(2));
      rows.push(`${cn} ${seq}  frames apart ${String(fs[1].f - fs[0].f).padStart(3)}  first peak/len ${pk(a0, fs[0].f)}  second ${pk(a1, fs[1].f)}  finger gap: before ${g(fs[0].f - 8)} at1 ${g(fs[0].f)} between ${g(Math.round((fs[0].f + fs[1].f) / 2))} at2 ${g(fs[1].f)} after ${g(fs[1].f + 8)}`);
    }
  }
}
console.log(Object.entries(tally).sort().map(([k, n]) => `${k}=${n}`).join('  '));
console.log(rows.sort().join('\n'));
