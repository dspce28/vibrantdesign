"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type Lenis from "lenis";
import type { AirGesture } from "@/gesture/air/decoder";
import { DEMOS } from "@/gesture/air/demos";
import { AirEngine } from "@/gesture/air/engine";
import type { AirModelData } from "@/gesture/air/model";
import { HandPointer } from "@/gesture/air/pointer";
import { GestureSession, type SessionStats, type StartStage } from "@/gesture/session";
import type { Landmark } from "@/gesture/types";
import GestureDemo from "./GestureDemo";

/**
 * Touch-free mode: the site, driven like a phone held at arm's length.
 *
 *   flick the fingers up or down   the page glides, as after a swipe
 *   poke with the index finger     a click, on whatever the pointer has lit up
 *   spread two fingers             zoom in around the pointer; again, back out
 *
 * Anything can also be pressed by holding the pointer still on it: slower than
 * a poke, but it cannot be missed. The panel shows each gesture as a small
 * moving picture of a recorded hand, because the words alone are not enough.
 *
 * The site runs in a full-screen frame; this shell watches a hand through the
 * camera and drives the frame. Zoom magnifies the frame itself, so nothing
 * inside the site has to know.
 *
 * Reading the hand is src/gesture: a tracker in a worker, and a small model
 * (src/gesture/air) that was trained on recordings of real people making these
 * gestures at a webcam. Camera frames are processed in the browser and never
 * leave the device.
 */

type Status = "idle" | "loading" | "on" | "error";
type Inner = Window & typeof globalThis & { __lenis?: Lenis | null };
type Api = { start: () => void; stop: () => void; zoom: (dir: 1 | -1 | 0) => void; home: () => void; back: () => void; report: () => string };
type Kind = "flick" | "tap" | "zoom";
type Hot = { el: Element; shell: boolean; d: number };

const REMEMBER = "vd-gestures";
const MODEL_URL = "/models/air-gestures.json";
/** What the panel's - and + buttons step through. */
const ZOOM_STEPS = [1, 1.5, 2, 3];
/** A zoom gesture magnifies to this, or puts a magnified page back to 1. */
const ZOOM_GESTURE = 2;
/** After a zoom gesture, more zoom events are the same movement finishing: ignored for this long (ms). */
const ZOOM_SETTLE = 1500;
/** One flick moves the page by this share of the screen... */
const FLICK_SCREENS = 0.8;
/** ...and the glide dies away with this time constant (s), like a page let go after a swipe. */
const GLIDE_TAU = 0.26;
const CLICKABLE = "a[href],button,[role=button],[role=link],[role=tab],[role=menuitem],[onclick],input,select,textarea,label,summary";
/** How far from a control the pointer may be and still mean it (px). */
const SNAP = 56;
/** While a tap or a zoom plays out, the pointer stays where it was for this long (ms). */
const HOLD = { tap: 300, "zoom-in": 400, "zoom-out": 400 };
/** A flick throws the whole hand: the pointer waits until the hand has stopped, this long at least and at most (ms). */
const FLICK_HOLD = { min: 450, max: 1200 };
/** A tap belongs where the hand rested just before it, as long as that is this near (share of the screen's width). */
const RECALL_REACH = 0.2;
/** A control up to this size (px) is pressed in its middle. */
const SMALL = { w: 460, h: 240 };
/**
 * Holding still: the pointer is brought to a control (it came at least `travel` px in the
 * `within` ms before), stays within `still` px for `wait` ms, a ring then fills for `fill` ms, and
 * the control is pressed. A pointer that was merely left near a button, or drifted there, presses
 * nothing. Nor does one that got there while the hand was coming into view or finishing a
 * gesture: only what the hand does after it has stopped once counts as bringing the pointer
 * somewhere. After a press the pointer has to go `leave` px away before the next one, so nothing
 * is pressed twice and a new page is not pressed just for appearing under it.
 *
 * A big control (a project card) takes `bigWait` and `bigFill` instead: on a page of cards there
 * is always one under the pointer. It is not pressed this way at all while the page is magnified,
 * where a hand rests to look, nor when it covers most of the screen.
 */
const DWELL = { travel: 90, within: 1500, still: 40, wait: 600, fill: 1000, leave: 70, bigWait: 1000, bigFill: 1400 };
/** The fingertips marked in the panel's moving pictures: the ones that make each gesture. */
const TIPS = { flick: [8, 12, 16, 20], tap: [8], zoom: [4, 8] };
/** The commit this build was made from, where the host says (Vercel does). It heads the report. */
const BUILD = process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local";
const SAID: Record<AirGesture, string> = { "flick-up": "↑", "flick-down": "↓", tap: "Click", "zoom-in": "Zoom in", "zoom-out": "Zoom out" };
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

const stageText = (s: StartStage | null) =>
  !s ? "Starting…"
  : s.kind === "camera" ? "Waiting for the camera…"
  : s.kind === "download" ? `Loading hand tracking ${Math.round(s.percent)}%`
  : "Starting hand tracking…";

