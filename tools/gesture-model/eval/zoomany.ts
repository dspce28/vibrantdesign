// The site no longer reads a direction from a zoom gesture (see zoompolicy.ts), so what matters is only
// whether "a zoom" is seen. Does it help to add up the model's two zoom classes instead of thresholding
// each on its own? For every recorded zoom: how many times the page's zoom would switch (once is right),
// and how often it would switch with no zoom being made.
// A zoom that counts up to `lead` frames before the labelled gesture belongs to it: a hand asked to pinch
// opens first, and that opening is often what is seen.
//   run.sh zoomany model=<json> [split=test] [w=45] [lead=40] [fps=30] [on=0.55,0.5,0.45,0.4 | on=none]
import { readFileSync } from 'node:fs';
import { manifest, load, CLASSES, ASPECT, FPS } from './data';
import type { Landmark } from '../../../src/gesture/types';
import { AirEngine } from '../../../src/gesture/air/engine';
import { DEFAULT_RULES, type DecoderRules } from '../../../src/gesture/air/decoder';

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const i = a.indexOf('='); return i < 0 ? [a, '1'] : [a.slice(0, i), a.slice(i + 1)]; }));
const model = JSON.parse(readFileSync(args.model, 'utf8'));
const W = Number(args.w ?? 45);
const LEAD = Number(args.lead ?? 40);
const fps = Number(args.fps ?? 30);
const STEP = 1000 / FPS;
let seed = 12345;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
function* tracker(data: (Landmark[] | null)[]): Generator<{ lm: Landmark[] | null; t: number }> {
  if (fps === 30) { for (let i = 0; i < data.length; i++) yield { lm: data[i], t: i * STEP }; return; }
  const step = 30 / fps;
  let u = rnd() * step;
  while (u <= data.length - 1) {
    const i0 = Math.floor(u), i1 = Math.min(i0 + 1, data.length - 1), w = u - i0;
    const a = data[i0], b = data[i1];
    yield { lm: a && b ? a.map((p, k) => ({ x: p.x * (1 - w) + b[k].x * w, y: p.y * (1 - w) + b[k].y * w, z: 0 })) : null, t: u * STEP };
    u += step * (1 + (rnd() * 2 - 1) * 0.15);
  }
}

const variants: { name: string; rules: DecoderRules }[] = [];
const copy = (): DecoderRules => JSON.parse(JSON.stringify(DEFAULT_RULES));
variants.push({ name: 'each class on its own, 0.55 (as shipped)', rules: copy() });
for (const on of args.on === 'none' ? [] : String(args.on ?? '0.55,0.5,0.45,0.4').split(',').map(Number)) {
  const r = copy();
  r['zoom-in'].classes = ['ZIN', 'ZOT'];
  r['zoom-in'].on = on;
  r['zoom-out'].on = 9; // never
  variants.push({ name: `the two added up, ${on}`, rules: r });
}

const vids = manifest().filter((x) => x.split === (args.split ?? 'test'));
const pc = (a: number, n: number) => `${((100 * a) / Math.max(1, n)).toFixed(0).padStart(3)}%`;
console.log(`${vids.length} recordings (${args.split ?? 'test'}), tracker ${fps} fps, after a zoom counts the next ${W} frames are ignored, a zoom up to ${LEAD} frames early belongs to the gesture`);
for (const v of variants) {
  const tally: Record<string, number[]> = { ZIN: [0, 0, 0], ZOT: [0, 0, 0] };
  let strays = 0, frames = 0;
  const where: Record<string, number> = {};
  for (const vid of vids) {
    const data = load(vid);
    frames += data.length;
    const eng = new AirEngine(model, v.rules);
    const counted: number[] = [];
    let last = -1e9;
    for (const s of tracker(data)) for (const e of eng.push(s.lm, s.t, ASPECT)) {
      if (e.gesture !== 'zoom-in' && e.gesture !== 'zoom-out') { continue; }
      const f = Math.round(e.t / STEP);
      if (f - last < W) continue;
      last = f; counted.push(f);
    }
    const used = new Set<number>();
    for (const [c, s, e] of vid.segments) {
      const name = CLASSES[c];
      if (name !== 'ZIN' && name !== 'ZOT') continue;
      const inside = counted.filter((f) => f >= s - LEAD && f <= e + 20 && !used.has(f));
      inside.forEach((f) => used.add(f));
      tally[name][Math.min(2, inside.length)]++;
    }
    for (const f of counted) if (!used.has(f)) {
      strays++;
      const seg = vid.segments.find(([, s, e]) => f >= s && f <= e);
      const k = seg ? CLASSES[seg[0]] : 'NOG';
      where[k] = (where[k] ?? 0) + 1;
    }
  }
  const min = frames / FPS / 60;
  const row = (n: string) => { const t = tally[n], tot = t[0] + t[1] + t[2]; return `${n === 'ZIN' ? 'zoom in ' : 'zoom out'} n=${tot}: once ${pc(t[1], tot)}  twice ${pc(t[2], tot)}  nothing ${pc(t[0], tot)}`; };
  console.log(`${v.name}\n   ${row('ZIN')}   |   ${row('ZOT')}\n   with no zoom being made: ${strays} in ${min.toFixed(0)} min (${(strays / min).toFixed(3)}/min)  ${Object.entries(where).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k}:${n}`).join(' ')}`);
}
