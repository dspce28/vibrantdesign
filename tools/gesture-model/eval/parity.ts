// Runs the browser code (resampler -> features -> model) over one recording and compares with the training code's output.
import { readFileSync } from 'node:fs';
import { manifest, load, ASPECT, FPS } from './data';
import { GridResampler, FeatureExtractor } from '../../../src/gesture/air/features';
import { AirModel } from '../../../src/gesture/air/model';

const [modelPath, video, refPath] = process.argv.slice(2);
const model = new AirModel(JSON.parse(readFileSync(modelPath, 'utf8')));
const v = manifest().find((x) => x.video === video)!;
const data = load(v);
const buf = readFileSync(refPath);
const ref = new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
const C = model.classes.length;
const rs = new GridResampler();
const fx = new FeatureExtractor();
let n = 0;
let worst = 0;
let worstAt = -1;
let sum = 0;
const t0 = performance.now();
for (let i = 0; i < data.length; i++) {
  for (const g of rs.push(data[i], (i * 1000) / FPS)) {
    const p = model.step(fx.next(g.frame, ASPECT));
    const f = Math.round((g.t * FPS) / 1000);
    if (f !== n) throw new Error(`grid frame ${n} came out as ${f}`);
    for (let c = 0; c < C; c++) {
      const d = Math.abs(p[c] - ref[f * C + c]);
      sum += d;
      if (d > worst) {
        worst = d;
        worstAt = f;
      }
    }
    n++;
  }
}
const ms = performance.now() - t0;
console.log(`${video}: ${n} grid frames of ${data.length}, worst difference ${worst.toExponential(2)} at frame ${worstAt}, mean ${(sum / (n * C)).toExponential(2)}, ${(ms / n).toFixed(3)} ms a frame`);
