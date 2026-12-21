// What actually happens on screen for each recorded gesture: did the page move the right way, once?
//   run.sh outcome model=<json>[,<json>...] [fps=30] [rules='{"tap":{"on":0.4}}'] [zoom=plain|fix] [split=test] [blink=8 [every=90]]
import { readFileSync } from 'node:fs';
import { manifest, load, labels, CLASSES, ASPECT, FPS } from './data';
import type { Landmark } from '../../../src/gesture/types';
import { AirEngine } from '../../../src/gesture/air/engine';
import { HandPointer } from '../../../src/gesture/air/pointer';
import { DEFAULT_RULES, AIR_GESTURES, type AirGesture, type DecoderRules } from '../../../src/gesture/air/decoder';

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const i = a.indexOf('='); return i < 0 ? [a, '1'] : [a.slice(0, i), a.slice(i + 1)]; }));
const parts = args.model.split(',').map((f: string) => JSON.parse(readFileSync(f, 'utf8')));
const model = parts.length > 1 ? { ...parts[0], also: parts.slice(1) } : parts[0];
const split = args.split ?? 'test';
const fps = Number(args.fps ?? 30);
const jitter = Number(args.jitter ?? (fps === 30 ? 0 : 0.15));
const rules: DecoderRules = JSON.parse(JSON.stringify(DEFAULT_RULES));
if (args.rules) for (const [g, r] of Object.entries(JSON.parse(args.rules))) Object.assign(rules[g as AirGesture], r);
const zoomPolicy = args.zoom ?? 'plain';
const FIX_F = Number(args.fixf ?? 26);
const STEP = 1000 / FPS;
let seed = 12345;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

function* tracker(data: (Landmark[] | null)[]): Generator<{ lm: Landmark[] | null; t: number }> {
  if (fps === 30 && jitter === 0) {
    for (let i = 0; i < data.length; i++) yield { lm: data[i], t: i * STEP };
    return;
  }
  const step = 30 / fps;
  let u = rnd() * step;
  while (u <= data.length - 1) {
    const i0 = Math.floor(u), i1 = Math.min(i0 + 1, data.length - 1), w = u - i0;
    const a = data[i0], b = data[i1];
    let lm: Landmark[] | null = null;
    if (a && b) lm = a.map((p, k) => ({ x: p.x * (1 - w) + b[k].x * w, y: p.y * (1 - w) + b[k].y * w, z: 0 }));
    yield { lm, t: u * STEP };
    u += step * (1 + (rnd() * 2 - 1) * jitter);
  }
}

type Ev = { f: number; g: AirGesture; step: number; rest: number; speed: number };
const REST_GATE = Number(args.rest ?? Infinity);
function run(data: (Landmark[] | null)[]): Ev[] {
  const eng = new AirEngine(model, rules);
  const ptr = new HandPointer();
  const ev: Ev[] = [];
  let lastZoom: Ev | null = null;
  for (const s of tracker(data)) {
    const evs = eng.push(s.lm, s.t, ASPECT);
    if (s.lm) ptr.update(s.lm, s.t, ASPECT, 1440, 900, eng.shapeSpeed);
    else ptr.release();
    for (const e of evs) {
      const rest = ptr.restAge(s.t);
      if (e.gesture === 'tap' && rest > REST_GATE) continue;
      ptr.recall(s.t, 1440, 900);
      ptr.hold(s.t, e.gesture === 'tap' ? 300 : 450);
      const f = Math.round(e.t / STEP);
      let step = e.gesture === 'flick-up' || e.gesture === 'zoom-in' ? 1 : e.gesture === 'tap' ? 1 : -1;
      const x: Ev = { f, g: e.gesture, step, rest, speed: ptr.speed };
      if (e.gesture === 'zoom-in' || e.gesture === 'zoom-out') {
        // "fix": an opposite zoom shortly after another takes its place (the first was the hand getting ready)
        if (zoomPolicy === 'fix' && lastZoom && lastZoom.g !== e.gesture && f - lastZoom.f <= FIX_F) x.step = step * 2;
        lastZoom = x;
      }
      ev.push(x);
    }
  }
  return ev;
}

