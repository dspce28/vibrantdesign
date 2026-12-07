"use client";
import { AnimatePresence, motion, useInView, useScroll, useSpring } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { process } from "@/data/services";
import { company } from "@/data/site";
import { computeLayout, defaultBrief, moodOf, quantities, type Brief } from "@/lib/planner";
import PlanSvg, { type PlanShow } from "../planner/PlanSvg";
import CtaButton from "../CtaButton";

/**
 * The 8-step process told as the life of one space: a sticky concept plan
 * that evolves as you scroll, from a client's notes to handover.
 */

const ease = [0.22, 1, 0.36, 1] as const;
const brief: Brief = { ...defaultBrief, seats: 32, cabins: 3, meetings: 2, booths: 2, mood: "walnut" };

const stages: PlanShow[] = [
  { dashed: true },
  { dims: true },
  { dims: true, rooms: true, labels: true },
  { rooms: true, labels: true, vastu: true },
  { rooms: true, labels: true, furniture: 0.35 },
  { rooms: true, furniture: 1, color: true },
  { rooms: true, labels: true, furniture: 0.7, color: true },
  { rooms: true, labels: true, furniture: 1, color: true },
];

const notes = ["32 people, growing to 45", "3 cabins + a boardroom", "Clients visit daily", "Warm, not corporate", "Move in by March"];

function Overlay({ step, qty }: { step: number; qty: { item: string; qty: string }[] }) {
  const pill = "rounded-full bg-[#1a1320] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#f3eee6]";
  switch (step) {
    case 0:
      return (
        <div className="absolute inset-0 flex flex-wrap content-center items-center justify-center gap-2 p-8">
          {notes.map((n, i) => (
            <motion.span
              key={n}
              initial={{ opacity: 0, y: 16, rotate: 0 }}
              animate={{ opacity: 1, y: 0, rotate: i % 2 ? 2 : -2 }}
              transition={{ delay: 0.15 + i * 0.12, duration: 0.7, ease }}
              className="rounded-md bg-[#fff6c9] px-3.5 py-2.5 font-[cursive] text-[15px] text-[#3b2f1e] shadow-[0_8px_20px_rgb(0_0_0/0.12)]"
            >
              {n}
            </motion.span>
          ))}
        </div>
      );
    case 1:
      return (
        <motion.div
          className="absolute inset-y-6 w-[2px] bg-[#e3262c] shadow-[0_0_18px_4px_rgb(227_38_44/0.45)]"
          initial={{ left: "6%" }}
          animate={{ left: ["6%", "94%", "6%"] }}
          transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
        />
      );
    case 2:
      return (
        <div className="absolute left-4 top-4 flex gap-1.5">
          {["Option A", "Option B", "Option C"].map((o, i) => (
            <motion.span
              key={o}
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              className={i === 1 ? pill : "rounded-full border border-[#1a1320]/25 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#1a1320]/60"}
            >
              {o}
              {i === 1 && " ✓"}
            </motion.span>
          ))}
        </div>
      );
    case 4:
      return (
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.7, ease }}
          className="absolute bottom-4 right-4 w-[min(260px,70%)] rounded-2xl bg-[#f3eee6]/95 p-4 text-[#1a1320] shadow-xl backdrop-blur"
        >
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.2em] opacity-60">Itemised estimate</p>
          {qty.slice(0, 5).map((q, i) => (
            <motion.p
              key={q.item}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 + i * 0.12 }}
              className="flex justify-between gap-3 border-t border-[#1a1320]/10 py-1 text-[12px]"
            >
              <span className="truncate">{q.item}</span>
              <b className="tabular-nums">{q.qty}</b>
            </motion.p>
          ))}
        </motion.div>
      );
    case 5:
      return (
        <div className="absolute left-4 top-4 flex gap-1.5">
          <span className={pill}>Render 06 / 24</span>
          <span className="rounded-full bg-[#f3eee6]/90 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#1a1320]">Walnut · brass · wool</span>
        </div>
      );
    case 6:
      return (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="absolute inset-x-4 bottom-4 rounded-2xl bg-[#1a1320]/92 p-4 text-[#f3eee6] backdrop-blur">
          <div className="mb-2 flex justify-between text-[10px] font-semibold uppercase tracking-[0.2em]">
            <span>Week 7 of 10 · on schedule</span>
            <span className="tabular-nums">72%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/15">
            <motion.div className="h-full spectrum-line" initial={{ width: "0%" }} animate={{ width: "72%" }} transition={{ duration: 1.4, ease }} />
          </div>
        </motion.div>
      );
    case 7:
      return (
        <motion.div
          initial={{ opacity: 0, scale: 0.6, rotate: -20 }}
          animate={{ opacity: 1, scale: 1, rotate: -8 }}
          transition={{ duration: 0.9, ease }}
          className="absolute bottom-5 right-5 grid h-28 w-28 place-items-center rounded-full p-[3px] spectrum-line shadow-xl"
        >
          <span className="grid h-full w-full place-items-center rounded-full bg-[#1a1320] text-center text-[#f3eee6]">
            <span>
              <span className="display block text-4xl leading-none">{company.warrantyYears}</span>
              <span className="block text-[9px] font-semibold uppercase tracking-[0.2em]">year warranty</span>
            </span>
          </span>
        </motion.div>
      );
  }
  return null;
}

