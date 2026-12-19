// Replays the recordings through the code the browser runs and scores what fires.
//   run.sh air-eval model=<json> [split=test] [fps=30] [jitter=0.15] [rules='{"tap":{"on":0.4}}'] [series=1] [v=1]
import { readFileSync } from 'node:fs';
import { manifest, load, labels, CLASSES, ASPECT, FPS, SERIES, type Video } from './data';
import type { Landmark } from '../../../src/gesture/types';
import { AirEngine } from '../../../src/gesture/air/engine';
import { DEFAULT_RULES, AIR_GESTURES, type AirGesture, type DecoderRules } from '../../../src/gesture/air/decoder';

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const i = a.indexOf('='); return i < 0 ? [a, '1'] : [a.slice(0, i), a.slice(i + 1)]; }));
const parts = args.model.split(',').map((f: string) => JSON.parse(readFileSync(f, 'utf8')));
const model = parts.length > 1 ? { ...parts[0], also: parts.slice(1) } : parts[0];
const split = args.split ?? 'test';
const fps = Number(args.fps ?? 30);
const jitter = Number(args.jitter ?? (fps === 30 ? 0 : 0.15));
const rules: DecoderRules = JSON.parse(JSON.stringify(DEFAULT_RULES));
if (args.rules) for (const [g, r] of Object.entries(JSON.parse(args.rules))) Object.assign(rules[g as AirGesture], r);
const verbose = !!args.v;
const STEP = 1000 / FPS;

/** tiny seeded generator so runs repeat */
let seed = 12345;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

/** What a tracker running at `fps` with an uneven beat would have seen of a 30 fps recording. */
function* tracker(data: (Landmark[] | null)[]): Generator<{ lm: Landmark[] | null; t: number }> {
  if (fps === 30 && jitter === 0) {
    for (let i = 0; i < data.length; i++) yield { lm: data[i], t: i * STEP };
    return;
  }
  const step = 30 / fps;
  let u = rnd() * step;
  while (u <= data.length - 1) {
    const i0 = Math.floor(u);
    const i1 = Math.min(i0 + 1, data.length - 1);
    const w = u - i0;
    const a = data[i0];
    const b = data[i1];
    let lm: Landmark[] | null = null;
    if (a && b) lm = a.map((p, k) => ({ x: p.x * (1 - w) + b[k].x * w, y: p.y * (1 - w) + b[k].y * w, z: 0 }));
    yield { lm, t: u * STEP };
    u += step * (1 + (rnd() * 2 - 1) * jitter);
  }
}

function run(data: (Landmark[] | null)[]) {
  const eng = new AirEngine(model, rules);
  const ev: { f: number; g: AirGesture }[] = [];
  for (const s of tracker(data)) for (const e of eng.push(s.lm, s.t, ASPECT)) ev.push({ f: Math.round(e.t / STEP), g: e.gesture });
  return ev;
}

const GT: Record<AirGesture, string[]> = { 'flick-up': ['TUP'], 'flick-down': ['TDN'], tap: ['C1F', 'C2F', '2C1', '2C2'], 'zoom-in': ['ZIN'], 'zoom-out': ['ZOT'] };

