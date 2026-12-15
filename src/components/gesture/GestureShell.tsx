"use client";

import { useEffect, useRef, useState } from "react";
import type Lenis from "lenis";
import { GestureEngine, type GestureEvent, type Hand, type Mode } from "@/lib/gestures";

/**
 * Touch-free mode. The site runs in a full-screen frame; this shell watches a
 * hand through the camera and drives the frame: move, click, scroll and zoom.
 * Zoom magnifies the frame itself, so nothing inside the site has to know.
 *
 * Camera frames are processed in the browser and never leave the device.
 */

type Status = "idle" | "loading" | "on" | "error";
type Inner = Window & typeof globalThis & { __lenis?: Lenis | null };
type Api = { start: () => void; stop: () => void; resetZoom: () => void; home: () => void };

const REMEMBER = "vd-gestures";
const MAX_ZOOM = 4;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

const labels: Record<Mode, string> = {
  none: "Show your hand to the camera",
  point: "Pointing",
  pinch: "Pinched: let go to click, lean to scroll",
  scroll: "Scrolling",
  zoom: "Zooming",
};

const HAND_LINES = [
  [0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
];

export default function GestureShell() {
  const frame = useRef<HTMLIFrameElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const sketch = useRef<HTMLCanvasElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const ripple = useRef<HTMLDivElement>(null);
  const api = useRef<Api | null>(null);

  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const [mode, setMode] = useState<Mode>("none");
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

    const engine = new GestureEngine();
    const view = { z: 1, tx: 0, ty: 0 };
    let pending = 0; // scroll still to be applied, px
    const want = { vx: 0, vy: 0 }; // scroll speed asked for by the hand, viewports per second
    const going = { vx: 0, vy: 0 }; // speed right now, eased toward `want`
    let alive = true;
    let running = false;
    let stream: MediaStream | null = null;
    let tracker: { detectForVideo: (v: HTMLVideoElement, t: number) => { landmarks: Hand[] }; close: () => void } | null = null;
    let trackRaf = 0;
    let lastFrame = -1;
    let shownZoom = 100;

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

    const zoomBy = (factor: number, fx: number, fy: number) => {
      let z = clamp(view.z * factor, 1, MAX_ZOOM);
      if (factor < 1 && z < 1.03) z = 1;
      view.tx = fx - ((fx - view.tx) * z) / view.z;
      view.ty = fy - ((fy - view.ty) * z) / view.z;
      view.z = z;
      fit();
      paint();
    };

    // While magnified a drag pans the picture; whatever runs past its edge scrolls the page.
    const drag = (dx: number, dy: number) => {
      view.tx = clamp(view.tx + dx, innerWidth * (1 - view.z), 0);
      const want = view.ty + dy;
      view.ty = clamp(want, innerHeight * (1 - view.z), 0);
      pending -= (want - view.ty) / view.z;
      paint();
    };

    const point = (x: number, y: number, pinched: boolean) => {
      const r = ring.current;
      if (r) {
        r.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        r.dataset.pinched = pinched ? "1" : "0";
      }
      // let the site feel a mouse there: its own cursor and hover labels follow the hand
      const w = inner();
      if (!w) return;
      const p = toInner(x, y);
      const el = w.document.elementFromPoint(p.x, p.y) ?? w.document.body;
      el?.dispatchEvent(new w.PointerEvent("pointermove", { bubbles: true, clientX: p.x, clientY: p.y, pointerType: "mouse", pointerId: 1, isPrimary: true, view: w }));
    };

    const click = (x: number, y: number) => {
      ripple.current?.animate(
        [
          { transform: `translate3d(${x}px, ${y}px, 0) scale(0.3)`, opacity: 0.9 },
          { transform: `translate3d(${x}px, ${y}px, 0) scale(1.6)`, opacity: 0 },
        ],
        { duration: 450, easing: "ease-out" },
      );
      const w = inner();
      if (!w) return;
      const p = toInner(x, y);
      const el = w.document.elementFromPoint(p.x, p.y);
      if (!el) return;
      const at = { bubbles: true, cancelable: true, composed: true, clientX: p.x, clientY: p.y, view: w, button: 0 };
      const ptr = { ...at, pointerType: "mouse", pointerId: 1, isPrimary: true };
      el.dispatchEvent(new w.PointerEvent("pointerdown", { ...ptr, buttons: 1 }));
      el.dispatchEvent(new w.MouseEvent("mousedown", { ...at, buttons: 1 }));
      el.dispatchEvent(new w.PointerEvent("pointerup", ptr));
      el.dispatchEvent(new w.MouseEvent("mouseup", at));
      (el.closest("input, textarea, select, [contenteditable='true']") as HTMLElement | null)?.focus();
      el.dispatchEvent(new w.MouseEvent("click", at));
    };

    const handle = (events: GestureEvent[]) => {
      for (const e of events) {
        if (e.type === "move") point(e.x * innerWidth, e.y * innerHeight, e.pinched);
        else if (e.type === "rate") { want.vx = e.vx; want.vy = e.vy; }
        else if (e.type === "zoom") zoomBy(e.factor, e.x * innerWidth, e.y * innerHeight);
        else if (e.type === "click") click(e.x * innerWidth, e.y * innerHeight);
        else if (e.type === "mode") {
          setMode(e.mode);
          if (ring.current) ring.current.style.opacity = e.mode === "none" ? "0" : "1";
        }
      }
    };

    // ease the scroll out over a few frames; the camera only reports ~30 times a second
    let scrollRaf = 0;
    let lastTick = performance.now();
    const glide = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTick) / 1000));
      lastTick = now;
      const k = Math.min(1, dt * 9);
      going.vx += (want.vx - going.vx) * k;
      going.vy += (want.vy - going.vy) * k;
      if (Math.abs(going.vx) > 0.005 || Math.abs(going.vy) > 0.005) drag(going.vx * innerWidth * dt, going.vy * innerHeight * dt);
      if (Math.abs(pending) > 0.5) {
        const step = pending * 0.35;
        pending -= step;
        const w = inner();
        const l = w?.__lenis;
        if (l) l.scrollTo(l.scroll + step, { immediate: true, force: true });
        else w?.scrollBy(0, step);
      } else pending = 0;
      scrollRaf = requestAnimationFrame(glide);
    };
    scrollRaf = requestAnimationFrame(glide);

    const draw = (hands: Hand[]) => {
      const c = sketch.current;
      const g = c?.getContext("2d");
      if (!c || !g) return;
      g.clearRect(0, 0, c.width, c.height);
      g.lineWidth = 2;
      for (const h of hands) {
        g.strokeStyle = "rgba(255,255,255,.75)";
        g.beginPath();
        for (const [a, b] of HAND_LINES) {
          g.moveTo(h[a].x * c.width, h[a].y * c.height);
          g.lineTo(h[b].x * c.width, h[b].y * c.height);
        }
        g.stroke();
        g.fillStyle = "#e6007e";
        for (const i of [4, 8]) {
          g.beginPath();
          g.arc(h[i].x * c.width, h[i].y * c.height, 5, 0, Math.PI * 2);
          g.fill();
        }
      }
    };

    const track = () => {
      if (!running) return;
      const v = video.current;
      if (v && tracker && v.readyState >= 2 && v.currentTime !== lastFrame) {
        lastFrame = v.currentTime;
        const now = performance.now();
        const hands = tracker.detectForVideo(v, now).landmarks ?? [];
        draw(hands);
        handle(engine.update(hands, now, v.videoWidth / v.videoHeight || 4 / 3));
      }
      trackRaf = requestAnimationFrame(track);
    };

    const stop = () => {
      running = false;
      cancelAnimationFrame(trackRaf);
      stream?.getTracks().forEach((t) => t.stop());
      stream = null;
      if (video.current) video.current.srcObject = null;
      handle(engine.update([], performance.now() + 1000));
      try { localStorage.setItem(REMEMBER, "0"); } catch {}
      if (alive) setStatus("idle");
    };

    const start = async () => {
      if (running) return;
      setStatus("loading");
      setError("");
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("This browser cannot open a camera here.");
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
        });
        if (!tracker) {
          const { FilesetResolver, HandLandmarker } = await import("@mediapipe/tasks-vision");
          const files = await FilesetResolver.forVisionTasks("/mediapipe/wasm");
          const make = (delegate: "GPU" | "CPU") =>
            HandLandmarker.createFromOptions(files, {
              baseOptions: { modelAssetPath: "/mediapipe/hand_landmarker.task", delegate },
              runningMode: "VIDEO",
              numHands: 2,
              minHandDetectionConfidence: 0.6,
              minHandPresenceConfidence: 0.6,
              minTrackingConfidence: 0.6,
            });
          tracker = (await make("GPU").catch(() => make("CPU"))) as unknown as typeof tracker;
        }
        if (!alive) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const v = video.current!;
        v.srcObject = stream;
        await v.play();
        if (sketch.current) {
          sketch.current.width = v.videoWidth || 640;
          sketch.current.height = v.videoHeight || 480;
        }
        running = true;
        try { localStorage.setItem(REMEMBER, "1"); } catch {}
        setStatus("on");
        trackRaf = requestAnimationFrame(track);
      } catch (e) {
        stream?.getTracks().forEach((t) => t.stop());
        stream = null;
        const name = (e as Error)?.name;
        setError(
          name === "NotAllowedError" ? "The camera is blocked. Allow it for this site in the address bar, then try again."
          : name === "NotFoundError" || name === "OverconstrainedError" ? "No camera was found on this device."
          : name === "NotReadableError" ? "The camera is in use by another app."
          : `Could not start hand tracking. ${(e as Error)?.message ?? ""}`,
        );
        setStatus("error");
      }
    };

    api.current = {
      start,
      stop,
      resetZoom: () => { view.z = 1; view.tx = view.ty = 0; paint(); },
      home: () => {
        view.z = 1; view.tx = view.ty = 0; paint();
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
      feed: (hands: Hand[], t?: number, aspect?: number) => handle(engine.update(hands, t ?? performance.now(), aspect)),
      view,
    };

    return () => {
      alive = false;
      running = false;
      cancelAnimationFrame(trackRaf);
      cancelAnimationFrame(scrollRaf);
      clearInterval(sync);
      window.removeEventListener("resize", onResize);
      stream?.getTracks().forEach((t) => t.stop());
      tracker?.close();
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

      {/* the hand's pointer */}
      <div ref={ring} aria-hidden className="group pointer-events-none absolute left-0 top-0 opacity-0 transition-opacity duration-200" data-pinched="0">
        <div className="-ml-5 -mt-5 flex h-10 w-10 items-center justify-center rounded-full border-2 border-white shadow-[0_0_0_1.5px_rgba(26,19,32,.55),0_4px_14px_rgba(0,0,0,.35)] transition-transform duration-150 group-data-[pinched=1]:scale-[0.55] group-data-[pinched=1]:bg-[#e6007e]">
          <span className="h-1.5 w-1.5 rounded-full bg-white shadow-[0_0_0_1.5px_rgba(26,19,32,.55)]" />
        </div>
      </div>
      <div ref={ripple} aria-hidden className="pointer-events-none absolute left-0 top-0 opacity-0">
        <div className="-ml-7 -mt-7 h-14 w-14 rounded-full border-[3px] border-[#e6007e]" />
      </div>

      {/* control panel */}
      <div className="absolute left-3 top-1/2 w-[188px] -translate-y-1/2 overflow-hidden rounded-2xl border border-white/15 bg-[#1a1320]/90 text-white shadow-[0_20px_60px_-15px_rgba(0,0,0,.6)] backdrop-blur-xl">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left">
          <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em]">
            <span className={`h-2 w-2 rounded-full ${on ? "bg-[#2e9b3a]" : status === "loading" ? "animate-pulse bg-[#f5c400]" : "bg-white/35"}`} />
            Gestures
          </span>
          <span aria-hidden className="text-white/60">{open ? "–" : "+"}</span>
        </button>

        <div className={`relative aspect-[4/3] w-full bg-black ${on ? "" : "hidden"}`}>
          <video ref={video} muted playsInline className="absolute inset-0 h-full w-full -scale-x-100 object-cover" />
          <canvas ref={sketch} className="absolute inset-0 h-full w-full -scale-x-100" />
        </div>

        {on ? (
          <p aria-live="polite" className="border-t border-white/10 px-3 py-2 text-[12px] font-medium">
            {labels[mode]}
            {zoom !== 100 ? <span className="text-white/60"> · {zoom}%</span> : null}
          </p>
        ) : null}

        {open ? (
          <div className="border-t border-white/10 px-3 py-3">
            {status === "error" ? <p role="alert" className="mb-3 text-[12px] leading-snug text-[#ffb4a8]">{error}</p> : null}
            <ul className="space-y-1.5 text-[12px] leading-snug text-white/80">
              <li><b className="font-semibold text-white">Move</b> your hand to point</li>
              <li><b className="font-semibold text-white">Pinch</b> thumb and finger, let go, to click</li>
              <li><b className="font-semibold text-white">Pinch and hold</b>, raise or lower your hand a little to scroll. Further is faster</li>
              <li><b className="font-semibold text-white">Pinch both hands</b>, pull apart to zoom</li>
            </ul>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {on ? (
                <button type="button" onClick={() => api.current?.stop()} className={`${btn} bg-white/12 hover:bg-white/20`}>Turn off</button>
              ) : (
                <button type="button" disabled={status === "loading"} onClick={() => api.current?.start()} className={`${btn} bg-[#e6007e] hover:bg-[#c4006b] disabled:opacity-60`}>
                  {status === "loading" ? "Starting…" : "Start camera"}
                </button>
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
