"use client";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { spectrum } from "@/data/site";

const BG = "#15101a";
const MIN_MS = 2500; // long enough for the ribbons to finish drawing
const MAX_MS = 7000; // never hold a slow connection hostage

/** The same seven-ribbon butterfly as the brand mark, as flat SVG paths. */
function ribbon(k: number) {
  const n = 220;
  const phase = k * 0.9;
  let d = "";
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI * 2;
    const r = Math.exp(Math.cos(t)) - (2 + 0.07 * (k - 3)) * Math.cos(4 * t) + 0.18 * Math.sin(3 * t + phase) + 0.06 * k * Math.pow(Math.sin(t / 2), 5);
    d += `${i ? "L" : "M"}${(Math.sin(t) * r).toFixed(3)} ${(-Math.cos(t) * r - 0.6).toFixed(3)}`;
  }
  return d + "Z";
}
const RIBBONS = spectrum.map((_, k) => ribbon(k));

/**
 * Opening loader: the butterfly draws itself in the seven brand colours, then
 * opens like a window onto the page behind it. `play` false keeps a plain dark
 * cover (used for the instant before the browser decides whether to play).
 */
export default function ButterflyLoader({ play, ready, onDone }: { play: boolean; ready: boolean; onDone: () => void }) {
  const [waited, setWaited] = useState(false);
  const [forced, setForced] = useState(false);
  const open = play && waited && (ready || forced);

  useEffect(() => {
    if (!play) return;
    const a = setTimeout(() => setWaited(true), MIN_MS);
    const b = setTimeout(() => setForced(true), MAX_MS);
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      clearTimeout(a);
      clearTimeout(b);
      root.style.overflow = prev;
    };
  }, [play]);

  return (
    <motion.div
      className="film-loader fixed inset-0 z-[95]"
      data-lenis-prevent
      aria-hidden
      style={{ backgroundColor: open ? "transparent" : BG }}
      initial={false}
      animate={{ opacity: open ? 0 : 1 }}
      transition={{ duration: 0.5, delay: open ? 0.95 : 0 }}
      onAnimationComplete={() => open && onDone()}
    >
      <svg className="absolute inset-0 h-full w-full" viewBox="-10 -10 20 20" preserveAspectRatio="xMidYMid meet">
        {/* the mask only exists while opening: a plain rect is the safest cover before that */}
        {open && (
          <defs>
            <mask id="vd-window" maskUnits="userSpaceOnUse" x="-600" y="-600" width="1200" height="1200">
              <rect x="-600" y="-600" width="1200" height="1200" fill="#fff" />
              <motion.path d={RIBBONS[3]} fill="#000" initial={{ scale: 0.02 }} animate={{ scale: 70 }} transition={{ duration: 1.5, ease: [0.7, 0, 0.3, 1] }} />
            </mask>
          </defs>
        )}
        <rect x="-600" y="-600" width="1200" height="1200" fill={BG} mask={open ? "url(#vd-window)" : undefined} />
        {play && (
          <motion.g animate={open ? { scale: 5, opacity: 0 } : { scale: 1, opacity: 1 }} transition={{ duration: 0.9, ease: [0.7, 0, 0.3, 1] }}>
            {RIBBONS.map((d, k) => (
              <motion.path
                key={k}
                d={d}
                fill="none"
                stroke={spectrum[k]}
                strokeWidth={0.07}
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ pathLength: { duration: 2.1, delay: k * 0.09, ease: [0.22, 1, 0.36, 1] }, opacity: { duration: 0.2, delay: k * 0.09 } }}
              />
            ))}
          </motion.g>
        )}
      </svg>
      {play && (
        <motion.p
          className="display absolute inset-x-0 bottom-[14svh] text-center text-2xl italic text-bone sm:text-3xl"
          initial={{ opacity: 0, y: 10 }}
          animate={open ? { opacity: 0, y: -10 } : { opacity: 1, y: 0 }}
          transition={{ duration: open ? 0.4 : 0.9, delay: open ? 0 : 0.7 }}
        >
          Vibrant Designs
        </motion.p>
      )}
      <noscript>
        <style>{`.film-loader{display:none}`}</style>
      </noscript>
    </motion.div>
  );
}
