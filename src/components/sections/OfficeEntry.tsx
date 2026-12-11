"use client";
import dynamic from "next/dynamic";
import { motion, useMotionValueEvent, useScroll, useSpring, useTransform, type MotionValue } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { company } from "@/data/site";
import { featuredProjects, displayName } from "@/data/projects";
import CtaButton from "../CtaButton";
import Hero from "./Hero";
import SafeSection from "../SafeSection";

const OfficeScene = dynamic(() => import("../three/OfficeScene"), { ssr: false });

const stops = [
  { at: 0, label: "Lobby" },
  { at: 0.2, label: "Reception" },
  { at: 0.5, label: "Studio" },
  { at: 0.86, label: "Your space" },
];

/** A caption that is visible only between two points of the walk. */
function Beat({ p, from, to, className = "", children }: { p: MotionValue<number>; from: number; to: number; className?: string; children: React.ReactNode }) {
  const lead = Math.max(from - 0.04, 0);
  const opacity = useTransform(p, from === 0 ? [0, to - 0.04, to] : [lead, from, to - 0.04, to], from === 0 ? [1, 1, 0] : [0, 1, 1, 0]);
  const y = useTransform(p, [lead, from, to], [24, 0, -24]);
  const visibility = useTransform(opacity, (o) => (o < 0.02 ? "hidden" : "visible"));
  return (
    <motion.div className={`absolute ${className}`} style={{ opacity, y, visibility }}>
      {children}
    </motion.div>
  );
}