/** A phone, upright or on its side: too small for the panel to stay open beside the page. */
const COMPACT = "(max-width: 639px), (max-height: 500px)";
const watchCompact = (changed: () => void) => {
  const m = matchMedia(COMPACT);
  m.addEventListener("change", changed);
  return () => m.removeEventListener("change", changed);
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
  const halo = useRef<HTMLDivElement>(null);
  const ripple = useRef<HTMLDivElement>(null);
  const filling = useRef<HTMLSpanElement>(null);
  const toast = useRef<HTMLDivElement>(null);
  const meterFlick = useRef<HTMLSpanElement>(null);
  const meterTap = useRef<HTMLSpanElement>(null);
  const meterZoom = useRef<HTMLSpanElement>(null);
  const api = useRef<Api | null>(null);

  const [status, setStatus] = useState<Status>("idle");
  const [stage, setStage] = useState<StartStage | null>(null);
  const [error, setError] = useState("");
  const [seen, setSeen] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [open, setOpen] = useState(true);
  const [speed, setSpeed] = useState<{ fps: number; delegate: string } | null>(null);
  const [shape, setShape] = useState(4 / 3);
  const [copied, setCopied] = useState(false);
  const [report, setReport] = useState<string | null>(null);
  const compact = useSyncExternalStore(watchCompact, () => matchMedia(COMPACT).matches, () => false);

  useEffect(() => {
    // which page to open: /gesture/?p=/projects/
    const p = new URLSearchParams(location.search).get("p") ?? "/";
    const ok = p.startsWith("/") && !p.startsWith("//") && !p.startsWith("/gesture");
    if (frame.current) frame.current.src = ok ? p : "/";

    const root = document.documentElement;
    const prevOverflow = root.style.overflow;
    root.style.overflow = "hidden";

    // ── reading the hand ─────────────────────────────────────────────────────
    const pointer = new HandPointer();
    let engine: AirEngine | null = null;
    let session: GestureSession | null = null;
    let stats: SessionStats | null = null;
    let alive = true;
    let aspect = 4 / 3;
    let hand: Landmark[] | null = null;
    let handAt = -Infinity; // when a hand was last seen, on the page's clock
    const fired: { gesture: AirGesture | "hold"; at: number; x: number; y: number }[] = [];

    // A count of what happened, for when something does not respond: what was recognised, and what the
    // model half saw (its level for a gesture rose past 0.2 and fell again without anything firing).
    // Also how often the tracker lost the hand and found it again within 0.6 s (`lost`), and how many of
    // those gaps were too long for the reader to bridge (`lostLong`): a tracker that keeps blinking is
    // the first thing to rule out.
    const fresh = () => ({
      since: performance.now(),
      frames: 0,
      hand: 0,
      palm: 0,
      had: false,
      lastHand: 0,
      lost: 0,
      lostLong: 0,
      fired: { "flick-up": 0, "flick-down": 0, tap: 0, "zoom-in": 0, "zoom-out": 0, hold: 0 } as Record<AirGesture | "hold", number>,
      near: { flick: [], tap: [], zoom: [] } as Record<Kind, number[]>,
      bump: { flick: { peak: 0, hit: false }, tap: { peak: 0, hit: false }, zoom: { peak: 0, hit: false } } as Record<Kind, { peak: number; hit: boolean }>,
    });
    let diag = fresh();
    const note = (landmarks: Landmark[] | null, t: number, any: boolean) => {
      diag.frames++;
      if (landmarks) {
        if (!diag.had && diag.hand > 0 && t - diag.lastHand < 600) {
          diag.lost++;
          if (t - diag.lastHand > 140) diag.lostLong++;
        }
        diag.had = true;
        diag.lastHand = t;
        diag.hand++;
        diag.palm += Math.max(Math.hypot((landmarks[0].x - landmarks[9].x) * aspect, landmarks[0].y - landmarks[9].y), 1.3 * Math.hypot((landmarks[5].x - landmarks[17].x) * aspect, landmarks[5].y - landmarks[17].y));
      } else diag.had = false;
      const lv = engine?.levels;
      if (!lv) return;
      const now: Record<Kind, number> = { flick: Math.max(lv["flick-up"], lv["flick-down"]), tap: lv.tap, zoom: Math.max(lv["zoom-in"], lv["zoom-out"]) };
      for (const k of ["flick", "tap", "zoom"] as const) {
        const b = diag.bump[k];
        if (any) b.hit = true;
        b.peak = Math.max(b.peak, now[k]);
        if (now[k] < 0.1) {
          if (b.peak >= 0.2 && !b.hit) diag.near[k] = [...diag.near[k].slice(-11), b.peak];
          b.peak = 0;
          b.hit = false;
        }
      }
    };
    const describe = () => {
      const secs = Math.max(1, Math.round((performance.now() - diag.since) / 1000));
      const v = video.current;
      const nearly = (k: Kind) => (diag.near[k].length ? `, ${diag.near[k].length} nearly (${diag.near[k].map((p) => p.toFixed(2)).join(" ")})` : ", 0 nearly");
      const f = diag.fired;
      const tracking = stats ? `tracking ${stats.fps} a second on ${stats.delegate} (${Math.round(stats.inferenceMs)} ms a picture)` : "no picture analysed yet";
      return [
        `Vibrant Designs gestures, build ${BUILD}`,
        `camera ${v?.videoWidth ?? 0}x${v?.videoHeight ?? 0}, ${tracking}, screen ${innerWidth}x${innerHeight}`,
        diag.hand
          ? `hand in view ${Math.round((100 * diag.hand) / diag.frames)}% of ${secs} s, palm ${Math.round((100 * diag.palm) / diag.hand)}% of the picture's height, lost for a moment ${diag.lost}× (${diag.lostLong}× for over 0.13 s)`
          : `no hand seen in ${secs} s`,
        `scroll: ${f["flick-up"]} up and ${f["flick-down"]} down recognised${nearly("flick")}`,
        `click: ${f.tap} pokes recognised${nearly("tap")}; ${f.hold} by holding still`,
        `zoom: ${f["zoom-in"] + f["zoom-out"]} recognised${nearly("zoom")}`,
      ].join("\n");
    };

    const ready = fetch(MODEL_URL)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<AirModelData>;
      })
      .then((data) => {
        engine = new AirEngine(data);
      })
      .catch(() => {
        engine = null;
      });

    // ── the view: how the site's frame is magnified, and the glide left over from a flick ──
    const view = { z: 1, tx: 0, ty: 0 };
    let zoomGoal = 1;
    /** When the last zoom gesture counted, on the tracker's clock (ms). */
    let zoomedAt = -Infinity;
    let shownZoom = 100;
    let painted = "";
    /** Page pixels still to glide; positive is down the page. */
    let left = 0;
    let carry = 0;
    /** The pointer as drawn. It eases after the tracked one, so 30 hand positions a second look like 60. */
    const shown = { x: innerWidth / 2, y: innerHeight / 2, on: false };
    /** The spot the magnified view is centred on. It follows the pointer lazily, or the page would shiver. */
    const lens = { x: innerWidth / 2, y: innerHeight / 2 };
    let hot: Hot | null = null;
    /** Where the pointer settled on the lit control, and since when. */
    let rest: { el: Element | null; x: number; y: number; since: number; brought: boolean } = { el: null, x: 0, y: 0, since: 0, brought: false };
    /** Where the pointer has been lately: tells a pointer that was brought somewhere from one that was left there. */
    const trail: { at: number; x: number; y: number }[] = [];
    /** Where the last press was made. Holding still does nothing until the pointer has left this spot. */
    let pressed: { x: number; y: number } | null = null;
    let heldAt = -Infinity;
    /** Has the hand stopped since it came into view or made a gesture? Until then it is not bringing the pointer anywhere. */
    let settled = false;
    let probedAt = 0;
    let sent = { x: -1, y: -1 };

    const inner = (): Inner | null => {
      try {
        const w = frame.current?.contentWindow as Inner | null | undefined;
        if (w && w.document) return w;
      } catch {
        /* the frame went to another site: nothing to drive */
      }
      return null;
    };

    /** Shell coordinates to coordinates inside the (possibly magnified) site. */
    const toInner = (x: number, y: number) => ({ x: (x - view.tx) / view.z, y: (y - view.ty) / view.z });

    const paint = () => {
      // no 3D layer: the browser then redraws the magnified page sharp instead of stretching a bitmap
      const css = view.z === 1 ? "" : `translate(${view.tx.toFixed(2)}px, ${view.ty.toFixed(2)}px) scale(${view.z.toFixed(4)})`;
      if (css !== painted && frame.current) frame.current.style.transform = painted = css;
      const pct = Math.round(zoomGoal * 100);
      if (pct !== shownZoom) setZoom((shownZoom = pct));
    };

    /** Scroll the page by dy pixels. False when it is already at that end. */
    const scrollPage = (dy: number): boolean => {
      const w = inner();
      if (!w) return false;
      const l = w.__lenis;
      if (l) {
        const to = clamp(l.scroll + dy, 0, l.limit);
        if (Math.abs(to - l.scroll) < 0.01) return false;
        l.scrollTo(to, { immediate: true, force: true });
        return true;
      }
      const el = w.document.scrollingElement;
      if (!el) return false;
      if ((dy > 0 && el.scrollTop >= el.scrollHeight - el.clientHeight - 1) || (dy < 0 && el.scrollTop <= 0)) return false;
      carry += dy;
      const whole = Math.trunc(carry);
      carry -= whole;
      if (whole) w.scrollBy(0, whole);
      return true;
    };

    const say = (text: string) => {
      const t = toast.current;
      if (!t) return;
      t.textContent = text;
      t.animate([{ opacity: 0, transform: "translate(-50%, 6px)" }, { opacity: 1, transform: "translate(-50%, 0)", offset: 0.15 }, { opacity: 1, transform: "translate(-50%, 0)", offset: 0.7 }, { opacity: 0, transform: "translate(-50%, 0)" }], { duration: 900, easing: "ease-out" });
    };

    /** A flick: the page takes off and glides to a stop. A second flick the same way adds to it. */
    const glide = (dir: 1 | -1) => {
      const step = (innerHeight * FLICK_SCREENS) / view.z;
      left = (Math.sign(left) === dir ? left : 0) + dir * step;
    };

    /** The end of the page: a small nudge shows the flick was understood. */
    const bump = (dir: number) =>
      frame.current?.animate([{ translate: "0 0" }, { translate: `0 ${-dir * 16}px` }, { translate: "0 0" }], { duration: 320, easing: "cubic-bezier(.2,.8,.3,1)" });

    const zoomTo = (next: number, x: number, y: number) => {
      if (view.z <= 1.001 && next > 1) {
        lens.x = x;
        lens.y = y;
      }
      zoomGoal = next;
    };
    /** The panel's buttons: one step in or out, or 0 for no magnification. */
    const zoomBy = (dir: 1 | -1 | 0, x: number, y: number) => {
      const i = ZOOM_STEPS.reduce((best, z, k) => (Math.abs(z - zoomGoal) < Math.abs(ZOOM_STEPS[best] - zoomGoal) ? k : best), 0);
      zoomTo(dir === 0 ? 1 : ZOOM_STEPS[clamp(i + dir, 0, ZOOM_STEPS.length - 1)], x, y);
    };

    // ── what the pointer is on ───────────────────────────────────────────────
    const rectOf = (h: { el: Element; shell: boolean }) => {
      const r = h.el.getBoundingClientRect();
      return h.shell
        ? { x: r.left, y: r.top, w: r.width, h: r.height }
        : { x: r.left * view.z + view.tx, y: r.top * view.z + view.ty, w: r.width * view.z, h: r.height * view.z };
    };
    const away = (r: { x: number; y: number; w: number; h: number }, x: number, y: number) =>
      Math.hypot(Math.max(r.x - x, 0, x - r.x - r.w), Math.max(r.y - y, 0, y - r.y - r.h));

    /** The control at one point of the screen: one of this shell's own buttons, or something clickable in the site. */
    const controlAt = (x: number, y: number): { el: Element; shell: boolean } | null => {
      if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return null;
      const top = document.elementFromPoint(x, y);
      if (!top) return null;
      if (top !== frame.current) {
        const b = top.closest("button");
        return b ? { el: b, shell: true } : null;
      }
      const w = inner();
      if (!w) return null;
      const q = toInner(x, y);
      const el = w.document.elementFromPoint(q.x, q.y)?.closest(CLICKABLE);
      return el ? { el, shell: false } : null;
    };

    /** Everything clickable in the site. Asked for many times a second, so the list is kept for a moment. */
    let known: { at: number; doc: Document | null; els: Element[] } = { at: 0, doc: null, els: [] };
    const clickables = (w: Inner) => {
      const now = performance.now();
      if (known.doc !== w.document || now - known.at > 400) known = { at: now, doc: w.document, els: Array.from(w.document.querySelectorAll(CLICKABLE)) };
      return known.els;
    };

    /** The control the pointer means: the one it is on, else the nearest within reach that is really there to be pressed. */
    const find = (x: number, y: number): Hot | null => {
      const on = controlAt(x, y);
      if (on) return { ...on, d: 0 };
      let best: Hot | null = null;
      const consider = (el: Element, shell: boolean) => {
        const r = rectOf({ el, shell });
        if (r.w < 2 || r.h < 2) return;
        const d = away(r, x, y);
        if (d > SNAP || (best && d >= best.d)) return;
        // its point nearest the pointer: is this control what a press there would reach, not something lying over it?
        const nx = clamp(x, r.x + Math.min(3, r.w / 2), r.x + r.w - Math.min(3, r.w / 2));
        const ny = clamp(y, r.y + Math.min(3, r.h / 2), r.y + r.h - Math.min(3, r.h / 2));
        if (controlAt(nx, ny)?.el === el) best = { el, shell, d };
      };
      for (const b of document.querySelectorAll("button")) consider(b, true);
      const w = inner();
      if (w) for (const el of clickables(w)) consider(el, false);
      return best;
    };

    const stillThere = (h: Hot) => h.el.isConnected && (h.shell || h.el.ownerDocument === inner()?.document);

    const aimAt = (x: number, y: number) => {
      const next = find(x, y);
      if (hot && stillThere(hot) && next && next.el !== hot.el) {
        // two controls side by side: stay with the one already lit unless the other is clearly meant
        const d = away(rectOf(hot), x, y);
        if (next.d > 0 && d <= SNAP && next.d > d - 12) return;
      }
      hot = next;
    };

    const click = (x: number, y: number) => {
      aimAt(x, y);
      pressed = { x, y };
      rest.el = null;
      let at = { x, y };
      if (hot && stillThere(hot)) {
        const r = rectOf(hot);
        // a small control is pressed in its middle; a big one where the pointer is
        at = r.w <= SMALL.w && r.h <= SMALL.h ? { x: r.x + r.w / 2, y: r.y + r.h / 2 } : { x: clamp(x, r.x + 4, r.x + r.w - 4), y: clamp(y, r.y + 4, r.y + r.h - 4) };
      }
      if (hot?.shell) (hot.el as HTMLElement).click();
      else {
        const w = inner();
        if (w) {
          const q = toInner(at.x, at.y);
          const deep = w.document.elementFromPoint(q.x, q.y);
          const el = hot && stillThere(hot) ? (deep && hot.el.contains(deep) ? deep : hot.el) : deep;
          if (el) {
            const o = { bubbles: true, cancelable: true, composed: true, clientX: q.x, clientY: q.y, view: w, button: 0 };
            const ptr = { ...o, pointerType: "mouse", pointerId: 1, isPrimary: true };
            el.dispatchEvent(new w.PointerEvent("pointerdown", { ...ptr, buttons: 1 }));
            el.dispatchEvent(new w.MouseEvent("mousedown", { ...o, buttons: 1 }));
            el.dispatchEvent(new w.PointerEvent("pointerup", ptr));
            el.dispatchEvent(new w.MouseEvent("mouseup", o));
            (el.closest("input, textarea, select, [contenteditable='true']") as HTMLElement | null)?.focus({ preventScroll: true });
            el.dispatchEvent(new w.MouseEvent("click", o));
          }
        }
      }
      ripple.current?.animate(
        [
          { transform: `translate3d(${at.x}px, ${at.y}px, 0) scale(0.3)`, opacity: 0.95 },
          { transform: `translate3d(${at.x}px, ${at.y}px, 0) scale(1.7)`, opacity: 0 },
        ],
        { duration: 480, easing: "ease-out" },
      );
      ring.current?.firstElementChild?.animate([{ transform: "scale(1)" }, { transform: "scale(0.55)" }, { transform: "scale(1)" }], { duration: 260, easing: "ease-out" });
    };

    const act = (gesture: AirGesture, t: number) => {
      // The gesture has moved the hand. The pointer goes back to where the hand rested before it
      // began, and stays there while the hand finishes and comes back.
      let at: { x: number; y: number };
      if (gesture === "flick-up" || gesture === "flick-down") at = pointer.settle(t, innerWidth, innerHeight, FLICK_HOLD.min, FLICK_HOLD.max);
      else {
        at = pointer.recall(t, innerWidth, innerHeight, innerWidth * RECALL_REACH);
        pointer.hold(t, HOLD[gesture]);
      }
      fired.push({ gesture, at: performance.now(), x: at.x, y: at.y });
      if (fired.length > 100) fired.shift();
      diag.fired[gesture]++;
      rest.el = null;
      trail.length = 0;
      settled = false;
      if (gesture === "flick-up") glide(1);
      else if (gesture === "flick-down") glide(-1);
      else if (gesture === "tap") {
        // a tap that lands just as holding still has pressed the button is the same press, not a second one
        if (performance.now() - heldAt < 700) return;
        click(at.x, at.y);
      } else {
        // Spreading and pinching cannot be told apart on real hands: most hands that spread close again
        // straight after, and a pinch begins with the fingers opening. In recordings of people asked to
        // zoom in or out, reading the direction from the hand got 6 in 10 right. So a zoom gesture carries
        // no direction: it magnifies a page that is not magnified and puts a magnified one back, and what
        // the hand does in the moment after belongs to the same gesture.
        if (t >= zoomedAt && t - zoomedAt < ZOOM_SETTLE) return;
        zoomedAt = t;
        const back = zoomGoal > 1;
        zoomTo(back ? 1 : ZOOM_GESTURE, at.x, at.y);
        say(back ? "Zoom out" : "Zoom in");
        return;
      }
      say(SAID[gesture]);
    };

    /** One tracked frame in, side effects out. Shared by the camera and tests. */
    const handleFrame = (landmarks: Landmark[] | null, t: number) => {
      hand = landmarks;
      const events = engine ? engine.push(landmarks, t, aspect) : [];
      if (landmarks) {
        pointer.update(landmarks, t, aspect, innerWidth, innerHeight, engine ? engine.shapeSpeed : 0);
        handAt = performance.now();
      } else pointer.release();
      note(landmarks, t, events.length > 0);
      for (const e of events) act(e.gesture, t);
    };

    // ── render loop: pointer, glide, zoom and the hand sketch, at the display's rate ──
    let raf = 0;
    let lastTick = performance.now();
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = clamp((now - lastTick) / 1000, 0.001, 0.05);
      lastTick = now;
      const live = now - handAt < 350;

      if (live) {
        if (!shown.on) {
          shown.x = pointer.x;
          shown.y = pointer.y;
        } else {
          const k = 1 - Math.exp(-dt / 0.045);
          shown.x += (pointer.x - shown.x) * k;
          shown.y += (pointer.y - shown.y) * k;
        }
      }
      if (live !== shown.on) {
        shown.on = live;
        if (ring.current) ring.current.style.opacity = live ? "1" : "0";
        setSeen(live);
        if (!live) hot = null;
        settled = false;
      }
      if (ring.current) ring.current.style.transform = `translate3d(${shown.x.toFixed(1)}px, ${shown.y.toFixed(1)}px, 0)`;

      // zoom eases to its step; the magnified view stays centred on the pointer
      view.z = Math.abs(zoomGoal - view.z) < 0.002 ? zoomGoal : view.z + (zoomGoal - view.z) * (1 - Math.exp(-dt / 0.1));
      if (view.z > 1) {
        if (live) {
          const k = 1 - Math.exp(-dt / 0.18);
          lens.x += (shown.x - lens.x) * k;
          lens.y += (shown.y - lens.y) * k;
        }
        view.tx = -(view.z - 1) * clamp(lens.x, 0, innerWidth);
        view.ty = -(view.z - 1) * clamp(lens.y, 0, innerHeight);
      } else view.tx = view.ty = 0;
      paint();

      // the glide left over from a flick
      if (left !== 0) {
        const step = Math.abs(left) < 0.5 ? left : left * (1 - Math.exp(-dt / GLIDE_TAU));
        left -= step;
        if (!scrollPage(step)) {
          if (Math.abs(left) > 30) bump(Math.sign(left));
          left = 0;
        }
      }

      if (live) {
        // light up what a tap would press
        if (now - probedAt > 80) {
          probedAt = now;
          aimAt(pointer.x, pointer.y);
        }
        // let the site feel a mouse there: its own cursor and hover effects follow the hand
        if (Math.abs(shown.x - sent.x) > 0.5 || Math.abs(shown.y - sent.y) > 0.5) {
          sent = { x: shown.x, y: shown.y };
          const w = inner();
          if (w && document.elementFromPoint(shown.x, shown.y) === frame.current) {
            const q = toInner(shown.x, shown.y);
            const el = w.document.elementFromPoint(q.x, q.y) ?? w.document.body;
            const o = { bubbles: true, clientX: q.x, clientY: q.y, view: w };
            el?.dispatchEvent(new w.PointerEvent("pointermove", { ...o, pointerType: "mouse", pointerId: 1, isPrimary: true }));
            el?.dispatchEvent(new w.MouseEvent("mousemove", o));
          }
        }
      }
      // Holding still on a control presses it: the sure way when a poke is not picked up.
      let fill = 0;
      if (pressed && Math.hypot(pointer.x - pressed.x, pointer.y - pressed.y) > DWELL.leave) pressed = null;
      if (live) {
        if (!settled && pointer.still && !pointer.held) settled = true;
        if (settled) trail.push({ at: now, x: pointer.x, y: pointer.y });
        while (trail.length && now - trail[0].at > DWELL.within) trail.shift();
      } else trail.length = 0;
      if (live && hot && stillThere(hot) && !pressed) {
        if (hot.el !== rest.el || Math.hypot(pointer.x - rest.x, pointer.y - rest.y) > DWELL.still) {
          const brought = trail.some((q) => Math.hypot(q.x - pointer.x, q.y - pointer.y) >= DWELL.travel) || (hot.el === rest.el && rest.brought);
          rest = { el: hot.el, x: pointer.x, y: pointer.y, since: now, brought };
        }
        const r = rectOf(hot);
        const small = r.w <= SMALL.w && r.h <= SMALL.h;
        const big = !small && zoomGoal <= 1 && view.z <= 1.001 && (r.w < innerWidth * 0.8 || r.h < innerHeight * 0.6);
        if (rest.brought && (small || big)) {
          fill = clamp((now - rest.since - (small ? DWELL.wait : DWELL.bigWait)) / (small ? DWELL.fill : DWELL.bigFill), 0, 1);
          if (fill >= 1) {
            fill = 0;
            fired.push({ gesture: "hold", at: now, x: rest.x, y: rest.y });
            diag.fired.hold++;
            heldAt = now;
            click(pointer.x, pointer.y);
            say("Click");
          }
        }
      } else rest.el = null;
      const fr = filling.current;
      if (fr) {
        fr.style.opacity = fill > 0 ? "1" : "0";
        if (fill > 0) fr.style.setProperty("--fill", `${Math.round(fill * 360)}deg`);
      }

      const h = halo.current;
      if (h) {
        if (hot && stillThere(hot)) {
          const r = rectOf(hot);
          h.style.opacity = "1";
          h.style.transform = `translate3d(${(r.x - 5).toFixed(1)}px, ${(r.y - 5).toFixed(1)}px, 0)`;
          h.style.width = `${(r.w + 10).toFixed(1)}px`;
          h.style.height = `${(r.h + 10).toFixed(1)}px`;
        } else {
          hot = null;
          h.style.opacity = "0";
        }
      }

      // how sure the model is, live: it shows a learner which movement registers
      const lv = engine?.levels;
      const bar = (el: HTMLSpanElement | null, v: number) => {
        if (el) el.style.transform = `scaleX(${live ? clamp(v, 0, 1).toFixed(2) : 0})`;
      };
      bar(meterFlick.current, lv ? Math.max(lv["flick-up"], lv["flick-down"]) : 0);
      bar(meterTap.current, lv ? lv.tap : 0);
      bar(meterZoom.current, lv ? Math.max(lv["zoom-in"], lv["zoom-out"]) : 0);

      const c = sketch.current;
      const g = c?.getContext("2d");
      if (c && g) {
        g.clearRect(0, 0, c.width, c.height);
        if (hand && live) {
          g.lineWidth = 2;
          g.strokeStyle = "rgba(255,255,255,.9)";
          g.beginPath();
          for (const [a, b] of HAND_LINES) {
            g.moveTo(hand[a].x * c.width, hand[a].y * c.height);
            g.lineTo(hand[b].x * c.width, hand[b].y * c.height);
          }
          g.stroke();
          g.fillStyle = "#e6007e";
          g.beginPath();
          g.arc(hand[8].x * c.width, hand[8].y * c.height, 5, 0, Math.PI * 2);
          g.fill();
        }
      }
    };
    raf = requestAnimationFrame(tick);

    // Nobody touches the screen in this mode, so a phone would dim and lock it. The browser drops the
    // lock whenever the page is hidden; it is asked for again when the page comes back.
    let lock: WakeLockSentinel | null = null;
    const stayAwake = async () => {
      if (!session || document.visibilityState !== "visible" || (lock && !lock.released)) return;
      try {
        const got = await navigator.wakeLock.request("screen");
        if (session && alive) lock = got;
        else got.release().catch(() => {});
      } catch {
        /* not supported, or refused to save battery */
      }
    };
    const letSleep = () => {
      lock?.release().catch(() => {});
      lock = null;
    };
    const onVisible = () => {
      if (document.visibilityState !== "visible" || !session) return;
      stayAwake();
      video.current?.play().catch(() => {});
    };
    document.addEventListener("visibilitychange", onVisible);

    /** The picture's shape as shown. Phones may report the camera's own shape, lying down, in the track's settings. */
    const seenAspect = () => {
      const v = video.current;
      return v?.videoWidth && v.videoHeight ? v.videoWidth / v.videoHeight : (session?.aspect ?? aspect);
    };

    const stop = () => {
      letSleep();
      session?.stop();
      session = null;
      stats = null;
      if (video.current) video.current.srcObject = null;
      handleFrame(null, performance.now());
      handAt = -Infinity;
      left = 0;
      engine?.reset();
      try { localStorage.setItem(REMEMBER, "0"); } catch {}
      if (alive) {
        setStage(null);
        setSpeed(null);
        setStatus("idle");
      }
    };

    const start = async () => {
      if (session) return;
      setStatus("loading");
      setError("");
      setStage(null);
      await ready;
      if (!alive || session) return;
      if (!engine) {
        setError("The gesture model could not be loaded. Check your connection and reload the page.");
        setStatus("error");
        return;
      }
      const s = new GestureSession({
        targetFps: 30,
        onStage: (st) => alive && setStage(st),
        onReady: () => {
          if (!alive) return;
          try { localStorage.setItem(REMEMBER, "1"); } catch {}
          diag = fresh();
          aspect = s.aspect;
          setShape(aspect);
          if (video.current) {
            video.current.srcObject = s.preview;
            video.current.play().catch(() => {});
          }
          setStage(null);
          setStatus("on");
          stayAwake();
          // on a phone the page needs the room: only the small camera picture stays
          if (matchMedia(COMPACT).matches) setOpen(false);
        },
        onFrame: (f, st) => {
          stats = st;
          handleFrame(f.landmarks, f.t);
        },
        onError: (message, fatal) => {
          if (!alive) return;
          setError(message);
          setOpen(true);
          if (fatal) {
            letSleep();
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

    api.current = {
      start,
      stop,
      zoom: (dir) => zoomBy(dir, shown.x, shown.y),
      home: () => {
        zoomBy(0, 0, 0);
        const w = inner();
        if (w) w.location.href = "/";
        else if (frame.current) frame.current.src = "/";
      },
      back: () => inner()?.history.back(),
      report: describe,
    };

    // a kiosk that had it on keeps it on after a reload
    try { if (localStorage.getItem(REMEMBER) === "1") start(); } catch {}

    const every = setInterval(() => {
      // keep the address in step with the page inside, so a reload returns to it
      const w = inner();
      if (w) {
        const here = w.location.pathname + w.location.search;
        const want = `/gesture/?p=${encodeURIComponent(here)}`;
        if (w.location.protocol !== "about:" && location.pathname + location.search !== want) history.replaceState(null, "", want);
      }
      if (session && stats) {
        setSpeed({ fps: stats.fps, delegate: stats.delegate });
        // a phone turned on its side changes the picture's shape
        const a = seenAspect();
        if (Math.abs(a - aspect) > 0.01) setShape((aspect = a));
      }
    }, 1000);

    // a new page inside starts unmagnified and at rest
    const el = frame.current;
    const onLoad = () => {
      zoomBy(0, 0, 0);
      left = 0;
      hot = null;
    };
    el?.addEventListener("load", onLoad);

    // lets a test (or another input device) feed hand landmarks without a camera
    (window as unknown as { __vdGestures?: unknown }).__vdGestures = {
      ready,
      feed: (landmarks: Landmark[] | null, t?: number) => handleFrame(landmarks, t ?? performance.now()),
      setAspect: (a: number) => (aspect = a),
      view,
      pointer,
      fired,
      levels: () => engine?.levels,
      hot: () => hot?.el ?? null,
      rest: () => rest,
      report: describe,
    };

    return () => {
      alive = false;
      letSleep();
      document.removeEventListener("visibilitychange", onVisible);
      cancelAnimationFrame(raf);
      clearInterval(every);
      el?.removeEventListener("load", onLoad);
      session?.stop();
      session = null;
      root.style.overflow = prevOverflow;
      api.current = null;
      delete (window as unknown as { __vdGestures?: unknown }).__vdGestures;
    };
  }, []);

  const on = status === "on";
  /** The report goes to the clipboard; where the browser will not allow that, it is shown to be copied by hand. */
  const copyReport = async () => {
    const text = api.current?.report() ?? "";
    try {
      await navigator.clipboard.writeText(text);
      setReport(null);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setReport(text);
    }
  };
  const slow = on && speed !== null && speed.fps > 0 && speed.fps < 14;
  /** On a phone with the camera running and the panel closed, only a small camera picture is left. */
  const mini = compact && on && !open;
  const dot = on ? (seen ? "bg-[#2e9b3a]" : "bg-[#f5c400]") : status === "loading" ? "animate-pulse bg-[#f5c400]" : "bg-white/35";
  const btn = "rounded-full px-3 py-1.5 max-sm:min-h-11 max-sm:min-w-10 max-sm:px-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors";
  const meter = "mt-1.5 block h-[3px] overflow-hidden rounded-full bg-white/12";
  const fill = "block h-full w-full origin-left scale-x-0 rounded-full bg-[#e6007e]";
  return (
    <div className="fixed inset-0 z-[1000] overflow-hidden bg-[#1a1320] [&_button]:!cursor-pointer" style={{ cursor: "auto" }}>
      <iframe
        ref={frame}
        title="Vibrant Designs"
        allow="autoplay; fullscreen; xr-spatial-tracking; gyroscope; accelerometer"
        className="absolute inset-0 h-full w-full origin-top-left border-0 bg-[#f3eee6]"
      />

      {/* what a tap would press */}
      <div ref={halo} aria-hidden className="pointer-events-none absolute left-0 top-0 rounded-xl border-2 border-[#e6007e] opacity-0 shadow-[0_0_0_4px_rgba(230,0,126,.22),0_0_24px_rgba(230,0,126,.35)] transition-opacity duration-150" />

      {/* the hand's pointer */}
      <div ref={ring} aria-hidden className="pointer-events-none absolute left-0 top-0 opacity-0 transition-opacity duration-200">
        <div className="-ml-5 -mt-5 flex h-10 w-10 items-center justify-center rounded-full border-2 border-white bg-[#e6007e]/15 shadow-[0_0_0_1.5px_rgba(26,19,32,.55),0_4px_14px_rgba(0,0,0,.35)]">
          <span className="h-1.5 w-1.5 rounded-full bg-white shadow-[0_0_0_1.5px_rgba(26,19,32,.55)]" />
        </div>
        {/* fills while the pointer is held still on a button; full means pressed */}
        <span
          ref={filling}
          className="absolute -left-[29px] -top-[29px] h-[58px] w-[58px] rounded-full opacity-0"
          style={{
            background: "conic-gradient(#e6007e var(--fill, 0deg), rgba(255,255,255,.28) 0)",
            mask: "radial-gradient(circle, transparent 22px, #000 23px)",
            WebkitMask: "radial-gradient(circle, transparent 22px, #000 23px)",
          }}
        />
      </div>
      <div ref={ripple} aria-hidden className="pointer-events-none absolute left-0 top-0 opacity-0">
        <div className="-ml-7 -mt-7 h-14 w-14 rounded-full border-[3px] border-[#e6007e]" />
      </div>

      {/* names the gesture that was just understood */}
      <div ref={toast} aria-hidden className="pointer-events-none absolute bottom-8 left-1/2 -translate-x-1/2 rounded-full bg-[#1a1320]/90 px-5 py-2 text-[15px] font-semibold text-white opacity-0 shadow-[0_10px_30px_-10px_rgba(0,0,0,.6)]" />

      {/* control panel: beside the page on a big screen; on a phone a sheet, and once the camera runs only its small picture */}
      <div
        data-gesture-panel
        className={`absolute border border-white/15 bg-[#1a1320]/90 text-white shadow-[0_20px_60px_-15px_rgba(0,0,0,.6)] backdrop-blur-xl [scrollbar-width:thin] ${
          mini
            ? "bottom-[max(1rem,env(safe-area-inset-bottom))] left-[max(0.75rem,env(safe-area-inset-left))] w-[76px] overflow-hidden rounded-xl"
            : compact
              ? "inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] mx-auto max-h-[calc(100dvh-1.5rem)] max-w-[480px] overflow-y-auto overflow-x-hidden overscroll-contain rounded-2xl"
              : "left-3 top-1/2 max-h-[calc(100dvh-1rem)] w-[236px] -translate-y-1/2 overflow-y-auto overflow-x-hidden overscroll-contain rounded-2xl"
        }`}
      >
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label={mini ? "Open gesture controls" : undefined}
          className={mini ? "absolute inset-0 z-10" : "flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left max-sm:py-3.5"}
        >
          {mini ? null : (
            <>
              <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em]">
                <span className={`h-2 w-2 rounded-full ${dot}`} />
                Gestures
              </span>
              <span aria-hidden className="text-white/60">{open ? "–" : "+"}</span>
            </>
          )}
        </button>

        {/* what the camera sees, as in a mirror, with the tracked hand drawn over it (out of the open sheet on a phone, but still playing) */}
        <div className={`${compact && !mini ? "absolute right-12 top-1 h-9 w-9 overflow-hidden rounded" : "relative w-full"} bg-black/60 ${on ? "" : "hidden"}`} style={compact && !mini ? undefined : { aspectRatio: shape }}>
          <video ref={video} muted playsInline className="absolute inset-0 h-full w-full -scale-x-100 object-fill opacity-75" />
          <canvas ref={sketch} width={320} height={240} className="absolute inset-0 h-full w-full -scale-x-100" />
        </div>

        {mini ? (
          <p aria-live="polite" className="flex items-center justify-center gap-1.5 px-1 py-1.5 text-center text-[10px] font-semibold leading-tight">
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />
            {slow ? "Slow" : seen ? "Hand seen" : "Show hand"}
          </p>
        ) : on || status === "loading" ? (
          <p aria-live="polite" className="border-t border-white/10 px-3 py-2 text-[12px] font-medium leading-snug">
            {!on ? stageText(stage) : seen ? "Hand in view" : "Show your hand to the camera"}
            {on && zoom !== 100 ? <span className="text-white/60"> · {zoom}%</span> : null}
          </p>
        ) : null}

        {open ? (
          <div className="border-t border-white/10 px-3 py-3">
            {error ? <p role="alert" className="mb-3 text-[12px] leading-snug text-[#ffb4a8]">{error}</p> : null}
            {slow ? <p className="mb-3 text-[12px] leading-snug text-[#ffd98a]">Hand tracking is slow on this device ({speed?.fps} a second), so quick gestures can be missed. Closing other tabs and brighter light both help.</p> : null}
            {compact ? <p className="mb-3 text-[12px] leading-snug text-white/80">Stand the phone up at arm&rsquo;s length, so both it and your hand are steady. Touch keeps working too.</p> : null}
            <ul className={`text-[12px] leading-snug text-white/80 ${compact ? "grid grid-cols-3 gap-2.5" : "space-y-3"}`}>
              {(
                [
                  ["flick", "Scroll", "flick your fingers up, then let them come back slowly. Flick down to go back", "flick your fingers up or down", meterFlick],
                  ["tap", "Click", "light up a button with your hand, then poke: index finger out and back. Or hold still until the ring fills", "poke a lit button, or hold still on it", meterTap],
                  ["zoom", "Zoom", "snap thumb and index finger apart. Do it again to zoom back out", "snap thumb and finger apart", meterZoom],
                ] as const
              ).map(([k, name, long, short, bar]) => (
                <li key={k} className={compact ? "min-w-0" : "flex gap-2.5"}>
                  <GestureDemo demo={DEMOS[k]} tips={TIPS[k]} />
                  <div className={compact ? "mt-1.5" : "min-w-0 flex-1"}>
                    <b className="font-semibold text-white">{name}:</b> {compact ? short : long}
                    <span className={meter}><span ref={bar} className={fill} /></span>
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {on || status === "loading" ? (
                <button type="button" onClick={() => api.current?.stop()} className={`${btn} bg-white/12 hover:bg-white/20`}>Turn off</button>
              ) : (
                <button type="button" onClick={() => api.current?.start()} className={`${btn} bg-[#e6007e] hover:bg-[#c4006b]`}>Start camera</button>
              )}
              <button type="button" onClick={() => api.current?.back()} className={`${btn} bg-white/12 hover:bg-white/20`}>Back</button>
              <button type="button" onClick={() => api.current?.home()} className={`${btn} bg-white/12 hover:bg-white/20`}>Home</button>
              <button type="button" aria-label="Zoom out" disabled={zoom <= 100} onClick={() => api.current?.zoom(-1)} className={`${btn} bg-white/12 hover:bg-white/20 disabled:opacity-40`}>−</button>
              <button type="button" aria-label="Zoom in" disabled={zoom >= 300} onClick={() => api.current?.zoom(1)} className={`${btn} bg-white/12 hover:bg-white/20 disabled:opacity-40`}>+</button>
            </div>
            <p className="mt-3 text-[10.5px] leading-snug text-white/50">
              Video stays on this device.
              {on && speed && speed.fps > 0 ? ` Tracking ${speed.fps} times a second${speed.delegate === "CPU" ? " (no graphics chip)" : ""}.` : ""}
            </p>
            {on || status === "error" ? (
              <button type="button" onClick={copyReport} className="mt-1.5 text-left text-[10.5px] leading-snug text-white/60 underline underline-offset-2 hover:text-white">
                {copied ? "Report copied" : "Not responding? Copy a report"}
              </button>
            ) : null}
            {report ? <textarea readOnly value={report} rows={7} onFocus={(e) => e.currentTarget.select()} className="mt-2 block w-full resize-none rounded bg-black/40 p-1.5 font-mono text-[9.5px] leading-tight text-white/80" /> : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
