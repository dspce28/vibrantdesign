"use client";
import { motion, useScroll, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { process } from "@/data/services";

/** Pinned horizontal scroll through the 8-step process (vertical list on small screens). */
export default function ProcessScroller() {
  const ref = useRef<HTMLElement>(null);
  const track = useRef<HTMLOListElement>(null);
  const [dist, setDist] = useState(0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const x = useTransform(scrollYProgress, [0, 1], [0, -dist]);
  const bar = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);

  useEffect(() => {
    const measure = () => {
      if (track.current) setDist(Math.max(0, track.current.scrollWidth - window.innerWidth + 96));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  return (
    <section ref={ref} className="relative bg-ink lg:h-[320vh]" aria-labelledby="process-h">
      <div className="lg:sticky lg:top-0 lg:flex lg:h-[100svh] lg:flex-col lg:justify-center lg:overflow-hidden">
        <div className="container-x pb-12 pt-28 lg:pt-0">
          <p className="eyebrow mb-5">How we work</p>
          <h2 id="process-h" className="display text-5xl sm:text-7xl">
            Eight steps. <em className="spectrum-text">Zero guesswork.</em>
          </h2>
        </div>
        <motion.ol ref={track} className="flex flex-col gap-6 px-5 pb-28 sm:px-8 lg:flex-row lg:gap-8 lg:px-12 lg:pb-0" style={{ x }}>
          {process.map((s) => (
            <li
              key={s.n}
              className="group relative flex shrink-0 flex-col justify-between rounded-3xl border border-line bg-ink-2 p-8 transition-colors duration-500 hover:border-bone/30 lg:h-[46vh] lg:w-[360px]"
            >
              <span className="display text-7xl text-bone/15 transition-colors duration-500 group-hover:text-bone/40">{s.n}</span>
              <div className="mt-10">
                <h3 className="display text-3xl">{s.title}</h3>
                <p className="mt-3 leading-relaxed text-bone/70">{s.text}</p>
              </div>
            </li>
          ))}
        </motion.ol>
        <div className="container-x mt-10 hidden lg:block">
          <div className="h-px w-full bg-line">
            <motion.div className="h-px spectrum-line" style={{ width: bar }} />
          </div>
        </div>
      </div>
    </section>
  );
}
