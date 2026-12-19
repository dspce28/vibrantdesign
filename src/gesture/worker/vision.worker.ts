/**
 * Vision worker.
 *
 * Everything expensive lives here: wasm load, model load, and the synchronous
 * detectForVideo() call that blocked the main thread in the original POC.
 * The main thread receives only landmark payloads, so its rAF loop is free to
 * run at the display refresh rate no matter how slow inference is.
 */
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import type { Delegate, HandFrame, Handedness, Landmark } from '../types';
import type { MainToWorker, WorkerToMain } from './protocol';

/**
 * Worker global, typed locally. Pulling in the "webworker" lib would collide
 * with the "DOM" lib the rest of the app compiles against, so we narrow `self`
 * down to just the surface this file actually uses.
 */
const ctx = self as unknown as {
  postMessage(msg: WorkerToMain, transfer?: Transferable[]): void;
  onmessage: ((ev: MessageEvent<MainToWorker>) => void) | null;
};

let landmarker: HandLandmarker | null = null;
let delegate: Delegate = 'CPU';
let targetFps = 30;
let running = false;

/** detectForVideo() demands strictly increasing timestamps; we guarantee it. */
let lastStamp = -1;

// Throttling + telemetry
let nextDueAt = 0;
let dropped = 0;
let frameCount = 0;
let fpsWindowAt = 0;
let fps = 0;

/**
 * Camera time on this worker's clock.
 *
 * A frame's own timestamp says when it was captured, and that is what motion
 * has to be measured against: the moment a frame happens to reach this loop
 * wobbles with everything else the device is doing, and a wobbling clock turns
 * a steady hand into a jittery one and a quick flick into a slow one. The
 * camera's clock is pinned to ours on the first frame, and pinned again if the
 * two drift apart (a paused tab, a camera that restarts its count).
 */
let clockOffset: number | null = null;
let lastCamera = -Infinity;

function cameraTime(cameraMs: number | null | undefined, now: number): number {
  if (typeof cameraMs !== 'number' || !Number.isFinite(cameraMs) || cameraMs <= lastCamera) {
    // No usable camera clock for this frame.
    clockOffset = null;
    return now;
  }
  lastCamera = cameraMs;
  if (clockOffset === null || Math.abs(cameraMs + clockOffset - now) > 250) {
    clockOffset = now - cameraMs;
  }
  return cameraMs + clockOffset;
}

function post(msg: WorkerToMain, transfer: Transferable[] = []) {
  ctx.postMessage(msg, transfer);
}

function fail(message: string, fatal = true) {
  post({ type: 'error', message, fatal });
}

/**
 * Make MediaPipe's wasm glue loadable inside a module worker.
 *
 * MediaPipe loads the glue with importScripts(). In a module worker that
 * function still *exists* but throws TypeError when called, and MediaPipe
 * catches exactly that and retries with `await import(url)`. The glue is a UMD
 * script, so importing it as an ES module leaves `ModuleFactory` bound at
 * module scope instead of on globalThis -- where MediaPipe then looks for it
 * and fails with "ModuleFactory not set".
 *
 * So we replace importScripts unconditionally (not just when it is missing --
 * that check passes and is precisely the trap). Synchronous XHR is supported
 * in workers and matches importScripts' blocking semantics; indirect eval runs
 * the glue in global scope, which is what puts ModuleFactory where it belongs.
 *
 * Note: this needs 'unsafe-eval' if a Content-Security-Policy is ever added.
 */
function installImportScripts() {
  const g = self as unknown as Record<string, unknown>;

  g.importScripts = (...urls: string[]) => {
    for (const url of urls) {
      const xhr = new XMLHttpRequest();
      xhr.open('GET', url, false);
      xhr.send();
      if (xhr.status >= 400) {
        throw new Error(`importScripts failed: ${url} (${xhr.status})`);
      }
      // Indirect eval is the point here: it evaluates in global scope, which is
      // where MediaPipe looks for ModuleFactory. See the note above.
      (0, eval)(xhr.responseText);
    }
  };
}

/** A GPU start that has not finished by now is treated as hung. */
const GPU_TIMEOUT_MS = 8000;

/**
 * Download the model ourselves rather than letting MediaPipe do it, so the UI
 * can show progress and a slow network is never mistaken for a hang.
 */
async function downloadModel(url: string): Promise<Uint8Array> {
  post({ type: 'progress', stage: 'download', percent: 0 });
  const res = await fetch(url);
  if (!res.ok || !res.body) {
    throw new Error(`Hand model download failed (HTTP ${res.status}).`);
  }
  const total = Number(res.headers.get('content-length')) || 0;
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  let lastPct = -1;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.length;
    const pct = total ? Math.floor((received / total) * 100) : 0;
    if (pct !== lastPct) {
      lastPct = pct;
      post({ type: 'progress', stage: 'download', percent: pct });
    }
  }
  const out = new Uint8Array(received);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

function timeout<T>(p: Promise<T>, ms: number, what: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const id = setTimeout(() => reject(new Error(`${what} timed out`)), ms);
    p.then(
      (v) => {
        clearTimeout(id);
        resolve(v);
      },
      (e) => {
        clearTimeout(id);
        reject(e);
      }
    );
  });
}

