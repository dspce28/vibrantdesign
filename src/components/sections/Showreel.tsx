"use client";
import Image from "next/image";
import { AnimatePresence, motion, useScroll, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { featuredProjects, displayName } from "@/data/projects";

/** A framed image that grows to full-bleed as you scroll, cycling through hero projects. */
export default function Showreel() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end end"] });
  const inset = useTransform(scrollYProgress, [0, 0.85], [14, 0]);
  const radius = useTransform(scrollYProgress, [0, 0.85], [28, 0]);
  const clip = useTransform([inset, radius] as never, ([i, r]: number[]) => `inset(${i}% ${i}% ${i}% ${i}% round ${r}px)`);
  const textY = useTransform(scrollYProgress, [0, 1], ["40%", "-10%"]);
  const reel = featuredProjects.slice(0, 5);
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setIdx((v) => (v + 1) % reel.length), 3800);
    return () => clearInterval(t);
  }, [reel.length]);

  const cur = reel[idx];
  return (
    <section ref={ref} className="relative h-[150vh] bg-ink" aria-label="Featured projects reel">
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <motion.div className="absolute inset-0" style={{ clipPath: clip }}>
          <AnimatePresence mode="sync">
            <motion.div
              key={cur.slug}
              className="absolute inset-0"
              initial={{ opacity: 0, scale: 1.12 }}
              animate={{ opacity: 1, scale: 1.02 }}
              exit={{ opacity: 0 }}
              transition={{ opacity: { duration: 1.2 }, scale: { duration: 5, ease: "linear" } }}
            >
              <Image src={cur.images[0].src} alt={`${displayName(cur)} — interior by Vibrant Designs`} fill sizes="100vw" className="object-cover" />
            </motion.div>
          </AnimatePresence>
          <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/10 to-ink/30" />
        </motion.div>
        <motion.div className="container-x relative z-10 flex h-full flex-col justify-end pb-16" style={{ y: textY }}>
          <div className="flex items-end justify-between gap-6">
            <div>
              <p className="eyebrow mb-3 text-bone/80">{cur.sector}</p>
              <AnimatePresence mode="wait">
                <motion.p
                  key={cur.slug}
                  className="display text-4xl sm:text-6xl"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ duration: 0.6 }}
                >
                  {displayName(cur)}
                </motion.p>
              </AnimatePresence>
            </div>
            <div className="flex gap-2" role="tablist" aria-label="Reel">
              {reel.map((p, i) => (
                <button
                  key={p.slug}
                  role="tab"
                  aria-selected={i === idx}
                  aria-label={displayName(p)}
                  onClick={() => setIdx(i)}
                  className={`h-1 rounded-full transition-all duration-700 ${i === idx ? "w-10 spectrum-line" : "w-4 bg-bone/40"}`}
                />
              ))}
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
