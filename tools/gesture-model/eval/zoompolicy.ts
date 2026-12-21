// What ends up on screen for each recorded zoom under different ways of turning zoom events into zoom steps.
// The recordings do not say how far the page was zoomed, so each stepping policy is tried from three starting
// points: not zoomed (lowest step), in between, fully zoomed (highest step). Last comes what the site does:
// no steps and no direction, any zoom event switches between not zoomed and zoomed.
// Each recorded zoom is looked at on its own here; zoomany.ts scores the switch over whole recordings.
//   run.sh zoompolicy model=<json> [split=test] [w=40] [fps=30]      w: the way-back window, in frames
import { readFileSync } from 'node:fs';
import { manifest, load, CLASSES, ASPECT, FPS } from './data';
import type { Landmark } from '../../../src/gesture/types';
import { AirEngine } from '../../../src/gesture/air/engine';

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const i = a.indexOf('='); return i < 0 ? [a, '1'] : [a.slice(0, i), a.slice(i + 1)]; }));
const model = JSON.parse(readFileSync(args.model, 'utf8'));
const W = Number(args.w ?? 40);
const fps = Number(args.fps ?? 30);
const STEP = 1000 / FPS;
const TOP = 3; // steps 0..3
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

type Ev = { f: number; d: 1 | -1 };
/** A policy: the zoom step before, the events of one gesture -> the zoom step after. */
type Policy = (z0: number, ev: Ev[]) => number;
const clampZ = (z: number) => Math.max(0, Math.min(TOP, z));
const policies: Record<string, Policy> = {
  // every event is a step (what the site did)
  plain: (z0, ev) => ev.reduce((z, e) => clampZ(z + e.d), z0),
  // an opposite event within W frames of a step is the hand's way back: ignored
  'first wins': (z0, ev) => {
    let z = z0, last: Ev | null = null;
    for (const e of ev) { if (last && e.d !== last.d && e.f - last.f <= W) continue; z = clampZ(z + e.d); last = e; }
    return z;
  },
  // an opposite event within W frames takes the first one's place (the first was the hand getting ready)
  'second wins': (z0, ev) => {
    let z = z0, last: Ev | null = null, before = z0;
    for (const e of ev) {
      if (last && e.d !== last.d && e.f - last.f <= W) { z = clampZ(before + e.d); last = null; continue; }
      before = z; z = clampZ(z + e.d); last = e;
    }
    return z;
  },
};

const rows: { name: string; ev: Ev[] }[] = [];
for (const v of manifest().filter((x) => x.split === (args.split ?? 'test'))) {
  const data = load(v);
  const eng = new AirEngine(model);
  const ev: Ev[] = [];
  for (const s of tracker(data)) for (const e of eng.push(s.lm, s.t, ASPECT)) if (e.gesture === 'zoom-in' || e.gesture === 'zoom-out') ev.push({ f: Math.round(e.t / STEP), d: e.gesture === 'zoom-in' ? 1 : -1 });
  for (const [c, s, e] of v.segments) {
    const name = CLASSES[c];
    if (name === 'ZIN' || name === 'ZOT') rows.push({ name, ev: ev.filter((x) => x.f >= s - 6 && x.f <= e + 20) });
  }
}
const pc = (a: number, n: number) => `${((100 * a) / Math.max(1, n)).toFixed(0).padStart(3)}%`;
console.log(`${rows.length} recorded zooms, tracker ${fps} fps, way-back window ${W} frames`);
for (const [pname, pol] of Object.entries(policies)) {
  console.log(pname);
  for (const [zname, z0] of [['not zoomed', 0], ['in between', 1], ['fully zoomed', TOP]] as [string, number][]) {
    const parts: string[] = [];
    for (const name of ['ZIN', 'ZOT']) {
      const want = name === 'ZIN' ? 1 : -1;
      if ((z0 === 0 && want < 0) || (z0 === TOP && want > 0)) { parts.push(`${name === 'ZIN' ? 'zoom in ' : 'zoom out'}  (nowhere to go)`.padEnd(64)); continue; }
      const rs = rows.filter((r) => r.name === name);
      let right = 0, over = 0, nothing = 0, wrong = 0;
      for (const r of rs) {
        const net = (pol(z0, r.ev) - z0) * want;
        if (net === 1) right++; else if (net > 1) over++; else if (net === 0) nothing++; else wrong++;
      }
      parts.push(`${name === 'ZIN' ? 'zoom in ' : 'zoom out'}  right ${pc(right, rs.length)}  too far ${pc(over, rs.length)}  nothing ${pc(nothing, rs.length)}  wrong way ${pc(wrong, rs.length)}`);
    }
    console.log(`  ${zname.padEnd(13)} ${parts.join('   |   ')}`);
  }
}
// what the site does: any zoom event switches between 100% and zoomed; events within W frames of one that counted are ignored
console.log('switch');
for (const name of ['ZIN', 'ZOT']) {
  const rs = rows.filter((r) => r.name === name);
  const n = [0, 0, 0];
  for (const r of rs) {
    let c = 0, last = -1e9;
    for (const e of r.ev) { if (e.f - last <= W) continue; c++; last = e.f; }
    n[Math.min(2, c)]++;
  }
  console.log(`  ${name === 'ZIN' ? 'not zoomed, asked to zoom in' : 'zoomed, asked to zoom out   '}  right ${pc(n[1], rs.length)}  switched twice ${pc(n[2], rs.length)}  nothing ${pc(n[0], rs.length)}`);
}