/** Landing: scroll to walk through the lobby doors, past reception and down the studio floor. */
export default function OfficeEntry() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const progress = useSpring(scrollYProgress, { stiffness: 70, damping: 24, mass: 0.5 });
  const [mode, setMode] = useState<"pending" | "3d" | "static">("pending");
  const [ready, setReady] = useState(false);
  const [stop, setStop] = useState(0);

  const landscape = useMemo(() => featuredProjects.map((p) => ({ p, img: p.images.find((i) => i.ratio >= 1.3) ?? p.images[0] })).filter((x) => x.img), []);
  const hero = landscape[0];
  const art = useMemo(() => landscape.slice(1, 4).map((x) => `${x.img.src}-768.webp`), [landscape]);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let gl = false;
    try {
      gl = !!document.createElement("canvas").getContext("webgl2");
    } catch {}
    setMode(reduce || !gl ? "static" : "3d");
  }, []);

  useMotionValueEvent(scrollYProgress, "change", (v) => {
    let s = 0;
    stops.forEach((st, i) => {
      if (v >= st.at) s = i;
    });
    setStop(s);
  });

  const hint = useTransform(progress, [0, 0.04], [1, 0]);
  const shade = useTransform(progress, [0.84, 0.97], [0, 1]);

  // no WebGL, or the visitor prefers less motion: the standard hero
  if (mode === "static") return <Hero />;

  return (
    <section ref={ref} className="theme-dark relative h-[620vh] bg-[#15101a]" aria-label="Walk into the Vibrant Designs studio">
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <motion.div className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: ready ? 1 : 0 }} transition={{ duration: 1.2 }}>
          {mode === "3d" && (
            <SafeSection onError={() => setMode("static")}>
              <OfficeScene progress={progress} art={art} hero={`${hero.img.src}-1600.webp`} onReady={() => setReady(true)} />
            </SafeSection>
          )}
        </motion.div>

        {/* legibility */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-[#15101a]/80 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[55%] bg-gradient-to-t from-[#15101a]/90 via-[#15101a]/35 to-transparent" />
        <motion.div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#15101a] via-[#15101a]/40 to-transparent" style={{ opacity: shade }} />

        <div className="container-x pointer-events-none relative z-10 h-full">
          <Beat p={progress} from={0} to={0.15} className="inset-x-5 bottom-24 sm:inset-x-8 sm:bottom-20 lg:inset-x-12">
            <p className="mb-5 text-[11px] font-semibold uppercase tracking-[0.28em] text-bone/70">Ahmedabad · Since {company.founded}</p>
            <h1 className="display text-[length:min(15vw,9svh)] md:text-[length:min(10.5vw,15svh)]">
              <span className="sr-only">Vibrant Designs — commercial interior designer and turnkey contractor in Ahmedabad. </span>
              <span aria-hidden>
                The door is open.
                <br />
                <span className="italic spectrum-text">Come on in.</span>
              </span>
            </h1>
          </Beat>

          <Beat p={progress} from={0.2} to={0.42} className="inset-x-5 bottom-24 sm:left-auto sm:bottom-20 sm:right-8 sm:max-w-md lg:right-12">
            <p className="eyebrow mb-4 !text-bone/70">Reception</p>
            <p className="display text-4xl sm:text-6xl">
              “{company.tagline.replace(" into reality", "")} <em className="spectrum-text">into reality.</em>”
            </p>
            <p className="mt-5 max-w-sm text-[15px] leading-relaxed text-bone/80">
              It is on our wall, and it is how we work. {company.stats.projects}+ spaces designed and built since {company.founded}, and the shelf behind the desk keeps filling.
            </p>
          </Beat>

          <Beat p={progress} from={0.5} to={0.82} className="inset-x-5 bottom-24 sm:right-auto sm:bottom-20 sm:left-8 sm:max-w-md lg:left-12">
            <p className="eyebrow mb-4 !text-bone/70">The studio floor</p>
            <p className="display text-4xl sm:text-6xl">
              One floor. <em className="spectrum-text">One team.</em>
            </p>
            <p className="mt-5 max-w-sm text-[15px] leading-relaxed text-bone/80">
              Architects, interior designers, engineers and site managers sit within a few desks of each other, under a ceiling we planted ourselves. Your project never leaves this room until it is built.
            </p>
            <dl className="mt-6 flex gap-8 text-bone">
              {[
                [`${company.stats.teamSize}+`, "people"],
                [`${company.stats.years}`, "years"],
                [`${company.warrantyYears}-year`, "warranty"],
              ].map(([n, l]) => (
                <div key={l}>
                  <dt className="display text-3xl">{n}</dt>
                  <dd className="mt-1 text-[11px] uppercase tracking-[0.2em] text-bone/60">{l}</dd>
                </div>
              ))}
            </dl>
          </Beat>

          <Beat p={progress} from={0.88} to={1.2} className="inset-x-5 bottom-20 sm:inset-x-8 lg:inset-x-12">
            <p className="eyebrow mb-4 !text-bone/70">On the wall: {displayName(hero.p)}</p>
            <p className="display text-[length:min(13vw,8svh)] md:text-[length:min(9vw,13svh)]">
              That was our office.
              <br />
              <em className="spectrum-text">Now, yours.</em>
            </p>
            <div className="pointer-events-auto mt-7 flex flex-wrap gap-3">
              <CtaButton href="/projects/">View our work</CtaButton>
              <CtaButton href="/plan-your-office/" variant="ghost">
                Plan your office
              </CtaButton>
            </div>
          </Beat>
        </div>

        {/* where we are on the walk */}
        <ol className="pointer-events-none absolute right-5 top-1/2 z-10 hidden -translate-y-1/2 flex-col gap-4 sm:right-8 md:flex lg:right-12" aria-hidden>
          {stops.map((s, i) => (
            <li key={s.label} className="flex items-center justify-end gap-3">
              <span className={`text-[10px] font-semibold uppercase tracking-[0.22em] transition-opacity duration-500 ${i === stop ? "text-bone opacity-100" : "text-bone opacity-0"}`}>{s.label}</span>
              <span className={`block h-[3px] rounded-full transition-all duration-500 ${i === stop ? "w-8 spectrum-line" : "w-3 bg-bone/30"}`} />
            </li>
          ))}
        </ol>

        <motion.div className="pointer-events-none absolute inset-x-0 bottom-12 z-10 flex justify-center sm:bottom-7" style={{ opacity: hint }}>
          <span className="flex items-center gap-3 rounded-full border border-bone/15 bg-black/25 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-bone/85 backdrop-blur-md">
            <span className="h-2 w-2 animate-pulse rounded-full spectrum-line" />
            Scroll to walk in
          </span>
        </motion.div>

        <a href="#after-entry" className="absolute bottom-4 right-5 z-20 sm:bottom-7 text-[11px] font-semibold uppercase tracking-[0.2em] text-bone/60 underline-offset-4 hover:text-bone hover:underline sm:right-8 lg:right-12">
          Skip the tour
        </a>
      </div>
    </section>
  );
}
