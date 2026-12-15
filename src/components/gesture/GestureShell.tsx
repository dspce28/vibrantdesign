"use client";

import { useEffect, useRef, useState } from "react";
import type Lenis from "lenis";
import { analyze } from "@/gesture/analysis";
import { PointingDetector } from "@/gesture/pointing";
import { PointerTracker } from "@/gesture/pointer";
import { TapDetector } from "@/gesture/tap";
import { ZoomDetector } from "@/gesture/zoom";
import { GestureSession, type StartStage } from "@/gesture/session";
import type { Landmark } from "@/gesture/types";

/**
 * Touch-free mode. The site runs in a full-screen frame; this shell watches a
 * hand through the camera and drives the frame: aim, click, scroll and zoom.
 * Zoom magnifies the frame itself, so nothing inside the site has to know.
 *
 * The hand reading comes from src/gesture (the engine from the gesture-website
 * project, tuned on recordings of real hands): tracking runs in a worker, the
 * cursor is relative like a touchpad, scrolling is a held finger tilt, a click
 * is a double tap and zoom is a held pinch.
 *
 * Camera frames are processed in the browser and never leave the device.
 */

type Status = "idle" | "loading" | "on" | "error";
type Mode = "no-hand" | "rest" | "aim" | "scroll-up" | "scroll-down" | "tap" | "zoom-hold" | "zoom-armed" | "zooming";
type Inner = Window & typeof globalThis & { __lenis?: Lenis | null };
type Api = { start: () => void; stop: () => void; resetZoom: () => void; home: () => void };

const REMEMBER = "vd-gestures";
const MAX_ZOOM = 4;
const CLICKABLE = "a,button,[role=button],[onclick],input,select,textarea,label,summary";
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

const labels: Record<Mode, string> = {
  "no-hand": "Show your hand to the camera",
  rest: "Hand seen",
  aim: "Aiming",
  "scroll-up": "Scrolling up",
  "scroll-down": "Scrolling down",
  tap: "Tap…",
  "zoom-hold": "Keep pinching to zoom…",
  "zoom-armed": "Now open your fingers a little and pause",
  zooming: "Zooming: spread or close your fingers",
};

const stageText = (s: StartStage | null) =>
  !s ? "Starting…"
  : s.kind === "camera" ? "Waiting for the camera…"
  : s.kind === "download" ? `Loading hand tracking ${Math.round(s.percent)}%`
  : "Starting hand tracking…";

