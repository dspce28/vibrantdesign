// For every recorded zoom: which zoom events fire, in which order, and when (frames from the segment's start)?
//   run.sh zoomseq model=<json> [fps=30] [rules='{...}']
import { readFileSync } from 'node:fs';
import { manifest, load, CLASSES, ASPECT, FPS } from './data';
import { AirEngine } from '../../../src/gesture/air/engine';
import { DEFAULT_RULES, type AirGesture, type DecoderRules } from '../../../src/gesture/air/decoder';

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const i = a.indexOf('='); return i < 0 ? [a, '1'] : [a.slice(0, i), a.slice(i + 1)]; }));
const model = JSON.parse(readFileSync(args.model, 'utf8'));
const rules: DecoderRules = JSON.parse(JSON.stringify(DEFAULT_RULES));
if (args.rules) for (const [g, r] of Object.entries(JSON.parse(args.rules))) Object.assign(rules[g as AirGesture], r);
const STEP = 1000 / FPS;
const seqs: Record<string, Record<string, number>> = { ZIN: {}, ZOT: {} };
const gaps: Record<string, number[]> = { ZIN: [], ZOT: [] };
const first: Record<string, number[]> = { ZIN: [], ZOT: [] };
const lens: Record<string, number[]> = { ZIN: [], ZOT: [] };
for (const v of manifest().filter((x) => x.split === (args.split ?? 'test'))) {
  const data = load(v);
  const eng = new AirEngine(model, rules);
  const ev: { f: number; g: AirGesture }[] = [];
  for (let i = 0; i < data.length; i++) for (const e of eng.push(data[i], i * STEP, ASPECT)) ev.push({ f: Math.round(e.t / STEP), g: e.gesture });
  for (const [c, s, e] of v.segments) {
    const name = CLASSES[c];
    if (name !== 'ZIN' && name !== 'ZOT') continue;
    const inside = ev.filter((x) => x.f >= s - 6 && x.f <= e + 20 && (x.g === 'zoom-in' || x.g === 'zoom-out'));
    const key = inside.map((x) => (x.g === 'zoom-in' ? 'I' : 'O')).join('') || '-';
    seqs[name][key] = (seqs[name][key] ?? 0) + 1;
    lens[name].push(e - s + 1);
    if (inside.length) first[name].push(inside[0].f - s);
    for (let i = 1; i < inside.length; i++) if (inside[i].g !== inside[i - 1].g) gaps[name].push(inside[i].f - inside[i - 1].f);
  }
}
const q = (a: number[], p: number) => (a.length ? [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] : NaN);
for (const name of ['ZIN', 'ZOT']) {
  const tot = Object.values(seqs[name]).reduce((a, b) => a + b, 0);
  console.log(`${name} (${tot}): ` + Object.entries(seqs[name]).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k}:${n}`).join('  '));
  console.log(`   segment length median ${q(lens[name], 0.5)} f (10-90%: ${q(lens[name], 0.1)}..${q(lens[name], 0.9)}); first zoom event ${q(first[name], 0.5)} f after its start (10-90%: ${q(first[name], 0.1)}..${q(first[name], 0.9)}); gap between opposite events median ${q(gaps[name], 0.5)} f (10-90%: ${q(gaps[name], 0.1)}..${q(gaps[name], 0.9)}, n=${gaps[name].length})`);
}
