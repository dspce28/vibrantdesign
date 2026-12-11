"use client";
import dynamic from "next/dynamic";
import { motion, useInView } from "motion/react";
import { useMemo, useRef, useState } from "react";
import { computeLayout, defaultBrief, moodOf, moods, type MoodId } from "@/lib/planner";
import CtaButton from "../CtaButton";
import SafeSection from "../SafeSection";

const Model3D = dynamic(() => import("../planner/Model3D"), { ssr: false });

const hops: { kind: string; label: string }[] = [
  { kind: "reception", label: "Reception" },
  { kind: "conference", label: "Boardroom" },
  { kind: "principal", label: "Director's cabin" },
  { kind: "meeting", label: "Meeting room" },
  { kind: "pantry", label: "Café" },
];

/** Home teaser: a concept office in 3D you can hop through, leading into the planner. */
export default function StepInside() {
  const ref = useRef<HTMLDivElement>(null);
  const near = useInView(ref, { once: true, margin: "300px 0px" });
  const [mood, setMood] = useState<MoodId>("walnut");
  const [focus, setFocus] = useState<string | null>(null);
  const layout = useMemo(() => computeLayout({ ...defaultBrief, seats: 36, mood }), [mood]);
  const idFor = (kind: string) => layout.rooms.find((r) => r.kind === kind)?.id ?? null;

  return (
    <section className="relative py-24 sm:py-32" aria-labelledby="step-h">
      <div className="container-x">
        <div className="mb-12 flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <div>
            <p className="eyebrow mb-6">Step inside</p>
            <h2 id="step-h" className="display max-w-3xl text-5xl sm:text-7xl">
              Walk your office <em className="spectrum-text">before</em> it exists.
            </h2>
          </div>
          <p className="max-w-sm text-bone/70">
            Every project gets a 3D of every area before a single wall goes up. Try a concept: change the mood, hop between rooms, drag to look around.
          </p>
        </div>

        <div ref={ref} className="relative overflow-hidden rounded-[32px] border border-line bg-[#efe8dd] shadow-[0_40px_100px_-50px_rgb(26_19_32/0.55)]">
          <div className="h-[62svh] min-h-[420px] lg:h-[78svh]">{near && (
              <SafeSection fallback={<p className="flex h-full w-full items-center justify-center p-6 text-center text-sm opacity-70">The 3D view could not start in this browser. Turning on graphics acceleration in the browser settings usually fixes it.</p>}>
                <Model3D layout={layout} mood={moodOf(mood)} focus={focus} onFocus={setFocus} className="h-full w-full" />
              </SafeSection>
            )}</div>

          <div className="absolute inset-x-0 top-0 flex flex-wrap gap-2 p-4 sm:p-6">
            {hops.map((h) => {
              const id = idFor(h.kind);
              const on = id !== null && focus === id;
              return (
                <button
                  key={h.kind}
                  type="button"
                  onClick={() => setFocus(on ? null : id)}
                  className={`rounded-full px-4 py-2 text-[12px] font-semibold uppercase tracking-[0.14em] backdrop-blur transition-colors ${on ? "bg-[#1a1320] text-[#f3eee6]" : "bg-[#f3eee6]/85 text-[#1a1320] hover:bg-[#f3eee6]"}`}
                >
                  {h.label}
                </button>
              );
            })}
            {focus && (
              <button type="button" onClick={() => setFocus(null)} className="rounded-full px-4 py-2 text-[12px] font-semibold uppercase tracking-[0.14em] text-[#1a1320]/70 hover:text-[#1a1320]">
                ← Whole floor
              </button>
            )}
          </div>

          <div className="absolute inset-x-0 bottom-0 flex flex-col gap-4 p-4 sm:flex-row sm:items-end sm:justify-between sm:p-6">
            <div className="flex gap-2 rounded-full bg-[#f3eee6]/85 p-1.5 backdrop-blur" role="radiogroup" aria-label="Mood">
              {moods.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={mood === m.id}
                  aria-label={m.name}
                  title={m.name}
                  onClick={() => setMood(m.id)}
                  className={`relative h-9 w-9 overflow-hidden rounded-full transition-transform ${mood === m.id ? "scale-110 ring-2 ring-[#1a1320] ring-offset-2 ring-offset-[#f3eee6]" : "hover:scale-105"}`}
                >
                  <span className="absolute inset-0" style={{ background: `conic-gradient(${m.materials.map((x) => x.color).join(",")})` }} />
                </button>
              ))}
            </div>
            <motion.div initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
              <CtaButton href="/plan-your-office/" variant="dark">
                Plan your own office
              </CtaButton>
            </motion.div>
          </div>
          <span className="pointer-events-none absolute right-5 top-5 hidden text-[10px] font-semibold uppercase tracking-[0.22em] text-[#1a1320]/55 lg:block">Concept · illustrative</span>
        </div>
      </div>
    </section>
  );
}
