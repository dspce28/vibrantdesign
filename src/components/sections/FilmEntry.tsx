"use client";
import { motion, useMotionValueEvent, useScroll, useSpring, useTransform, type MotionValue } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { company } from "@/data/site";
import seq from "@/data/scroll-office.json";
import CtaButton from "../CtaButton";
import ButterflyLoader from "../ButterflyLoader";
import SafeSection from "../SafeSection";
import Hero from "./Hero";

const pad = (n: number) => String(n).padStart(4, "0");
const FILM_END = 0.88; // share of the scroll the footage takes; the last frame then holds
const frameAt = (v: number) => Math.round(Math.min(Math.max(v / FILM_END, 0), 1) * (seq.count - 1));
const side = "glass inset-x-4 bottom-24 rounded-[28px] p-6 sm:right-auto sm:bottom-20 sm:left-8 sm:max-w-md sm:p-8 lg:left-12";

/** A caption that is visible only between two points of the scroll. */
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

/**
 * Landing: real walkthrough footage that plays forwards and backwards with the
 * scroll. The clip is pre-cut into frames (scripts/scroll-frames.sh) and drawn
 * to a canvas, because seeking a <video> on scroll stutters on phones.
 */
export default function FilmEntry({ standIn }: { standIn?: string }) {
  const ref = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const frames = useRef<(HTMLImageElement | undefined)[]>([]);
  const shown = useRef(-1);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const progress = useSpring(scrollYProgress, { stiffness: 90, damping: 26, mass: 0.4 });
  const [mode, setMode] = useState<"pending" | "film" | "static">("pending");
  const [loaded, setLoaded] = useState(0);
  const [intro, setIntro] = useState<"pending" | "play" | "off">("pending");

  const draw = (want: number) => {
    const el = canvas.current;
    if (!el) return;
    // nearest frame that has arrived, looking backwards first
    let i = want;
    while (i >= 0 && !frames.current[i]) i--;
    if (i < 0) {
      i = want;
      while (i < seq.count && !frames.current[i]) i++;
    }
    const img = frames.current[i];
    if (!img || i === shown.current) return;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    const cw = el.width;
    const ch = el.height;
    const s = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
    const w = img.naturalWidth * s;
    const h = img.naturalHeight * s;
    ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
    shown.current = i;
  };

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const saver = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    setMode(reduce || saver ? "static" : "film");
    // the butterfly loader plays once per visit; coming back to the home page skips it
    const seen = sessionStorage.getItem("vd-film");
    sessionStorage.setItem("vd-film", "1");
    let gl = false;
    try {
      gl = !!document.createElement("canvas").getContext("webgl2");
    } catch {}
    setIntro(reduce || saver || seen || !gl ? "off" : "play");
  }, []);

  useEffect(() => {
    if (mode !== "film") return;
    const el = canvas.current;
    if (!el) return;
    let alive = true;
    const size = window.innerWidth < 700 ? "s" : "l";
    const fit = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      el.width = Math.round(el.clientWidth * dpr);
      el.height = Math.round(el.clientHeight * dpr);
      shown.current = -1;
      draw(frameAt(progress.get()));
    };
    // load in order, a few at a time, so the opening frames arrive first
    let next = 0;
    const pump = () => {
      if (!alive || next >= seq.count) return;
      const i = next++;
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        if (!alive) return;
        frames.current[i] = img;
        setLoaded((n) => n + 1);
        if (shown.current < 0 || i === frameAt(progress.get())) draw(frameAt(progress.get()));
        pump();
      };
      img.onerror = pump;
      img.src = `${seq.dir}/${size}/${pad(i + 1)}.webp`;
    };
    fit();
    for (let k = 0; k < 6; k++) pump();
    window.addEventListener("resize", fit);
    return () => {
      alive = false;
      window.removeEventListener("resize", fit);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  useMotionValueEvent(progress, "change", (v) => draw(frameAt(v)));

  const hint = useTransform(progress, [0, 0.04], [1, 0]);
  const shade = useTransform(progress, [0.88, 0.97], [0, 0.85]);
  const bar = useTransform(progress, (v) => `${Math.round(v * 100)}%`);

  if (mode === "static") return <Hero />;

  return (
    <section ref={ref} className="theme-dark relative h-[900vh] bg-[#15110e]" aria-label="Walk through the Vibrant Designs studio">
      {/* if the butterfly cannot run on this device, skip it and show the walk */}
      {intro !== "off" && (
        <SafeSection onError={() => setIntro("off")}>
          <ButterflyLoader play={intro === "play"} ready={loaded >= 12} onDone={() => setIntro("off")} />
        </SafeSection>
      )}
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <canvas ref={canvas} className="absolute inset-0 h-full w-full" aria-hidden />

        <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-[#15110e]/80 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[60%] bg-gradient-to-t from-[#15110e]/90 via-[#15110e]/35 to-transparent" />
        <motion.div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#15110e] via-[#15110e]/45 to-transparent" style={{ opacity: shade }} />

        {standIn && (
          <p className="pointer-events-none absolute left-1/2 top-24 z-10 -translate-x-1/2 whitespace-nowrap rounded-full border border-bone/15 bg-black/35 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-bone/85 backdrop-blur-md sm:top-28 sm:text-[11px]">
            {standIn}
          </p>
        )}

        <div className="container-x pointer-events-none relative z-10 h-full">
          <Beat p={progress} from={0} to={0.1} className="inset-x-5 bottom-24 sm:inset-x-8 sm:bottom-20 lg:inset-x-12">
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

          <Beat p={progress} from={0.2} to={0.33} className={side}>
            <p className="eyebrow mb-4 !text-bone/70">Reception</p>
            <p className="display text-3xl sm:text-5xl">
              Every project <em className="spectrum-text">starts here.</em>
            </p>
            <p className="mt-5 max-w-sm text-[15px] leading-relaxed text-bone/80">Past the front desk, the whole studio opens up in one view.</p>
          </Beat>

          <Beat p={progress} from={0.36} to={0.55} className={side}>
            <p className="eyebrow mb-4 !text-bone/70">The studio floor</p>
            <p className="display text-3xl sm:text-5xl">
              One floor. <em className="spectrum-text">One team.</em>
            </p>
            <p className="mt-5 max-w-sm text-[15px] leading-relaxed text-bone/80">
              Architects, interior designers, engineers and site managers sit within a few desks of each other, under a ceiling we planted ourselves.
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

          <Beat p={progress} from={0.58} to={0.68} className={side}>
            <p className="eyebrow mb-4 !text-bone/70">Conference room</p>
            <p className="display text-3xl sm:text-5xl">
              Drawings, samples and budgets on <em className="spectrum-text">one table.</em>
            </p>
          </Beat>

          <Beat p={progress} from={0.71} to={0.77} className={side}>
            <p className="eyebrow mb-4 !text-bone/70">Ideas room</p>
            <p className="display text-3xl sm:text-5xl">
              “Outside the box” is <em className="spectrum-text">carved into the wall.</em>
            </p>
          </Beat>

          <Beat p={progress} from={0.9} to={1.2} className="inset-x-5 bottom-20 sm:inset-x-8 lg:inset-x-12">
            <p className="display text-[length:min(13vw,8svh)] md:text-[length:min(9vw,13svh)]">
              You have seen ours.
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

        {/* how far through the walk */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-[3px] bg-bone/10" aria-hidden>
          <motion.div className="h-full spectrum-line" style={{ width: bar }} />
        </div>

        <motion.div className="pointer-events-none absolute inset-x-0 bottom-12 z-10 flex justify-center sm:bottom-7" style={{ opacity: hint }}>
          <span className="flex items-center gap-3 rounded-full border border-bone/15 bg-black/25 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-bone/85 backdrop-blur-md">
            <span className="h-2 w-2 animate-pulse rounded-full spectrum-line" />
            {loaded < 24 ? "Loading the walk…" : "Scroll to walk in"}
          </span>
        </motion.div>

        <a href="#after-entry" className="absolute bottom-4 right-5 z-20 text-[11px] font-semibold uppercase tracking-[0.2em] text-bone/60 underline-offset-4 hover:text-bone hover:underline sm:bottom-7 sm:right-8 lg:right-12">
          Skip the tour
        </a>
      </div>
    </section>
  );
}