function Step({ i, active, onEnter }: { i: number; active: boolean; onEnter: (i: number) => void }) {
  const ref = useRef<HTMLLIElement>(null);
  const inView = useInView(ref, { margin: "-45% 0px -45% 0px" });
  useEffect(() => {
    if (inView) onEnter(i);
  }, [inView, i, onEnter]);
  const s = process[i];
  return (
    <li ref={ref} className="flex min-h-[46svh] items-center lg:min-h-[78svh]">
      <motion.div animate={{ opacity: active ? 1 : 0.28 }} transition={{ duration: 0.5 }}>
        <span className="display block text-6xl text-bone/20 sm:text-7xl">{s.n}</span>
        <h3 className="display mt-3 text-4xl sm:text-5xl">{s.title}</h3>
        <p className="mt-4 max-w-md text-lg leading-relaxed text-bone/70">{s.text}</p>
      </motion.div>
    </li>
  );
}

export default function ProcessJourney({ cta = true }: { cta?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const [step, setStep] = useState(0);
  const layout = useMemo(() => computeLayout(brief), []);
  const mood = moodOf(brief.mood);
  const qty = useMemo(() => quantities(brief, layout), [layout]);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start center", "end center"] });
  const thread = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });

  return (
    <section ref={ref} className="relative" aria-labelledby="process-h">
      <div className="container-x pb-10 pt-28 sm:pt-36">
        <p className="eyebrow mb-5">How we work</p>
        <h2 id="process-h" className="display max-w-4xl text-5xl sm:text-7xl">
          One space, <em className="spectrum-text">eight steps.</em>
        </h2>
        <p className="mt-6 max-w-xl text-lg text-bone/70">Follow a 32-seat office from the first conversation to the day we hand over the keys.</p>
      </div>

      <div className="container-x grid gap-8 lg:grid-cols-[1.25fr_1fr] lg:gap-16">
        {/* stage */}
        <div className="sticky top-16 z-10 h-[44svh] lg:top-0 lg:flex lg:h-[100svh] lg:items-center">
          <div className="relative h-full w-full overflow-hidden rounded-[28px] border border-line bg-[#efe8dd] shadow-[0_30px_80px_-40px_rgb(26_19_32/0.45)] lg:h-[72svh]" style={{ perspective: 1400 }}>
            <motion.div
              className="absolute inset-0 p-5 sm:p-10"
              animate={step === 5 ? { rotateX: 52, rotateZ: -32, scale: 0.92, y: -10 } : { rotateX: 0, rotateZ: 0, scale: 1, y: 0 }}
              transition={{ duration: 1.1, ease }}
              style={{ transformStyle: "preserve-3d" }}
            >
              <PlanSvg layout={layout} mood={mood} show={stages[step]} className="h-full w-full" />
            </motion.div>
            <AnimatePresence mode="wait">
              <motion.div key={step} className="pointer-events-none absolute inset-0" exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
                <Overlay step={step} qty={qty} />
              </motion.div>
            </AnimatePresence>
            <div className="absolute right-4 top-4 flex items-center gap-2 rounded-full bg-[#f3eee6]/90 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#1a1320] backdrop-blur">
              <span className="tabular-nums">{process[step].n}</span>
              <span className="hidden sm:inline">{process[step].title}</span>
            </div>
            <span className="absolute bottom-4 left-4 text-[9px] font-semibold uppercase tracking-[0.22em] text-[#1a1320]/50">Concept · illustrative</span>
          </div>
        </div>

        {/* steps + rainbow thread */}
        <div className="relative pl-8 sm:pl-12">
          <div className="absolute bottom-0 left-0 top-0 w-[2px] bg-line" aria-hidden>
            <motion.div className="w-[2px] origin-top" style={{ height: "100%", scaleY: thread, background: "linear-gradient(#8E2B8F,#E6007E,#E3262C,#F28C1C,#F5C400,#2E9B3A,#1EA5DF)" }} />
          </div>
          <ol>
            {process.map((_, i) => (
              <Step key={i} i={i} active={i === step} onEnter={setStep} />
            ))}
          </ol>
        </div>
      </div>

      {cta && (
        <div className="container-x flex flex-col items-start gap-6 pb-28 pt-10 sm:flex-row sm:items-center sm:justify-between sm:pb-36">
          <p className="display max-w-xl text-3xl sm:text-4xl">Start at step one — it&apos;s free.</p>
          <div className="flex flex-wrap gap-3">
            <CtaButton href="/plan-your-office/">Plan your office</CtaButton>
            <CtaButton href="/contact-us/" variant="ghost">
              Book a consultation
            </CtaButton>
          </div>
        </div>
      )}
    </section>
  );
}
