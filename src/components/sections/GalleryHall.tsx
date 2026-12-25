"use client";
import Image from "next/image";
import Link from "next/link";
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { Project } from "@/data/projects";

const GAP = 520; // distance between one frame and the next, along the hall
const LEAD = 700; // how far in front of the visitor the first frame hangs

/** One framed project on the wall. Only frames near the visitor are painted. */
function Frame({ p, i, cam, hasFilm, narrow }: { p: Project; i: number; cam: MotionValue<number>; hasFilm: boolean; narrow: boolean }) {
  const left = i % 2 === 0;
  const z = -(LEAD + i * GAP);
  // d: how far ahead of the visitor this frame is (negative once passed)
  const d = useTransform(cam, (c) => -z - c);
  const opacity = useTransform(d, [-260, -60, 500, 2600, 3400], [0, 1, 1, 0.55, 0]);
  const display = useTransform(d, (v) => (v < -280 || v > 3500 ? "none" : "block"));
  const pointerEvents = useTransform(d, (v) => (v > -60 && v < 2200 ? "auto" : "none"));
  const x = narrow ? (left ? "-34vw" : "34vw") : left ? "min(-30vw, -330px)" : "max(30vw, 330px)";
  const turn = narrow ? 38 : 48;
  return (
    <motion.li
      className="absolute left-1/2 top-1/2 w-[min(62vw,520px)]"
      style={{
        opacity,
        display,
        pointerEvents,
        transform: `translate(-50%, -50%) translate3d(${x}, 0, ${z}px) rotateY(${left ? turn : -turn}deg)`,
      }}
    >
      <Link href={`/project/${p.slug}/`} data-cursor="Open" className="group block">
        <span className="relative block bg-[#fbf8f2] p-[3.5%] shadow-[0_40px_80px_-30px_rgb(0_0_0/0.75)] ring-1 ring-black/10 transition-transform duration-700 ease-[var(--ease-lux)] group-hover:scale-[1.04]">
          <span className="relative block aspect-[4/3] overflow-hidden bg-ink-3">
            <Image src={p.images[0].src} alt={`${p.name} — ${p.sector.toLowerCase()} interior`} fill sizes="(min-width:840px) 520px, 62vw" className="object-cover" />
          </span>
          {hasFilm && (
            <span className="absolute right-[6%] top-[7%] rounded-full bg-black/65 px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.2em] text-white backdrop-blur">▶ Film</span>
          )}
        </span>
        <span className="mt-4 block text-center">
          <span className="display block text-2xl text-bone sm:text-3xl">{p.name}</span>
          <span className="mt-1 block text-[10px] font-semibold uppercase tracking-[0.22em] text-bone/60">
            {String(i + 1).padStart(2, "0")} · {p.sector}
            {p.location ? ` · ${p.location}` : ""}
          </span>
        </span>
      </Link>
    </motion.li>
  );
}

/**
 * The portfolio as a gallery hall: every project hangs as a framed print, and
 * scrolling walks the visitor down the hall. Built with CSS 3D, so it works
 * without WebGL.
 */
export default function GalleryHall({ projects, filmSlugs }: { projects: Project[]; filmSlugs: string[] }) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const n = projects.length;
  const travel = (n - 1) * GAP + LEAD - 380;
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const cam = useTransform(scrollYProgress, [0, 1], [0, travel]);
  const worldZ = useTransform(cam, (c) => `translateZ(${c}px)`);
  const bar = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);
  const intro = useTransform(scrollYProgress, [0, 0.025], [1, 0]);
  const [at, setAt] = useState(1);
  const [narrow, setNarrow] = useState(false);
  useMotionValueEvent(cam, "change", (c) => {
    const k = Math.min(n, Math.max(1, Math.round((c + 380 - LEAD) / GAP) + 1));
    setAt((a) => (a === k ? a : k));
  });
  useEffect(() => {
    const f = () => setNarrow(window.innerWidth < 840);
    f();
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, []);

  if (reduce) return null; // the index below lists every project

  return (
    <section ref={ref} className="theme-dark relative bg-ink" style={{ height: `calc(${Math.round(travel * 0.62)}px + 100svh)` }} aria-label="Gallery hall of projects">
      <div className="sticky top-0 h-svh overflow-hidden" style={{ perspective: narrow ? "700px" : "1100px", perspectiveOrigin: "50% 46%" }}>
        {/* the hall itself: a warm pool of light that falls off into the dark */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_40%,#3a3027_0%,#1d1814_45%,#0f0c0a_100%)]" />
        <motion.ul className="pointer-events-none absolute inset-0" style={{ transformStyle: "preserve-3d", transform: worldZ }}>
          {projects.map((p, i) => (
            <Frame key={p.slug} p={p} i={i} cam={cam} hasFilm={filmSlugs.includes(p.slug)} narrow={narrow} />
          ))}
        </motion.ul>

        <motion.div className="container-x pointer-events-none absolute inset-x-0 top-28 text-center sm:top-32" style={{ opacity: intro }}>
          <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-bone/65">The gallery hall</p>
          <p className="display mx-auto mt-3 max-w-2xl text-4xl sm:text-6xl">
            {n} projects, <em className="spectrum-text">hung in a row.</em>
          </p>
          <p className="mx-auto mt-4 max-w-md text-sm text-bone/70">Scroll to walk the hall. Click any frame to open the project: its brief, client, walkthrough film and photographs.</p>
        </motion.div>

        <div className="container-x pointer-events-none absolute inset-x-0 bottom-7 flex items-center gap-6 text-[11px] font-semibold uppercase tracking-[0.22em] text-bone/70">
          <span className="tabular-nums">
            {String(at).padStart(2, "0")} / {String(n).padStart(2, "0")}
          </span>
          <a href="#project-index" className="pointer-events-auto underline-offset-4 hover:text-bone hover:underline">
            Skip to the index ↓
          </a>
        </div>
        <div className="absolute inset-x-0 bottom-0 h-[3px] bg-bone/10" aria-hidden>
          <motion.div className="h-full spectrum-line" style={{ width: bar }} />
        </div>
      </div>
    </section>
  );
}
