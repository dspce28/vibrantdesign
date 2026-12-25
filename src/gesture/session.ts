/**
 * Main-thread orchestrator: owns camera permission, wires the stream into the
 * worker, and re-publishes results. Holds no DOM references, so the future
 * extension can reuse it verbatim.
 */
import type { CaptureMode, Delegate, HandFrame } from './types';
import { detectCaptureMode } from './worker/protocol';
import type { MainToWorker, WorkerToMain } from './worker/protocol';

export interface SessionStats {
  fps: number;
  inferenceMs: number;
  dropped: number;
  delegate: Delegate;
  captureMode: CaptureMode;
  loadMs: number;
}

/** What startup is waiting on, for the UI. */
export type StartStage =
  | { kind: 'camera' }
  | { kind: 'download'; percent: number }
  | { kind: 'gpu' }
  | { kind: 'cpu' };

export interface SessionOptions {
  targetFps?: number;
  onFrame: (frame: HandFrame, stats: SessionStats) => void;
  onError: (message: string, fatal: boolean) => void;
  onReady: (stats: SessionStats) => void;
  onStage?: (stage: StartStage) => void;
}

/**
 * Resolved lazily: this module is imported by client components that Next also
 * renders on the server, where `location` does not exist.
 */
const assetUrl = (path: string) => new URL(path, location.origin).href;

/**
 * Startup watchdogs. Every stage has a deadline, so startup ends in "running",
 * a fallback, or an error that names the stage. Never an endless spinner.
 */
const CAMERA_TIMEOUT_MS = 20_000;
const CAMERA_FALLBACK_TIMEOUT_MS = 90_000;
const DOWNLOAD_STALL_MS = 20_000;
/** Longer than the worker's own 8s GPU timeout: this one catches a blocked thread. */
const GPU_WATCHDOG_MS = 15_000;
const CPU_WATCHDOG_MS = 20_000;

/**
 * Start the camera deadline only once permission is granted: a person reading
 * the permission prompt is not a hung camera. Where the Permissions API cannot
 * report on the camera (Firefox), fall back to a generous fixed deadline.
 */
async function cameraDeadline(arm: (ms: number) => void) {
  try {
    const status = await navigator.permissions.query({
      name: 'camera' as PermissionName,
    });
    if (status.state === 'granted') return arm(CAMERA_TIMEOUT_MS);
    status.addEventListener('change', () => {
      if (status.state === 'granted') arm(CAMERA_TIMEOUT_MS);
    });
  } catch {
    arm(CAMERA_FALLBACK_TIMEOUT_MS);
  }
}

/** Remembered per device: once a GPU start has hung, never try it again. */
const CPU_ONLY_KEY = 'gesture-cpu-only';

function cpuOnly(): boolean {
  try {
    return localStorage.getItem(CPU_ONLY_KEY) === '1';
  } catch {
    return false;
  }
}

function rememberCpuOnly() {
  try {
    localStorage.setItem(CPU_ONLY_KEY, '1');
  } catch {
    /* private mode; we simply retry the GPU next visit */
  }
}

export class GestureSession {
  private worker: Worker | null = null;
  private stream: MediaStream | null = null;
  private video: HTMLVideoElement | null = null;
  private pumpTimer = 0;
  private watchdog = 0;
  private modelReady = false;
  private capturing = false;
  private stopped = false;
  private readonly opts: Required<Pick<SessionOptions, 'targetFps'>> &
    SessionOptions;

  private stats: SessionStats = {
    fps: 0,
    inferenceMs: 0,
    dropped: 0,
    delegate: 'CPU',
    captureMode: 'bitmap-pump',
    loadMs: 0,
  };

  constructor(opts: SessionOptions) {
    this.opts = { targetFps: 30, ...opts };
  }

  private static createWorker(): Worker {
    // The `new Worker(new URL(...), { type: 'module' })` shape is what both of
    // Next's bundlers recognise and emit as a separate module-worker chunk.
    // MediaPipe's wasm glue expects importScripts(), which a module worker
    // lacks; the worker patches that in itself. See vision.worker.ts.
    return new Worker(new URL('./worker/vision.worker.ts', import.meta.url), {
      type: 'module',
      name: 'gesture-vision',
    });
  }

  get captureMode(): CaptureMode {
    return this.stats.captureMode;
  }

  /** The live camera stream, for a preview. Null until the camera is open. */
  get preview(): MediaStream | null {
    return this.stream;
  }

  /** Width over height of the camera picture (4:3 until the camera says otherwise). */
  get aspect(): number {
    const s = this.stream?.getVideoTracks()[0]?.getSettings();
    return s?.width && s?.height ? s.width / s.height : 4 / 3;
  }

