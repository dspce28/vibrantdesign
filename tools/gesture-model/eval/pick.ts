// Cuts short clips of real recorded hands out of the test set for the browser test:
// each is replayed on its own through the engine first, and kept only if it does exactly what its label says.
//   run.sh pick model=<json> out=<dir> [pairs=1]
import { readFileSync, writeFileSync } from 'node:fs';
import { manifest, load, CLASSES, ASPECT, FPS, SERIES, type Video } from './data';
import type { Landmark } from '../../../src/gesture/types';
import { AirEngine } from '../../../src/gesture/air/engine';
import { HandPointer } from '../../../src/gesture/air/pointer';
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const i = a.indexOf('='); return i < 0 ? [a, '1'] : [a.slice(0, i), a.slice(i + 1)]; }));
const parts = args.model.split(',').map((f: string) => JSON.parse(readFileSync(f, 'utf8')));
const model = parts.length > 1 ? { ...parts[0], also: parts.slice(1) } : parts[0];
const STEP = 1000 / FPS, W = 1440, H = 900;
type Clip = (Landmark[] | null)[];
function replay(clip: Clip, seatAt = -1) {
  const eng = new AirEngine(model);
  const ptr = new HandPointer();
  const ev: { f: number; g: string; x: number; y: number }[] = [];
  let aim = { x: NaN, y: NaN };
  let maxSpeedBefore = 0;
  // as in the browser test: the hand has been away, then appears with the clip's first frame
  for (let i = 0; i < 20; i++) eng.push(null, i * STEP, ASPECT);
  const T0 = 20 * STEP + 1700;
  clip.forEach((lm, i) => {
    const t = T0 + i * STEP;
    const evs = eng.push(lm, t, ASPECT);
    if (lm) ptr.update(lm, t, ASPECT, W, H, eng.shapeSpeed); else ptr.release();
    if (i === seatAt) aim = { x: ptr.x, y: ptr.y };
    if (seatAt >= 0 && i > seatAt - 10 && i <= seatAt) maxSpeedBefore = Math.max(maxSpeedBefore, ptr.speed);
    for (const e of evs) {
      const at = ptr.recall(t, W, H, e.gesture.startsWith('flick') ? Infinity : W * 0.2);
      ptr.hold(t, 400);
      ev.push({ f: i, g: e.gesture, x: at.x, y: at.y });
    }
  });
  return { ev, aim, maxSpeedBefore };
}
const pack = (clip: Clip) => clip.map((lm) => (lm ? lm.flatMap((p) => [Math.round(p.x * 1e4) / 1e4, Math.round(p.y * 1e4) / 1e4]) : null));
const save = (name: string, clip: Clip, extra: object) => {
  writeFileSync(`${args.out}/${name}.json`, JSON.stringify({ fps: FPS, aspect: ASPECT, ...extra, frames: pack(clip) }));
  console.log(`  ${name}: ${clip.length} frames ${JSON.stringify(extra)}`);
};
const vids = manifest().filter((v) => v.split === 'test');
const want: Record<string, { cls: string[]; g: string; n: number }> = {
  'flick-down': { cls: ['TDN'], g: 'flick-down', n: 2 },
  'flick-up': { cls: ['TUP'], g: 'flick-up', n: 2 },
  'zoom-in': { cls: ['ZIN'], g: 'zoom-in', n: 2 },
  'zoom-out': { cls: ['ZOT'], g: 'zoom-out', n: 2 },
  tap: { cls: ['C1F'], g: 'tap', n: 3 },
};
const got: Record<string, number> = {};
// with pairs=1, only the "both fire" zoom clips below are cut
if (args.pairs) for (const k of Object.keys(want)) delete want[k];
// a zoom where the hand opens and closes fast enough for both a zoom-in and a zoom-out to fire: once from
// someone asked to zoom in (the closing is the way back), once from someone asked to zoom out (the opening
// is getting ready)
const pairs: Record<string, string> = { ZIN: 'zoom-in-and-back', ZOT: 'zoom-out-with-opening' };
for (const v of vids) {
  const data = load(v);
  for (const [c, s, e] of v.segments) {
    const pname = pairs[CLASSES[c]];
    if (pname && !got[pname]) {
      const a = Math.max(0, s - 50), b = Math.min(data.length - 1, e + 30);
      const clip = data.slice(a, b + 1);
      const r = replay(clip);
      if (clip.filter((x) => !x).length <= 2 && r.ev.length === 2 && r.ev[0].g === 'zoom-in' && r.ev[1].g === 'zoom-out' && r.ev[1].f - r.ev[0].f <= 40) {
        save(`${pname}-1`, clip, { video: v.video, expect: ['zoom-in', 'zoom-out'], firesAt: r.ev.map((x) => x.f) });
        got[pname] = 1;
      }
    }
    for (const [name, w] of Object.entries(want)) {
      if (!w.cls.includes(CLASSES[c]) || (got[name] ?? 0) >= w.n) continue;
      const a = Math.max(0, s - 50), b = Math.min(data.length - 1, e + 30);
      const clip = data.slice(a, b + 1);
      if (clip.filter((x) => !x).length > 2) continue;
      const seat = s - a - 6;
      const r = replay(clip, name === 'tap' ? seat : -1);
      if (r.ev.length !== 1 || r.ev[0].g !== w.g) continue;
      if (name === 'tap') {
        const miss = Math.hypot(r.ev[0].x - r.aim.x, r.ev[0].y - r.aim.y);
        if (r.maxSpeedBefore > 0.8 || miss > 20) continue;
        save(`${name}-${(got[name] ?? 0) + 1}`, clip, { video: v.video, expect: [w.g], seatAt: seat, firesAt: r.ev[0].f, miss: Math.round(miss) });
      } else save(`${name}-${(got[name] ?? 0) + 1}`, clip, { video: v.video, expect: [w.g], firesAt: r.ev[0].f });
      got[name] = (got[name] ?? 0) + 1;
    }
  }
}
// a run of four flicks one after another, as when scrolling a feed
if (args.pairs) process.exit(0);
const meta = JSON.parse(readFileSync(`${SERIES}/meta.json`, 'utf8')) as { file: string; frames: number; gesture: string; pause: number; start: number; end: number; stamps: number[] }[];
for (const g of ['flick-up', 'flick-down']) {
  let n = 0;
  for (const m of meta) {
    if (m.gesture !== g || n >= 2) continue;
    const data = load({ video: `../series/${m.file.replace('.f32', '')}`, split: '', frames: m.frames, segments: [] } as Video);
    const a = Math.max(0, m.start - 50), b = Math.min(data.length - 1, m.end + 30);
    const clip = data.slice(a, b + 1);
    if (clip.filter((x) => !x).length > 4) continue;
    const r = replay(clip);
    if (r.ev.length !== 4 || r.ev.some((x) => x.g !== g)) continue;
    n++;
    save(`${g}-x4-${n}`, clip, { expect: [g, g, g, g], firesAt: r.ev.map((x) => x.f), pause: m.pause });
  }
}
