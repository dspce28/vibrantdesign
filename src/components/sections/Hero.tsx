"use client";
import dynamic from "next/dynamic";
import { motion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";
import { company } from "@/data/site";
import CtaButton from "../CtaButton";

const ButterflyScene = dynamic(() => import("../three/ButterflyScene"), { ssr: false });
const ease = [0.22, 1, 0.36, 1] as const;

const lines = [
  { t: "Workplaces", i: false },
  { t: "that move", i: true },
  { t: "people.", i: false },
];

export default function Hero() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], ["0%", "30%"]);
  const fade = useTransform(scrollYProgress, [0, 0.7], [1, 0]);
  const sceneScale = useTransform(scrollYProgress, [0, 1], [1, 1.25]);

  return (
    <section ref={ref} className="grain relative h-[100svh] min-h-[640px] overflow-hidden bg-ink">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_60%_at_70%_45%,rgba(142,43,143,0.18),transparent_70%)]" />
      <motion.div className="absolute inset-x-0 top-0 h-[62%] opacity-70 md:inset-0 md:left-[34%] md:h-full md:opacity-100" style={{ scale: sceneScale }}>
        <ButterflyScene />
      </motion.div>

      <motion.div className="container-x relative z-10 flex h-full flex-col justify-end pb-14 sm:pb-20" style={{ y, opacity: fade }}>
        <motion.p className="eyebrow mb-8" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4, duration: 1 }}>
          <span className="hidden sm:inline">Interior design & turnkey fit-outs · </span>Ahmedabad · Since {company.founded}
        </motion.p>
        <h1 className="display text-[15vw] sm:text-[11vw] lg:text-[9.5rem]">
          <span className="sr-only">Vibrant Designs — commercial interior designer in Ahmedabad. </span>
          {lines.map((l, i) => (
            <span key={l.t} className="block overflow-hidden pb-[0.08em]" aria-hidden>
              <motion.span
                className={`block ${l.i ? "italic spectrum-text" : ""}`}
                initial={{ y: "105%" }}
                animate={{ y: "0%" }}
                transition={{ duration: 1.3, ease, delay: 0.25 + i * 0.12 }}
              >
                {l.t}
              </motion.span>
            </span>
          ))}
        </h1>
        <div className="mt-10 flex flex-col gap-8 sm:flex-row sm:items-end sm:justify-between">
          <motion.p
            className="max-w-md text-[15px] leading-relaxed text-bone/75 sm:text-lg"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.9, duration: 1, ease }}
          >
            We design and build offices, factories, clinics and campuses — from first sketch to the day you get the keys. One team, one contract, a {company.warrantyYears}-year warranty.
          </motion.p>
          <motion.div className="flex flex-wrap gap-3" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.05, duration: 1, ease }}>
            <CtaButton href="/projects/">View our work</CtaButton>
            <CtaButton href="/contact-us/" variant="ghost">
              Book a consultation
            </CtaButton>
          </motion.div>
        </div>
      </motion.div>

      <motion.div
        className="absolute bottom-6 left-1/2 z-10 hidden -translate-x-1/2 flex-col items-center gap-2 text-[10px] uppercase tracking-[0.3em] text-stone lg:flex"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.6 }}
        style={{ opacity: fade }}
      >
        Scroll
        <span className="relative block h-10 w-px overflow-hidden bg-line">
          <motion.span className="absolute inset-x-0 top-0 h-1/2 spectrum-line" animate={{ y: ["-100%", "200%"] }} transition={{ repeat: Infinity, duration: 1.8, ease: "easeInOut" }} />
        </span>
      </motion.div>
    </section>
  );
}