  async start(): Promise<void> {
    if (this.worker) return;

    // getUserMedia is unavailable on insecure origins; say so plainly rather
    // than letting it surface as a confusing NotAllowedError.
    if (!window.isSecureContext) {
      this.opts.onError(
        'Camera needs HTTPS (or localhost). This page is on an insecure origin.',
        true
      );
      return;
    }

    // On Android a raw camera frame can arrive lying on its side: the phone's rotation is applied when the
    // picture is shown, not in the frame. Pictures taken from a <video> are always upright.
    this.stats.captureMode = /Android/i.test(navigator.userAgent) ? 'bitmap-pump' : detectCaptureMode();
    // Model and camera load in parallel; frames flow once both are ready.
    this.spawnWorker(cpuOnly() ? 'CPU' : 'auto');
    await this.openCamera();
  }

  private spawnWorker(delegate: 'auto' | 'CPU') {
    this.worker?.terminate();
    this.modelReady = false;
    const worker = GestureSession.createWorker();
    this.worker = worker;
    worker.onmessage = (ev: MessageEvent<WorkerToMain>) => {
      if (this.worker === worker) this.handle(ev.data);
    };
    worker.onerror = (ev) => {
      if (this.worker === worker) this.fatal(`Hand tracker failed to load: ${ev.message}`);
    };
    this.send({
      type: 'init',
      wasmPath: assetUrl('/mediapipe/wasm'),
      modelPath: assetUrl('/mediapipe/models/hand_landmarker.task'),
      targetFps: this.opts.targetFps,
      delegate,
    });
    this.arm(DOWNLOAD_STALL_MS, () =>
      this.fatal('The hand model did not start downloading. Check your connection and try again.')
    );
  }

