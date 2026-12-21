import { useEffect, useRef } from "react";
import type { Demo } from "@/gesture/air/demos";

/**
 * A small looping picture of a hand making one gesture.
 *
 * The movement is a real recording, one the gesture reader recognises (see
 * src/gesture/air/demos.ts), drawn the way the camera preview draws the
 * visitor's own hand: as in a mirror. Words like "flick" and "poke" mean a
 * different movement to everyone; this shows the one that works.
 */

const LINES = [
  [0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
];
/** The pause between two rounds (ms). */
const REST = 900;

export default function GestureDemo({ demo, tips }: { demo: Demo; /** Fingertips to mark: the ones that make the gesture. */ tips: number[] }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current;
    const g = c?.getContext("2d");
    if (!c || !g) return;
    const raw = atob(demo.points);
    const frames = raw.length / 42;
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    const side = Math.round((c.clientWidth || 56) * scale);
    c.width = c.height = side;

    // the box the hand moves in, fitted into the square with a margin
    const room = side - 12 * scale;
    const w = demo.aspect >= 1 ? room : room * demo.aspect;
    const h = demo.aspect >= 1 ? room / demo.aspect : room;
    const left = (side - w) / 2;
    const top = (side - h) / 2;
    const at = (f: number, k: number) => ({
      x: left + (1 - raw.charCodeAt(f * 42 + 2 * k) / 255) * w,
      y: top + (raw.charCodeAt(f * 42 + 2 * k + 1) / 255) * h,
    });

    let drawn = -1;
    const draw = (f: number) => {
      if (f === drawn) return;
      drawn = f;
      g.clearRect(0, 0, side, side);
      g.lineWidth = 1.6 * scale;
      g.lineCap = g.lineJoin = "round";
      g.strokeStyle = "rgba(255,255,255,.92)";
      g.beginPath();
      for (const [a, b] of LINES) {
        const p = at(f, a);
        const q = at(f, b);
        g.moveTo(p.x, p.y);
        g.lineTo(q.x, q.y);
      }
      g.stroke();
      g.fillStyle = "#e6007e";
      for (const k of tips) {
        const p = at(f, k);
        g.beginPath();
        g.arc(p.x, p.y, 2.6 * scale, 0, Math.PI * 2);
        g.fill();
      }
    };

    // someone who asked for less motion gets the telling moment as a still
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      draw(Math.min(frames - 1, demo.peak + 2));
      return;
    }
    const round = (frames / demo.fps) * 1000 + REST;
    let raf = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      draw(Math.min(frames - 1, Math.floor((((now % round) / 1000) * demo.fps))));
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [demo, tips]);

  return <canvas ref={ref} aria-hidden className="h-14 w-14 shrink-0 rounded-lg bg-white/[0.07] max-sm:h-10 max-sm:w-10" />;
}