const HAND_LINES = [
  [0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
];

export default function GestureShell() {
  const frame = useRef<HTMLIFrameElement>(null);
  const sketch = useRef<HTMLCanvasElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const ripple = useRef<HTMLDivElement>(null);
  const api = useRef<Api | null>(null);

  const [status, setStatus] = useState<Status>("idle");
  const [stage, setStage] = useState<StartStage | null>(null);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<Mode>("no-hand");
  const [zoom, setZoom] = useState(100);
  const [open, setOpen] = useState(true);

  useEffect(() => {
    // which page to open: /gesture/?p=/projects/
    const p = new URLSearchParams(location.search).get("p") ?? "/";
    const ok = p.startsWith("/") && !p.startsWith("//") && !p.startsWith("/gesture");
    if (frame.current) frame.current.src = ok ? p : "/";

    const root = document.documentElement;
    const prevOverflow = root.style.overflow;
    root.style.overflow = "hidden";

    // ── the hand readers ─────────────────────────────────────────────────────
    const pointing = new PointingDetector();
    const tap = new TapDetector();
    const pointer = new PointerTracker(innerWidth, innerHeight);
    // this zoom magnifies the picture, so there is nothing below 100%
    const zoomer = new ZoomDetector({ min: 1, max: MAX_ZOOM });
    let session: GestureSession | null = null;
    let alive = true;
    let shownMode: Mode = "no-hand";
    let shownZoom = 100;
    let hand: Landmark[] | null = null;
    let handSeen = false;

    // ── the view: how the site's frame is magnified and where ────────────────
    const view = { z: 1, tx: 0, ty: 0 };
    let pending = 0; // scroll still to be applied, px
    let speed = 0; // scroll speed asked for by the hand, px/s (positive: down the page)
    let speedAt = 0;
    let going = 0;

    const inner = (): Inner | null => {
      try {
        const w = frame.current?.contentWindow as Inner | null | undefined;
        if (w && w.document) return w;
      } catch {
        /* the frame went to another site: nothing to drive */
      }
      return null;
    };

    const paint = () => {
      const f = frame.current;
      // no 3D layer: the browser then redraws the magnified page sharp instead of stretching a bitmap
      if (f) f.style.transform = view.z === 1 ? "" : `translate(${view.tx}px, ${view.ty}px) scale(${view.z})`;
      const pct = Math.round(view.z * 100);
      if (pct !== shownZoom) setZoom((shownZoom = pct));
    };
    const fit = () => {
      view.tx = clamp(view.tx, innerWidth * (1 - view.z), 0);
      view.ty = clamp(view.ty, innerHeight * (1 - view.z), 0);
    };
    /** Shell coordinates to coordinates inside the (possibly magnified) site. */
    const toInner = (x: number, y: number) => ({ x: (x - view.tx) / view.z, y: (y - view.ty) / view.z });
    const toShell = (x: number, y: number) => ({ x: x * view.z + view.tx, y: y * view.z + view.ty });

    const zoomTo = (level: number, fx: number, fy: number) => {
      const z = clamp(level, 1, MAX_ZOOM);
      view.tx = fx - ((fx - view.tx) * z) / view.z;
      view.ty = fy - ((fy - view.ty) * z) / view.z;
      view.z = z;
      fit();
      paint();
    };

    /** Move the content by dy px. While magnified this pans the picture first; the rest scrolls the page. */
    const travel = (dy: number) => {
      const want = view.ty + dy;
      view.ty = clamp(want, innerHeight * (1 - view.z), 0);
      pending -= (want - view.ty) / view.z;
      if (view.z !== 1) paint();
    };

    const click = (x: number, y: number) => {
      const w = inner();
      let at = { x, y };
      let el: Element | null = null;
      if (w) {
        let p = toInner(x, y);
        el = w.document.elementFromPoint(p.x, p.y);
        // snap to a control the click nearly hit: it absorbs the last few pixels of aim
        const hit = el?.closest(CLICKABLE);
        if (hit) {
          const r = hit.getBoundingClientRect();
          if (r.width <= 460 && r.height <= 240) {
            p = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
            el = w.document.elementFromPoint(p.x, p.y) ?? el;
            at = toShell(p.x, p.y);
          }
        }
        if (el) {
          const o = { bubbles: true, cancelable: true, composed: true, clientX: p.x, clientY: p.y, view: w, button: 0 };
          const ptr = { ...o, pointerType: "mouse", pointerId: 1, isPrimary: true };
          el.dispatchEvent(new w.PointerEvent("pointerdown", { ...ptr, buttons: 1 }));
          el.dispatchEvent(new w.MouseEvent("mousedown", { ...o, buttons: 1 }));
          el.dispatchEvent(new w.PointerEvent("pointerup", ptr));
          el.dispatchEvent(new w.MouseEvent("mouseup", o));
          (el.closest("input, textarea, select, [contenteditable='true']") as HTMLElement | null)?.focus({ preventScroll: true });
          el.dispatchEvent(new w.MouseEvent("click", o));
        }
      }
      ripple.current?.animate(
        [
          { transform: `translate3d(${at.x}px, ${at.y}px, 0) scale(0.3)`, opacity: 0.9 },
          { transform: `translate3d(${at.x}px, ${at.y}px, 0) scale(1.6)`, opacity: 0 },
        ],
        { duration: 450, easing: "ease-out" },
      );
    };

    const show = (m: Mode) => {
      if (m !== shownMode) setMode((shownMode = m));
    };

    /** One tracked frame in, side effects out. Shared by the camera and tests. */
    const handleFrame = (landmarks: Landmark[] | null, t: number) => {
      hand = landmarks;
      const r = ring.current;
      if (!landmarks) {
        pointing.reset();
        zoomer.reset();
        tap.reset();
        pointer.release();
        handSeen = false;
        if (r) r.style.opacity = "0";
        show("no-hand");
        return;
      }
      handSeen = true;
      const m = analyze(landmarks);

      // Zoom first: once a held pinch arms it, it owns the hand until released.
      const z = zoomer.update(m.pinch, m.pose === "open", t);
      if (z.changed) zoomTo(z.zoom, pointer.position.x, pointer.position.y);
      const zoomBusy = zoomer.busy;

      const point = pointing.update(m, t);
      const tapped = zoomBusy ? (tap.reset(), null) : tap.update(m.pinch, t);

      // Scroll only from a clean pointing pose: not while pinching (a tap bends
      // the index, which would read as pointing down) and not while zooming.
      const pinching = !!tapped?.closed || z.phase === "holding";
      if (!zoomBusy && !pinching && point.direction !== "neutral") {
        speed = point.scrollVelocity;
        speedAt = performance.now();
      } else speed = 0;

      // The cursor moves whenever the hand is not doing something else; a tilt
      // or a tap parks it, so the click lands where it was aimed.
      const aiming = !zoomBusy && !pinching && point.direction === "neutral";
      pointer.update(m.knuckle, m.handSize, t, aiming, innerWidth, innerHeight);

      if (tapped?.clicked) {
        // aim from before the fingers folded: they drift while closing
        const aim = pointer.aimAt(tap.config.aimLookbackMs, performance.now());
        click(aim.x, aim.y);
      }

      if (r) {
        r.style.opacity = "1";
        r.dataset.state = zoomBusy ? "zoom" : pinching ? "pinch" : tapped?.pending ? "half" : "";
      }
      show(
        z.phase === "zooming" ? "zooming"
        : z.phase === "armed" ? "zoom-armed"
        : z.phase === "holding" && z.progress > 0.75 ? "zoom-hold"
        : tapped?.closed ? "tap"
        : point.direction === "up" ? "scroll-up"
        : point.direction === "down" ? "scroll-down"
        : aiming ? "aim"
        : "rest",
      );
    };

    // ── render loop: cursor, scroll and the hand sketch, at the display's rate ──
    let raf = 0;
    let lastTick = performance.now();
    let sent = { x: -1, y: -1 };
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0, (now - lastTick) / 1000)) || 0.016;
      lastTick = now;

      pointer.step(dt, now);
      const { x, y } = pointer.position;
      if (ring.current) ring.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      // let the site feel a mouse there: its own cursor and hover labels follow the hand
      if (handSeen && (Math.abs(x - sent.x) > 0.5 || Math.abs(y - sent.y) > 0.5)) {
        sent = { x, y };
        const w = inner();
        if (w) {
          const p = toInner(x, y);
          const el = w.document.elementFromPoint(p.x, p.y) ?? w.document.body;
          el?.dispatchEvent(new w.PointerEvent("pointermove", { bubbles: true, clientX: p.x, clientY: p.y, pointerType: "mouse", pointerId: 1, isPrimary: true, view: w }));
        }
      }

      // a tilt that stopped being reported (hand gone, tracking stalled) must not keep scrolling
      if (now - speedAt > 250) speed = 0;
      going += (speed - going) * Math.min(1, dt * 9);
      if (Math.abs(going) > 2) travel(-going * dt);
      if (Math.abs(pending) > 0.5) {
        const step = pending * 0.35;
        pending -= step;
        const w = inner();
        const l = w?.__lenis;
        if (l) l.scrollTo(l.scroll + step, { immediate: true, force: true });
        else w?.scrollBy(0, step);
      } else pending = 0;

      const c = sketch.current;
      const g = c?.getContext("2d");
      if (c && g) {
        g.clearRect(0, 0, c.width, c.height);
        if (hand) {
          g.lineWidth = 2;
          g.strokeStyle = "rgba(255,255,255,.8)";
          g.beginPath();
          for (const [a, b] of HAND_LINES) {
            g.moveTo(hand[a].x * c.width, hand[a].y * c.height);
            g.lineTo(hand[b].x * c.width, hand[b].y * c.height);
          }
          g.stroke();
          g.fillStyle = "#e6007e";
          for (const i of [4, 8]) {
            g.beginPath();
            g.arc(hand[i].x * c.width, hand[i].y * c.height, 5, 0, Math.PI * 2);
            g.fill();
          }
        }
      }
    };
    raf = requestAnimationFrame(tick);

    const stop = () => {
      session?.stop();
      session = null;
      handleFrame(null, performance.now());
      speed = 0;
      try { localStorage.setItem(REMEMBER, "0"); } catch {}
      if (alive) {
        setStage(null);
        setStatus("idle");
      }
    };

    const start = async () => {
      if (session) return;
      setStatus("loading");
      setError("");
      setStage(null);
      const s = new GestureSession({
        targetFps: 30,
        onStage: (st) => alive && setStage(st),
        onReady: () => {
          if (!alive) return;
          try { localStorage.setItem(REMEMBER, "1"); } catch {}
          setStage(null);
          setStatus("on");
        },
        onFrame: (f) => handleFrame(f.landmarks, f.t),
        onError: (message, fatal) => {
          if (!alive) return;
          setError(message);
          if (fatal) {
            session?.stop();
            session = null;
            setStage(null);
            setStatus("error");
          }
        },
      });
      session = s;
      await s.start();
    };

    const resetZoom = () => {
      zoomer.setLevel(1);
      view.z = 1;
      view.tx = view.ty = 0;
      paint();
    };

    api.current = {
      start,
      stop,
      resetZoom,
      home: () => {
        resetZoom();
        const w = inner();
        if (w) w.location.href = "/";
        else if (frame.current) frame.current.src = "/";
      },
    };

    // a kiosk that had it on keeps it on after a reload
    try { if (localStorage.getItem(REMEMBER) === "1") start(); } catch {}

    // keep the address in step with the page inside, so a reload returns to it
    const sync = setInterval(() => {
      const w = inner();
      if (!w) return;
      const here = w.location.pathname + w.location.search;
      const want = `/gesture/?p=${encodeURIComponent(here)}`;
      if (w.location.protocol !== "about:" && location.pathname + location.search !== want) history.replaceState(null, "", want);
    }, 1000);

    const onResize = () => { fit(); paint(); };
    window.addEventListener("resize", onResize);

    // lets a test (or another input device) feed hand landmarks without a camera
    (window as unknown as { __vdGestures?: unknown }).__vdGestures = {
      feed: (landmarks: Landmark[] | null, t?: number) => handleFrame(landmarks, t ?? performance.now()),
      view,
      pointer,
    };

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      clearInterval(sync);
      window.removeEventListener("resize", onResize);
      session?.stop();
      session = null;
      root.style.overflow = prevOverflow;
      api.current = null;
      delete (window as unknown as { __vdGestures?: unknown }).__vdGestures;
    };
  }, []);

  const on = status === "on";
  const btn = "rounded-full px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors";
  return (
    <div className="fixed inset-0 z-[1000] overflow-hidden bg-[#1a1320] [&_button]:!cursor-pointer" style={{ cursor: "auto" }}>
      <iframe
        ref={frame}
        title="Vibrant Designs"
        allow="autoplay; fullscreen; xr-spatial-tracking; gyroscope; accelerometer"
        className="absolute inset-0 h-full w-full origin-top-left border-0 bg-[#f3eee6]"
      />

      {/* the hand's cursor: squeezes on a tap, half-fills after the first tap of two, turns gold while zooming */}
      <div ref={ring} aria-hidden className="group pointer-events-none absolute left-0 top-0 opacity-0 transition-opacity duration-200" data-state="">
        <div className="-ml-5 -mt-5 flex h-10 w-10 items-center justify-center rounded-full border-2 border-white shadow-[0_0_0_1.5px_rgba(26,19,32,.55),0_4px_14px_rgba(0,0,0,.35)] transition-[transform,background-color] duration-150 group-data-[state=half]:bg-[#e6007e]/45 group-data-[state=pinch]:scale-[0.55] group-data-[state=pinch]:bg-[#e6007e] group-data-[state=zoom]:scale-125 group-data-[state=zoom]:bg-[#f5c400]/60">
          <span className="h-1.5 w-1.5 rounded-full bg-white shadow-[0_0_0_1.5px_rgba(26,19,32,.55)]" />
        </div>
      </div>
      <div ref={ripple} aria-hidden className="pointer-events-none absolute left-0 top-0 opacity-0">
        <div className="-ml-7 -mt-7 h-14 w-14 rounded-full border-[3px] border-[#e6007e]" />
      </div>

      {/* control panel */}
      <div className="absolute left-3 top-1/2 w-[204px] -translate-y-1/2 overflow-hidden rounded-2xl border border-white/15 bg-[#1a1320]/90 text-white shadow-[0_20px_60px_-15px_rgba(0,0,0,.6)] backdrop-blur-xl">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left">
          <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em]">
            <span className={`h-2 w-2 rounded-full ${on ? "bg-[#2e9b3a]" : status === "loading" ? "animate-pulse bg-[#f5c400]" : "bg-white/35"}`} />
            Gestures
          </span>
          <span aria-hidden className="text-white/60">{open ? "–" : "+"}</span>
        </button>

        {/* what the tracker sees of the hand, mirrored like a mirror */}
        <canvas ref={sketch} width={320} height={240} className={`aspect-[4/3] w-full -scale-x-100 bg-black/60 ${on ? "" : "hidden"}`} />

        {on || status === "loading" ? (
          <p aria-live="polite" className="border-t border-white/10 px-3 py-2 text-[12px] font-medium leading-snug">
            {on ? labels[mode] : stageText(stage)}
            {on && zoom !== 100 ? <span className="text-white/60"> · {zoom}%</span> : null}
          </p>
        ) : null}

        {open ? (
          <div className="border-t border-white/10 px-3 py-3">
            {error ? <p role="alert" className="mb-3 text-[12px] leading-snug text-[#ffb4a8]">{error}</p> : null}
            <ul className="space-y-2 text-[12px] leading-snug text-white/80">
              <li><b className="font-semibold text-white">Aim:</b> move your hand, like a touchpad</li>
              <li><b className="font-semibold text-white">Scroll:</b> index finger out, other fingers curled. Tilt it up or down and hold</li>
              <li><b className="font-semibold text-white">Click:</b> double-tap thumb and index fingertip</li>
              <li><b className="font-semibold text-white">Zoom:</b> pinch and hold, open to a “C” and pause, then spread or close. Open your palm to finish</li>
            </ul>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {on || status === "loading" ? (
                <button type="button" onClick={() => api.current?.stop()} className={`${btn} bg-white/12 hover:bg-white/20`}>Turn off</button>
              ) : (
                <button type="button" onClick={() => api.current?.start()} className={`${btn} bg-[#e6007e] hover:bg-[#c4006b]`}>Start camera</button>
              )}
              {zoom !== 100 ? (
                <button type="button" onClick={() => api.current?.resetZoom()} className={`${btn} bg-white/12 hover:bg-white/20`}>Reset zoom</button>
              ) : null}
              <button type="button" onClick={() => api.current?.home()} className={`${btn} bg-white/12 hover:bg-white/20`}>Home</button>
            </div>
            <p className="mt-3 text-[10.5px] leading-snug text-white/50">Video stays on this device.</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