  private async openCamera() {
    this.opts.onStage?.({ kind: 'camera' });
    let timer = 0;
    let gaveUp = false;
    let settled = false;
    try {
      const request = navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          // The size every webcam has natively. The tracker scales the picture
          // down itself, so more pixels would only cost time.
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: this.opts.targetFps, max: this.opts.targetFps },
        },
        audio: false,
      });
      // A late stream (after we gave up, or after stop) must still be released.
      request.then(
        (stream) => {
          if (gaveUp || this.stopped) stream.getTracks().forEach((t) => t.stop());
        },
        () => {}
      );
      const timedOut = new Promise<never>((_, reject) => {
        void cameraDeadline((ms) => {
          if (settled) return;
          timer = window.setTimeout(() => {
            gaveUp = true;
            reject(new DOMException('timeout', 'TimeoutError'));
          }, ms);
        });
      });
      this.stream = await Promise.race([request, timedOut]);
    } catch (e) {
      const err = e as DOMException;
      const message =
        err.name === 'NotAllowedError'
          ? 'Camera permission denied. Gesture control is off; everything else still works.'
          : err.name === 'TimeoutError'
            ? 'The camera did not respond. If another app (Zoom, Teams, Meet) is using it, close that app and try again.'
            : err.name === 'NotReadableError'
              ? 'The camera is busy. Close any other app using it (Zoom, Teams, Meet) and try again.'
              : err.name === 'NotFoundError'
                ? 'No camera found on this device.'
                : `Camera unavailable: ${err.message}`;
      this.fatal(message);
      return;
    } finally {
      settled = true;
      clearTimeout(timer);
    }
    if (this.stopped) {
      this.stream?.getTracks().forEach((t) => t.stop());
      this.stream = null;
      return;
    }
    this.maybeBegin();
  }

  /** Start capture once the model is loaded and the camera is open. */
  private maybeBegin() {
    if (!this.modelReady || !this.stream || this.capturing || this.stopped) return;
    this.capturing = true;
    // Phones take the camera away for a call or another app. (Our own stop() does not fire this.)
    this.stream.getVideoTracks()[0]?.addEventListener('ended', () => {
      if (!this.stopped) this.fatal('The camera was switched off by this device. Press Start camera to go on.');
    });
    document.addEventListener('visibilitychange', this.onVisible);
    if (this.stats.captureMode === 'track-processor') {
      this.startTrackProcessor();
    } else {
      void this.startBitmapPump();
    }
    this.opts.onReady(this.stats);
  }

  /** Coming back from another app: phones pause the video the pictures are taken from. */
  private readonly onVisible = () => {
    if (document.visibilityState === 'visible') this.video?.play().catch(() => {});
  };

  private arm(ms: number, onExpire: () => void) {
    clearTimeout(this.watchdog);
    this.watchdog = window.setTimeout(onExpire, ms);
  }

  private disarm() {
    clearTimeout(this.watchdog);
    this.watchdog = 0;
  }

  private fatal(message: string) {
    this.disarm();
    this.opts.onError(message, true);
  }

  /** Chromium: hand the worker a stream of VideoFrames and get out of the way. */
  private startTrackProcessor() {
    const track = this.stream!.getVideoTracks()[0];
    const processor = new MediaStreamTrackProcessor({ track });
    const readable = processor.readable;
    this.worker!.postMessage({ type: 'start-stream', stream: readable }, [
      readable as unknown as Transferable,
    ]);
  }

  /**
   * Safari/Firefox: no MediaStreamTrackProcessor, so the main thread has to
   * grab frames. createImageBitmap is async and the bitmap is transferred, so
   * the main thread still never runs inference -- it only copies pixels.
   *
   * Where the browser can say when a new camera frame is on screen, one picture
   * is taken per camera frame. A plain timer drifts against the camera and so
   * takes some frames twice and skips others, which reads as a hand that
   * stutters.
   */
  private async startBitmapPump() {
    const video = document.createElement('video');
    video.srcObject = this.stream;
    video.muted = true;
    video.playsInline = true;
    // Some phone browsers stop decoding a video that is not on the page: keep it there, out of sight.
    video.setAttribute('aria-hidden', 'true');
    video.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0.01;pointer-events:none';
    document.body.appendChild(video);
    try {
      await video.play();
    } catch (e) {
      video.remove();
      if (!this.stopped) this.fatal(`The camera picture could not be shown: ${(e as Error).message}`);
      return;
    }
    if (this.stopped) {
      video.remove();
      return;
    }
    this.video = video;

    let busy = false;
    const grab = async (t: number | null) => {
      if (busy || !this.worker || video.readyState < 2) return;
      busy = true;
      try {
        const bitmap = await createImageBitmap(video);
        this.worker?.postMessage({ type: 'push-bitmap', bitmap, t }, [bitmap]);
      } catch {
        /* transient decode hiccup; the next frame will retry */
      } finally {
        busy = false;
      }
    };

    if (typeof video.requestVideoFrameCallback === 'function') {
      // Skip frames only when the camera runs clearly faster than asked for.
      const minInterval = (1000 / this.opts.targetFps) * 0.6;
      let last = -Infinity;
      const onFrame = (now: number, meta: VideoFrameCallbackMetadata) => {
        if (this.stopped || this.video !== video) return;
        const t = meta.captureTime ?? meta.presentationTime ?? now;
        if (t - last >= minInterval) {
          last = t;
          void grab(t);
        }
        video.requestVideoFrameCallback(onFrame);
      };
      video.requestVideoFrameCallback(onFrame);
      return;
    }

    this.pumpTimer = window.setInterval(() => void grab(null), 1000 / this.opts.targetFps);
  }

  private handle(msg: WorkerToMain) {
    switch (msg.type) {
      case 'progress':
        if (msg.stage === 'download') {
          this.opts.onStage?.({ kind: 'download', percent: msg.percent ?? 0 });
          // A stall, not a slow line, is the failure: re-arm on every chunk.
          this.arm(DOWNLOAD_STALL_MS, () =>
            this.fatal('The hand model download stalled. Check your connection and try again.')
          );
        } else if (msg.stage === 'gpu') {
          this.opts.onStage?.({ kind: 'gpu' });
          // If the GPU start blocks the worker thread outright, the worker's
          // own timeout cannot fire. Restart it on CPU and remember the choice.
          this.arm(GPU_WATCHDOG_MS, () => {
            rememberCpuOnly();
            this.spawnWorker('CPU');
          });
        } else {
          this.opts.onStage?.({ kind: 'cpu' });
          this.arm(CPU_WATCHDOG_MS, () =>
            this.fatal('Hand tracking could not start on this device. Try Chrome or Edge on a laptop or desktop.')
          );
        }
        break;

      case 'ready':
        this.disarm();
        this.stats = {
          ...this.stats,
          delegate: msg.delegate,
          loadMs: msg.loadMs,
        };
        this.modelReady = true;
        if (!this.stream) this.opts.onStage?.({ kind: 'camera' });
        this.maybeBegin();
        break;

      case 'frame':
        this.stats = {
          ...this.stats,
          fps: msg.fps,
          dropped: msg.dropped,
          inferenceMs: msg.frame.inferenceMs,
        };
        this.opts.onFrame(msg.frame, this.stats);
        break;

      case 'error':
        this.opts.onError(msg.message, msg.fatal);
        break;

      case 'stopped':
        break;
    }
  }

  private send(msg: MainToWorker, transfer: Transferable[] = []) {
    this.worker?.postMessage(msg, transfer);
  }

  stop() {
    this.stopped = true;
    this.disarm();
    document.removeEventListener('visibilitychange', this.onVisible);
    if (this.pumpTimer) {
      clearInterval(this.pumpTimer);
      this.pumpTimer = 0;
    }
    this.send({ type: 'stop' });
    this.worker?.terminate();
    this.worker = null;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.video?.remove();
    this.video = null;
  }
}
