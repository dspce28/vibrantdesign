/**
 * Typed message protocol between the main thread and the vision worker.
 * Every message is discriminated on `type` so both sides stay exhaustive.
 */
import type { CaptureMode, Delegate, HandFrame } from '../types';

export interface WorkerInit {
  type: 'init';
  /** Absolute URL of the directory holding the MediaPipe wasm files. */
  wasmPath: string;
  /** Absolute URL of the hand_landmarker .task model. */
  modelPath: string;
  /** Upper bound on inference rate. Frames arriving faster are dropped. */
  targetFps: number;
  /**
   * 'auto' tries the GPU first and falls back to CPU if it fails or hangs.
   * 'CPU' skips the GPU entirely: used after a GPU start hung on this device.
   */
  delegate: 'auto' | 'CPU';
}

/** Chromium path: a transferred stream of VideoFrames. */
export interface WorkerStartStream {
  type: 'start-stream';
  stream: ReadableStream;
}

/** Fallback path: one ImageBitmap pumped from the main thread. */
export interface WorkerPushBitmap {
  type: 'push-bitmap';
  bitmap: ImageBitmap;
  /** When the camera took the picture, in ms on any steady clock; null if unknown. */
  t: number | null;
}

export interface WorkerStop {
  type: 'stop';
}

export type MainToWorker =
  | WorkerInit
  | WorkerStartStream
  | WorkerPushBitmap
  | WorkerStop;

export interface WorkerReady {
  type: 'ready';
  delegate: Delegate;
  /** Model + wasm load time in ms. */
  loadMs: number;
}

export interface WorkerFrame {
  type: 'frame';
  frame: HandFrame;
  /** Inference FPS, averaged over the last second. */
  fps: number;
  /** Camera frames dropped since the last report, because of throttling. */
  dropped: number;
}

/** Startup milestones, so the UI can say what it is waiting for. */
export type WorkerStage = 'download' | 'gpu' | 'cpu';

export interface WorkerProgress {
  type: 'progress';
  stage: WorkerStage;
  /** Download progress, 0-100. Only for the download stage. */
  percent?: number;
}

export interface WorkerError {
  type: 'error';
  message: string;
  fatal: boolean;
}

export interface WorkerStopped {
  type: 'stopped';
}

export type WorkerToMain =
  | WorkerReady
  | WorkerProgress
  | WorkerFrame
  | WorkerError
  | WorkerStopped;

/** Feature detection, kept here so the worker and host agree on one answer. */
export function detectCaptureMode(): CaptureMode {
  return typeof globalThis.MediaStreamTrackProcessor === 'function'
    ? 'track-processor'
    : 'bitmap-pump';
}