if (!args.series) {
  const vids = manifest().filter((v) => split === 'all' || v.split === split);
  const res = Object.fromEntries(AIR_GESTURES.map((g) => [g, { n: 0, hit: 0, extra: 0, fp: 0, lat: [] as number[] }])) as Record<AirGesture, { n: number; hit: number; extra: number; fp: number; lat: number[] }>;
  const fpby: Record<string, number> = {};
  const byClass: Record<string, [number, number]> = {};
  const missed: string[] = [];
  let mins = 0;
  const t0 = performance.now();
  for (const v of vids) {
    const data = load(v);
    const lab = labels(v);
    mins += v.frames / FPS / 60;
    const ev = run(data);
    const used = ev.map(() => false);
    for (const [c, s, e] of v.segments) {
      for (const g of AIR_GESTURES) {
        if (!GT[g].includes(CLASSES[c])) continue;
        res[g].n++;
        const k = (byClass[CLASSES[c]] ??= [0, 0]);
        k[0]++;
        const inside = ev.map((x, i) => i).filter((i) => ev[i].g === g && ev[i].f >= s - 4 && ev[i].f <= e + 10 && !used[i]);
        if (inside.length) {
          res[g].hit++;
          k[1]++;
          res[g].extra += inside.length - 1;
          res[g].lat.push(ev[inside[0]].f - s);
          inside.forEach((i) => (used[i] = true));
        } else missed.push(`${v.video}:${s}-${e}:${CLASSES[c]}`);
      }
    }
    ev.forEach((x, i) => {
      if (used[i]) return;
      res[x.g].fp++;
      const key = `${x.g}|${CLASSES[lab[Math.min(x.f, lab.length - 1)]]}`;
      fpby[key] = (fpby[key] ?? 0) + 1;
    });
  }
  const med = (a: number[]) => (a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : NaN);
  console.log(`${vids.length} recordings (${split}), ${mins.toFixed(0)} min, tracker at ${fps} fps${jitter ? ` +-${jitter * 100}%` : ''}; ${((performance.now() - t0) / (mins * 60 * 30)).toFixed(3)} ms a frame`);
  for (const g of AIR_GESTURES) {
    const r = res[g];
    const top = Object.entries(fpby).filter(([k]) => k.startsWith(g + '|')).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, n]) => `${k.split('|')[1]}:${n}`).join(' ');
    console.log(`  ${g.padEnd(10)} caught ${((100 * r.hit) / Math.max(1, r.n)).toFixed(1).padStart(5)}% (${r.hit}/${r.n})  false ${String(r.fp).padStart(3)} = ${(r.fp / mins).toFixed(2)}/min  extra ${String(r.extra).padStart(2)}  median delay ${med(r.lat)} f | false while: ${top}`);
  }
  console.log('  by class: ' + Object.entries(byClass).map(([k, [n, h]]) => `${k} ${h}/${n}`).join('  '));
  if (verbose) console.log(missed.join('\n'));
} else {
  const DIR = SERIES;
  const meta: { file: string; frames: number; gesture: AirGesture; pause: number; start: number; end: number; stamps: number[] }[] = JSON.parse(readFileSync(`${DIR}/meta.json`, 'utf8'));
  const opposite: Record<string, AirGesture> = { 'flick-up': 'flick-down', 'flick-down': 'flick-up', 'zoom-in': 'zoom-out', 'zoom-out': 'zoom-in' };
  const tot: Record<string, { n: number; got: number; opp: number; extra: number; other: number; all4: number; seqs: number }> = {};
  for (const m of meta) {
    const data = load({ video: `../series/${m.file.replace('.f32', '')}`, split: '', frames: m.frames, segments: [] } as Video);
    const ev = run(data);
    const key = `${m.gesture} pause<=${m.pause}`;
    const t = (tot[key] ??= { n: 0, got: 0, opp: 0, extra: 0, other: 0, all4: 0, seqs: 0 });
    const inRange = ev.filter((x) => x.f >= m.start - 5 && x.f <= m.end + 15);
    let got = 0;
    const used = new Set<number>();
    for (const s of m.stamps) {
      const i = inRange.findIndex((x, k) => !used.has(k) && x.g === m.gesture && x.f >= s - 2 && x.f <= s + 12);
      if (i >= 0) {
        got++;
        used.add(i);
      }
    }
    t.n += m.stamps.length;
    t.got += got;
    t.seqs++;
    if (got === m.stamps.length) t.all4++;
    t.opp += inRange.filter((x) => x.g === opposite[m.gesture]).length;
    t.extra += inRange.filter((x, k) => x.g === m.gesture && !used.has(k)).length;
    t.other += inRange.filter((x) => x.g !== m.gesture && x.g !== opposite[m.gesture]).length;
  }
  console.log(`series of 4 repeats, tracker at ${fps} fps`);
  for (const [k, t] of Object.entries(tot)) console.log(`  ${k.padEnd(22)} ${((100 * t.got) / t.n).toFixed(0).padStart(3)}% of repeats fire (${t.all4}/${t.seqs} series complete)  opposite ${t.opp}  extra ${t.extra}  other gestures ${t.other}`);
}
