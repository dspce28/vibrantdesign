"use client";
import dynamic from "next/dynamic";
import { motion } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import seq from "@/data/scroll-office.json";

const HeroScene = dynamic(() => import("./three/HeroScene"), { ssr: false });

const BG = "#1b1220";
const MAX_MS = 12000; // never hold a slow connection hostage
// the butterfly opens onto the first frame of the walk, so the hand-over to the page is seamless
const slides = [{ src: `${seq.dir}/first`, ratio: seq.width / seq.height }];

/**
 * Opening loader: the site's rainbow butterfly draws itself, fills with the
 * studio entrance and opens like a window onto the page behind it. `play`
 * false keeps a plain dark cover (the instant before the browser decides).
 */
export default function ButterflyLoader({ play, ready, onDone }: { play: boolean; ready: boolean; onDone: () => void }) {
  const [opened, setOpened] = useState(false);
  const [forced, setForced] = useState(false);
  const out = play && ((opened && ready) || forced);
  const onSlide = useCallback(() => setOpened(true), []);

  useEffect(() => {
    if (!play) return;
    const t = setTimeout(() => setForced(true), MAX_MS);
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = "hidden";
    // the smooth-scroll library listens to the wheel itself, so swallow scroll input until the loader is gone
    const block = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
    };
    const opts = { capture: true, passive: false } as const;
    window.addEventListener("wheel", block, opts);
    window.addEventListener("touchmove", block, opts);
    return () => {
      clearTimeout(t);
      window.removeEventListener("wheel", block, opts);
      window.removeEventListener("touchmove", block, opts);
      root.style.overflow = prev;
    };
  }, [play]);

  return (
    <motion.div
      className="film-loader fixed inset-0 z-[95]"
      data-lenis-prevent
      aria-hidden
      style={{ backgroundColor: BG }}
      initial={false}
      animate={{ opacity: out ? 0 : 1 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      onAnimationComplete={() => out && onDone()}
    >
      {play && <HeroScene slides={slides} onSlide={onSlide} skipIntro={false} />}
      <noscript>
        <style>{`.film-loader{display:none}`}</style>
      </noscript>
    </motion.div>
  );
}