async function init(
  wasmPath: string,
  modelPath: string,
  fpsCap: number,
  mode: 'auto' | 'CPU'
) {
  targetFps = fpsCap;
  const startedAt = performance.now();

  installImportScripts();
  const [fileset, model] = await Promise.all([
    FilesetResolver.forVisionTasks(wasmPath),
    downloadModel(modelPath),
  ]);

  const build = (d: Delegate) =>
    HandLandmarker.createFromOptions(fileset, {
      // MediaPipe copies the buffer into wasm memory; hand it a fresh copy so
      // a failed GPU attempt cannot leave the CPU attempt with a detached one.
      baseOptions: { modelAssetBuffer: model.slice(), delegate: d },
      runningMode: 'VIDEO',
      numHands: 1,
      minHandDetectionConfidence: 0.5,
      minHandPresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });

  // GPU is markedly faster but on some drivers it fails, and on some it never
  // returns at all. Both fall back to CPU. If the GPU call blocks this thread
  // outright, the timer below cannot fire; the main thread's watchdog catches
  // that case and restarts the worker in CPU mode.
  landmarker = null;
  if (mode === 'auto') {
    post({ type: 'progress', stage: 'gpu' });
    try {
      landmarker = await timeout(build('GPU'), GPU_TIMEOUT_MS, 'GPU start');
      delegate = 'GPU';
    } catch {
      landmarker = null;
    }
  }
  if (!landmarker) {
    post({ type: 'progress', stage: 'cpu' });
    landmarker = await build('CPU');
    delegate = 'CPU';
  }

  post({ type: 'ready', delegate, loadMs: performance.now() - startedAt });
}

/** Run the model on one image source and publish the result. */
function infer(source: TexImageSource, tMs: number) {
  if (!landmarker) return;

  const stamp = Math.max(tMs, lastStamp + 1);
  lastStamp = stamp;

  const t0 = performance.now();
  let result;
  try {
    result = landmarker.detectForVideo(source, stamp);
  } catch (e) {
    fail(`Inference failed: ${(e as Error).message}`, false);
    return;
  }
  const inferenceMs = performance.now() - t0;

  const raw = result.landmarks?.[0];
  const landmarks: Landmark[] | null = raw
    ? raw.map((p) => ({ x: p.x, y: p.y, z: p.z }))
    : null;

  const handedness =
    (result.handedness?.[0]?.[0]?.categoryName as Handedness) ?? 'Unknown';

  // FPS over a rolling one-second window.
  frameCount++;
  const now = performance.now();
  if (now - fpsWindowAt >= 1000) {
    fps = Math.round((frameCount * 1000) / (now - fpsWindowAt));
    frameCount = 0;
    fpsWindowAt = now;
  }

  const frame: HandFrame = { t: stamp, landmarks, handedness, inferenceMs };
  post({ type: 'frame', frame, fps, dropped });
  dropped = 0;
}

/**
 * Drain the camera's VideoFrame stream.
 *
 * Every VideoFrame must be close()d or the capture pipeline stalls after a
 * handful of frames.
 *
 * Frames are only skipped when the camera runs clearly faster than the target
 * rate. The test leaves 40% slack on purpose: a 30 fps camera does not deliver
 * every 33.3 ms on the dot, and a strict "33.3 ms since the last one" test
 * throws away every frame that arrives a hair early -- about half of them.
 */
async function consume(stream: ReadableStream) {
  const reader = (stream as ReadableStream<VideoFrame>).getReader();
  const minInterval = (1000 / targetFps) * 0.6;
  running = true;

  try {
    while (running) {
      const { done, value: videoFrame } = await reader.read();
      if (done) break;
      if (!videoFrame) continue;

      const t = cameraTime(videoFrame.timestamp / 1000, performance.now());
      if (t < nextDueAt) {
        dropped++;
        videoFrame.close();
        continue;
      }
      nextDueAt = t + minInterval;

      try {
        infer(videoFrame, t);
      } finally {
        videoFrame.close();
      }
    }
  } catch (e) {
    if (running) fail(`Frame stream: ${(e as Error).message}`);
  } finally {
    try {
      reader.releaseLock();
    } catch {
      /* already released */
    }
    post({ type: 'stopped' });
  }
}

ctx.onmessage = async (ev: MessageEvent<MainToWorker>) => {
  const msg = ev.data;
  try {
    switch (msg.type) {
      case 'init':
        await init(msg.wasmPath, msg.modelPath, msg.targetFps, msg.delegate);
        break;

      case 'start-stream':
        void consume(msg.stream);
        break;

      case 'push-bitmap': {
        // Fallback path: throttling already happened on the main thread.
        try {
          infer(msg.bitmap, cameraTime(msg.t, performance.now()));
        } finally {
          msg.bitmap.close();
        }
        break;
      }

      case 'stop':
        running = false;
        landmarker?.close();
        landmarker = null;
        break;
    }
  } catch (e) {
    fail((e as Error).message ?? String(e));
  }
};
