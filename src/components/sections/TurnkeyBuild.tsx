"use client";
import dynamic from "next/dynamic";
import { motion, useMotionValueEvent, useScroll, useSpring } from "motion/react";
import { useRef, useState } from "react";
import SafeSection from "../SafeSection";

const BuildScene = dynamic(() => import("../three/BuildScene"), { ssr: false });

const stages = [
  { at: 0, title: "Bare shell", text: "We start from your raw floor: survey, measure, and plan around every column and services riser." },
  { at: 0.12, title: "Services", text: "HVAC ducting, plumbing, electrical and data routes are coordinated before anything is closed up." },
  { at: 0.3, title: "Ceiling & light", text: "Ceiling grids and layered lighting designed for focus by day and warmth by evening." },
  { at: 0.46, title: "Partitions", text: "Glass cabins and meeting rooms placed for privacy, acoustics and Vastu alignment." },
  { at: 0.62, title: "Furniture", text: "Workstations, boardrooms and reception — sized to headcount, with room to grow." },
  { at: 0.8, title: "Handover", text: "Finishes, art, greenery and branding. You walk into a finished, working space — with a 2-year warranty." },
];

export default function TurnkeyBuild() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const progress = useSpring(scrollYProgress, { stiffness: 80, damping: 25, mass: 0.4 });
  const [stage, setStage] = useState(0);

  useMotionValueEvent(scrollYProgress, "change", (v) => {
    let s = 0;
    stages.forEach((st, i) => {
      if (v >= st.at) s = i;
    });
    setStage(s);
  });

  return (
    <section ref={ref} className="theme-dark relative h-[520vh] bg-ink-2" aria-labelledby="turnkey-h">
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <SafeSection>
          <BuildScene progress={progress} />
        </SafeSection>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink-2 via-transparent to-ink-2/80 lg:bg-gradient-to-r lg:from-ink-2 lg:via-ink-2/20 lg:to-transparent" />
        <div className="container-x pointer-events-none relative z-10 flex h-full flex-col justify-between py-28">
          <div>
            <p className="eyebrow mb-5">Turnkey, start to finish</p>
            <h2 id="turnkey-h" className="display max-w-xl text-5xl sm:text-7xl">
              Watch an office <em className="spectrum-text">come together.</em>
            </h2>
          </div>
          <div className="max-w-md">
            <ol className="mb-6 flex gap-1.5" aria-hidden>
              {stages.map((s, i) => (
                <li key={s.title} className="h-1 flex-1 overflow-hidden rounded-full bg-bone/15">
                  <motion.span className="block h-full spectrum-line" animate={{ width: i <= stage ? "100%" : "0%" }} transition={{ duration: 0.6 }} />
                </li>
              ))}
            </ol>
            <ol className="relative min-h-[150px]">
              {stages.map((s, i) => (
                <motion.li
                  key={s.title}
                  className="absolute inset-0"
                  initial={false}
                  animate={{ opacity: i === stage ? 1 : 0, y: i === stage ? 0 : i < stage ? -20 : 20 }}
                  transition={{ duration: 0.5 }}
                  aria-hidden={i !== stage}
                >
                  <p className="text-xs text-stone">
                    Stage {String(i + 1).padStart(2, "0")} / {String(stages.length).padStart(2, "0")}
                  </p>
                  <p className="display mt-2 text-4xl">{s.title}</p>
                  <p className="mt-3 leading-relaxed text-bone/75">{s.text}</p>
                </motion.li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