const KIND: Record<string, { fam: AirGesture[]; want: number } | undefined> = {
  TUP: { fam: ['flick-up', 'flick-down'], want: 1 },
  TDN: { fam: ['flick-up', 'flick-down'], want: -1 },
  ZIN: { fam: ['zoom-in', 'zoom-out'], want: 1 },
  ZOT: { fam: ['zoom-in', 'zoom-out'], want: -1 },
  C1F: { fam: ['tap'], want: 1 },
  C2F: { fam: ['tap'], want: 1 },
  '2C1': { fam: ['tap'], want: 1 },
  '2C2': { fam: ['tap'], want: 1 },
};
const out: Record<string, { n: number; right: number; over: number; nothing: number; wrong: number; other: number }> = {};
const afterBlink: Record<string, number> = {};
const stray: Record<AirGesture, number> = { 'flick-up': 0, 'flick-down': 0, tap: 0, 'zoom-in': 0, 'zoom-out': 0 };
const strayBy: Record<string, number> = {};
let mins = 0;
const bg: Record<string, number> = {};
const restTrue: number[] = [], restStray: number[] = [], restStrayPoint: number[] = [];
const vids = manifest().filter((v) => split === 'all' || v.split === split);
const blinks: { v: string; f: number }[] = [];
for (const v of vids) {
  const data = load(v);
  const lab = labels(v);
  mins += v.frames / FPS / 60;
  for (let i = 0; i < lab.length; i++) bg[CLASSES[lab[i]]] = (bg[CLASSES[lab[i]]] ?? 0) + 1 / FPS / 60;
  // blink=K: the tracker loses a hand that is not making a gesture for K frames, every `every` frames (90 unless given)
  if (args.blink) {
    const K = Number(args.blink), N = Number(args.every ?? 90);
    const quiet = (i: number) => { for (let j = Math.max(0, i - 25); j <= Math.min(lab.length - 1, i + K + 25); j++) if (KIND[CLASSES[lab[j]]] || !data[j]) return false; return true; };
    for (let i = 40; i + K + 40 < data.length; i += N) if (quiet(i)) { for (let j = i; j < i + K; j++) data[j] = null; blinks.push({ v: v.video, f: i + K }); }
  }
  const ev = run(data);
  const used = ev.map(() => false);
  for (const [c, s, e] of v.segments) {
    const k = KIND[CLASSES[c]];
    if (!k) continue;
    const o = (out[CLASSES[c]] ??= { n: 0, right: 0, over: 0, nothing: 0, wrong: 0, other: 0 });
    o.n++;
    let net = 0;
    let others = 0;
    ev.forEach((x, i) => {
      if (x.f < s - 6 || x.f > e + 20) return;
      if (k.fam.includes(x.g)) {
        net += x.step;
        used[i] = true;
        if (x.g === 'tap') restTrue.push(x.rest);
      } else if (x.f >= s && x.f <= e) {
        others++;
        used[i] = true;
      }
    });
    net *= k.want;
    if (net === 1) o.right++;
    else if (net > 1) o.over++;
    else if (net === 0) o.nothing++;
    else o.wrong++;
    o.other += others;
  }
  ev.forEach((x, i) => {
    if (used[i]) return;
    if (args.blink && blinks.some((b) => b.v === v.video && x.f >= b.f - Number(args.blink) && x.f <= b.f + 30)) afterBlink[x.g] = (afterBlink[x.g] ?? 0) + 1;
    stray[x.g]++;
    if (x.g === 'tap') { restStray.push(x.rest); if (['P1F', 'P2F'].includes(CLASSES[lab[Math.min(x.f, lab.length - 1)]])) restStrayPoint.push(x.rest); }
    const key = `${x.g}|${CLASSES[lab[Math.min(x.f, lab.length - 1)]]}`;
    strayBy[key] = (strayBy[key] ?? 0) + 1;
  });
}
const pc = (a: number, n: number) => `${((100 * a) / Math.max(1, n)).toFixed(0).padStart(3)}%`;
console.log(`${vids.length} recordings (${split}), ${mins.toFixed(0)} min, tracker ${fps} fps, zoom policy ${zoomPolicy}${args.rules ? ', rules ' + args.rules : ''}`);
const groups: [string, string[]][] = [['flick up', ['TUP']], ['flick down', ['TDN']], ['tap (1 finger)', ['C1F']], ['tap (2 fingers)', ['C2F']], ['double tap', ['2C1', '2C2']], ['all taps', ['C1F', 'C2F', '2C1', '2C2']], ['zoom in', ['ZIN']], ['zoom out', ['ZOT']]];
for (const [name, cls] of groups) {
  const t = { n: 0, right: 0, over: 0, nothing: 0, wrong: 0, other: 0 };
  for (const c of cls) if (out[c]) for (const k of Object.keys(t) as (keyof typeof t)[]) t[k] += out[c][k];
  console.log(`  ${name.padEnd(16)} n=${String(t.n).padStart(3)}  right ${pc(t.right, t.n)}  twice ${pc(t.over, t.n)}  nothing ${pc(t.nothing, t.n)}  wrong way ${pc(t.wrong, t.n)}   other gestures fired inside: ${t.other}`);
}
console.log('  with no gesture being made: ' + AIR_GESTURES.map((g) => `${g} ${(stray[g] / mins).toFixed(2)}/min`).join('  '));
console.log('    while: ' + Object.entries(strayBy).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, n]) => `${k.replace('|', ' in ')}:${n}`).join('  '));

const share = (a: number[], ms: number) => `${((100 * a.filter((x) => x <= ms).length) / Math.max(1, a.length)).toFixed(0)}%`;
console.log(`  minutes of: pointing 1 finger ${bg.P1F.toFixed(1)}, pointing 2 fingers ${bg.P2F.toFixed(1)}, nothing ${bg.NOG.toFixed(1)}`);
for (const [n, a] of [['real taps', restTrue], ['stray taps', restStray], ['stray taps while pointing', restStrayPoint]] as [string, number[]][])
  console.log(`  ${n.padEnd(26)} n=${String(a.length).padStart(3)}: hand had rested within 300 ms ${share(a, 300)}, 500 ms ${share(a, 500)}, 700 ms ${share(a, 700)}, 900 ms ${share(a, 900)}, 1500 ms ${share(a, 1500)}`);

if (args.blink) console.log(`  the tracker lost the hand ${blinks.length} times for ${args.blink} frames while no gesture was being made; gestures that fired during one or in the second after: ${JSON.stringify(afterBlink)}`);
