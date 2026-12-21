// How steady is the pointer through taps and flicks? Replays the test recordings through the engine and the pointer.
//   run.sh pointer-eval model=<json> [cfg='{"shapeFast":3}'] [recall=1] [holds=1] [settle=1]
//   settle=0: after a flick the pointer is only held for 450 ms, as it was before it learned to wait for the hand to stop
import { readFileSync } from 'node:fs';
import { manifest, load, labels, CLASSES, ASPECT, FPS } from './data';
import { AirEngine } from '../../../src/gesture/air/engine';
import { HandPointer, type PointerConfig } from '../../../src/gesture/air/pointer';

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const i = a.indexOf('='); return i < 0 ? [a, '1'] : [a.slice(0, i), a.slice(i + 1)]; }));
const parts = args.model.split(',').map((f: string) => JSON.parse(readFileSync(f, 'utf8')));
const model = parts.length > 1 ? { ...parts[0], also: parts.slice(1) } : parts[0];
const cfg: Partial<PointerConfig> = args.cfg ? JSON.parse(args.cfg) : {};
const useRecall = (args.recall ?? '1') === '1';
const useHolds = (args.holds ?? '1') === '1';
const useSettle = (args.settle ?? '1') === '1';
const W = 1440, H = 900, STEP = 1000 / FPS;
const HOLD: Record<string, number> = { 'flick-up': 450, 'flick-down': 450, tap: 300, 'zoom-in': 400, 'zoom-out': 400 };
const vids = manifest().filter((v) => v.split === (args.split ?? 'test'));
const tapErr: number[] = [], tapRaw: number[] = [], flickDrift: number[] = [], flickDrift2: number[] = [], rest: number[] = [], tapRest: number[] = [], tapMove: number[] = [];
let pointFrames = 0, pointHeld = 0, allFrames = 0, allHeld = 0, pathHeld = 0, pathFree = 0;
const stall: number[] = [];
for (const v of vids) {
  const data = load(v);
  const lab = labels(v);
  const eng = new AirEngine(model);
  const ptr = new HandPointer(useHolds ? cfg : { ...cfg, shapeFast: Infinity });
  const free = new HandPointer({ ...cfg, shapeFast: Infinity });
  let px = NaN, py = NaN, fx = NaN, fy = NaN, run = 0;
  const xs = new Float32Array(data.length), ys = new Float32Array(data.length);
  const sp = new Float32Array(data.length);
  const fsp = new Float32Array(data.length);
  const ok = new Uint8Array(data.length);
  const fires: { f: number; g: string; x: number; y: number; rx: number; ry: number }[] = [];
  for (let i = 0; i < data.length; i++) {
    const t = i * STEP;
    const lm = data[i];
    const evs = eng.push(lm, t, ASPECT);
    if (lm) { ptr.update(lm, t, ASPECT, W, H, eng.shapeSpeed); free.update(lm, t, ASPECT, W, H, eng.shapeSpeed); }
    else { ptr.release(); free.release(); }
    for (const e of evs) {
      const rx = ptr.x, ry = ptr.y;
      if (useHolds) {
        if (useSettle && (e.gesture === 'flick-up' || e.gesture === 'flick-down')) ptr.settle(t, W, H, 450, 1200);
        else { if (useRecall) ptr.recall(t, W, H); ptr.hold(t, HOLD[e.gesture]); }
      } else if (useRecall) ptr.recall(t, W, H);
      fires.push({ f: i, g: e.gesture, x: ptr.x, y: ptr.y, rx, ry });
    }
    xs[i] = ptr.x; ys[i] = ptr.y; ok[i] = lm ? 1 : 0; sp[i] = ptr.speed; fsp[i] = free.speed;
    if (lm) {
      allFrames++; if (ptr.held) allHeld++;
      const c = CLASSES[lab[i]];
      if (c === 'P1F' || c === 'P2F') {
        pointFrames++; if (ptr.held) pointHeld++;
        if (!Number.isNaN(px)) { pathHeld += Math.hypot(ptr.x - px, ptr.y - py); pathFree += Math.hypot(free.x - fx, free.y - fy); }
        if (ptr.held) run++; else { if (run) stall.push(run * STEP); run = 0; }
        px = ptr.x; py = ptr.y; fx = free.x; fy = free.y;
      } else { px = NaN; if (run) stall.push(run * STEP); run = 0; }
    } else { px = NaN;
    }
  }
  const mean = (a: Float32Array, i0: number, i1: number) => { let s = 0, n = 0; for (let i = Math.max(0, i0); i <= i1; i++) if (ok[i]) { s += a[i]; n++; } return n ? s / n : NaN; };
  for (const [c, s, e] of v.segments) {
    const cn = CLASSES[c];
    const want = ['C1F', 'C2F', '2C1', '2C2'].includes(cn) ? 'tap' : cn === 'TUP' ? 'flick-up' : cn === 'TDN' ? 'flick-down' : null;
    if (!want) continue;
    const f = fires.find((x) => x.g === want && x.f >= s - 4 && x.f <= e + 10);
    if (!f) continue;
    const ax = mean(xs, s - 6, s - 1), ay = mean(ys, s - 6, s - 1);
    if (Number.isNaN(ax)) continue;
    if (want === 'tap') {
      tapErr.push(Math.hypot(f.x - ax, f.y - ay));
      // was the hand resting just before this tap, as it is when someone aims at a button first?
      let slow = true;
      for (let k = Math.max(0, s - 8); k < s; k++) if (!ok[k] || fsp[k] > 0.8) slow = false;
      (slow ? tapRest : tapMove).push(Math.hypot(f.x - ax, f.y - ay));
      tapRaw.push(Math.hypot(f.rx - ax, f.ry - ay));
    } else {
      const j = Math.min(data.length - 1, f.f + 30);
      if (ok[j]) flickDrift.push(Math.hypot(xs[j] - ax, ys[j] - ay));
      const j2 = Math.min(data.length - 1, f.f + 60);
      if (ok[j2]) flickDrift2.push(Math.hypot(xs[j2] - ax, ys[j2] - ay));
    }
  }
  // jitter while the hand rests
  for (let i = 15; i < data.length; i += 15) {
    let calm = true;
    for (let k = i - 15; k < i; k++) if (!ok[k] || sp[k] > 0.4) { calm = false; break; }
    if (!calm) continue;
    const mx = mean(xs, i - 15, i - 1), my = mean(ys, i - 15, i - 1);
    let s2 = 0;
    for (let k = i - 15; k < i; k++) s2 += (xs[k] - mx) ** 2 + (ys[k] - my) ** 2;
    rest.push(Math.sqrt(s2 / 15));
  }
}
const q = (a: number[], p: number) => (a.length ? [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] : NaN);
const line = (name: string, a: number[]) => console.log(`  ${name.padEnd(44)} n=${String(a.length).padStart(4)}  median ${q(a, 0.5).toFixed(0).padStart(4)} px   75% ${q(a, 0.75).toFixed(0).padStart(4)}   90% ${q(a, 0.9).toFixed(0).padStart(4)}`);
console.log(`pointer on a ${W}x${H} screen, recall ${useRecall ? 'on' : 'off'}, holds ${useHolds ? 'on' : 'off'}, after a flick ${useSettle ? 'it waits for the hand to stop' : 'it is held 450 ms'} ${args.cfg ?? ''}`);
line('tap lands this far from where it was aimed', tapErr);
line('  (pointer at that moment, before recall)', tapRaw);
line('  taps from a resting hand', tapRest);
line('  taps from a moving hand', tapMove);
line('pointer is this far off 1 s after a flick', flickDrift);
line('  and 2 s after', flickDrift2);
line('wobble while the hand rests (rms)', rest);
console.log(`  pointer held ${((100 * pointHeld) / pointFrames).toFixed(1)}% of the time while simply pointing, ${((100 * allHeld) / allFrames).toFixed(1)}% overall; it passes on ${((100 * pathHeld) / pathFree).toFixed(0)}% of the hand's travel; stalls: ${stall.length} (${(stall.length / (pointFrames / FPS / 60)).toFixed(1)}/min of pointing), median ${q(stall, 0.5).toFixed(0)} ms, 90% ${q(stall, 0.9).toFixed(0)} ms`);
