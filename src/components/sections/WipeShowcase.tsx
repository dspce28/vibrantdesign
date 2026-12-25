"use client";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useMotionValueEvent, useScroll, useTransform, type MotionValue } from "motion/react";
import { useRef, useState } from "react";
import { featuredProjects, type Project } from "@/data/projects";
import { company } from "@/data/site";

const ease = [0.22, 1, 0.36, 1] as const;

/** One full-bleed project photo, uncovered from right to left as its slice of the scroll passes. */
function Layer({ p, i, n, progress }: { p: Project; i: number; n: number; progress: MotionValue<number> }) {
  const start = (i - 0.5) / n;
  const end = (i + 0.2) / n;
  const cut = useTransform(progress, [start, end], [100, 0], { clamp: true });
  const clip = useTransform(cut, (v) => (i === 0 ? "inset(0)" : `inset(0 0 0 ${v}%)`));
  const lineX = useTransform(cut, (v) => `${v}vw`);
  const lineO = useTransform(cut, [100, 97, 3, 0], [0, 1, 1, 0]);
  const scale = useTransform(progress, [start, (i + 1) / n], [1.12, 1]);
  return (
    <>
      <motion.div className="absolute inset-0 overflow-hidden" style={{ clipPath: clip, zIndex: i }}>
        <motion.div className="absolute inset-0" style={{ scale }}>
          <Image src={p.images[0].src} alt={`${p.name} — ${p.sector.toLowerCase()} interior by Vibrant Designs`} fill sizes="100vw" priority={i === 0} className="object-cover" />
        </motion.div>
      </motion.div>
      {i > 0 && (
        <motion.span
          aria-hidden
          className="absolute inset-y-0 left-0 w-[2px] spectrum-line shadow-[0_0_24px_3px_rgb(224_166_99/0.55)]"
          style={{ x: lineX, opacity: lineO, zIndex: i }}
        />
      )}
    </>
  );
}

/**
 * Selected work as one pinned stage: each project wipes across the last as you
 * scroll, with its details on a frosted card.
 */
export default function WipeShowcase() {
  const list = featuredProjects.slice(0, 6);
  const n = list.length;
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const [active, setActive] = useState(0);
  useMotionValueEvent(scrollYProgress, "change", (v) => {
    const k = Math.min(n - 1, Math.max(0, Math.floor(v * n + 0.15)));
    setActive((a) => (a === k ? a : k));
  });
  const bar = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);
  const p = list[active];

  return (
    <section ref={ref} className="theme-dark relative bg-ink" style={{ height: `${n * 90 + 60}vh` }} aria-labelledby="work-h">
      <div className="sticky top-0 h-svh overflow-hidden">
        {list.map((x, i) => (
          <Layer key={x.slug} p={x} i={i} n={n} progress={scrollYProgress} />
        ))}
        <div className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-t from-black/70 via-black/10 to-black/45" />

        <div className="container-x pointer-events-none absolute inset-0 z-30 flex flex-col justify-between pb-24 pt-28 sm:pb-12 sm:pt-32">
          <div className="flex items-start justify-between gap-6">
            <div>
              <p className="eyebrow mb-4 !text-bone/75">Selected work</p>
              <h2 id="work-h" className="display text-5xl sm:text-7xl">
                Spaces, <em className="spectrum-text">delivered.</em>
              </h2>
            </div>
            <div className="hidden max-w-xs flex-col items-end gap-5 text-right md:flex">
              <p className="text-sm leading-relaxed text-bone/75">
                A few of the {company.stats.projects}+ workplaces we have designed and built. Keep scrolling: each one wipes in over the last.
              </p>
              <Link
                href="/projects/"
                className="glass pointer-events-auto rounded-full px-5 py-3 text-[12px] font-semibold uppercase tracking-[0.18em] transition-colors hover:bg-bone hover:text-ink"
              >
                All projects →
              </Link>
            </div>
          </div>

          <div className="flex">
            <div className="glass pointer-events-auto w-full max-w-md overflow-hidden rounded-[28px] p-6 sm:p-8">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={p.slug} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }} transition={{ duration: 0.35, ease }}>
                  <p className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.22em] text-bone/65">
                    <span>
                      {p.sector} · {p.location ?? "India"}
                    </span>
                    <span className="tabular-nums">
                      {String(active + 1).padStart(2, "0")} / {String(n).padStart(2, "0")}
                    </span>
                  </p>
                  <h3 className="display mt-4 text-4xl sm:text-5xl">{p.name}</h3>
                  <p className="mt-4 text-[15px] leading-relaxed text-bone/80">{p.summary}</p>
                  <Link href={`/project/${p.slug}/`} data-cursor="View" className="group mt-6 inline-flex items-center gap-3 text-[12px] font-semibold uppercase tracking-[0.18em]">
                    View project
                    <span className="grid h-9 w-9 place-items-center rounded-full bg-bone text-ink transition-transform duration-500 group-hover:-rotate-45" aria-hidden>
                      →
                    </span>
                  </Link>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>

        <div className="absolute inset-x-0 bottom-0 z-30 h-[3px] bg-bone/10" aria-hidden>
          <motion.div className="h-full spectrum-line" style={{ width: bar }} />
        </div>
      </div>

      {/* every project stays reachable without the pinned stage */}
      <ul className="sr-only">
        {list.map((x) => (
          <li key={x.slug}>
            <Link href={`/project/${x.slug}/`}>{x.name}</Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
