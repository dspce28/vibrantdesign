"use client";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useScroll, useTransform } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { company } from "@/data/site";
import { featuredProjects, displayName } from "@/data/projects";
import CtaButton from "../CtaButton";
import SafeSection from "../SafeSection";

const HeroScene = dynamic(() => import("../three/HeroScene"), { ssr: false });
const ease = [0.22, 1, 0.36, 1] as const;

export default function Hero({ paint = false }: { paint?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], ["0%", "25%"]);
  const fade = useTransform(scrollYProgress, [0, 0.6], [1, 0]);

  // landscape hero photos from the featured projects
  const reel = useMemo(
    () =>
      featuredProjects
        .map((p) => ({ p, img: p.images.find((i) => i.ratio >= 1.3) ?? p.images[0] }))
        .filter((x) => x.img)
        .slice(0, 6),
    [],
  );
  const slides = useMemo(() => reel.map((r) => ({ src: r.img.src, ratio: r.img.ratio })), [reel]);

  const [mode, setMode] = useState<"pending" | "intro" | "replay" | "static">("pending");
  const [idx, setIdx] = useState(-1);
  const onSlide = useCallback((i: number) => setIdx(i), []);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const gl = (() => {
      try {
        return !!document.createElement("canvas").getContext("webgl2");
      } catch {
        return false;
      }
    })();
    if (reduce || !gl) {
      setMode("static");
      setIdx(0);
      return;
    }
    const seen = sessionStorage.getItem("vd-hero");
    sessionStorage.setItem("vd-hero", "1");
    setMode(seen ? "replay" : "intro");
  }, []);

  const ready = idx >= 0;
  const cur = reel[Math.max(idx, 0)];

  return (
    <section ref={ref} className="theme-dark relative h-[100svh] min-h-[600px] overflow-hidden bg-ink" aria-label="Introduction">
      {mode === "static" && (
        <Image src={reel[0].img.src} alt={`${displayName(reel[0].p)} — interior by Vibrant Designs`} fill priority sizes="100vw" className="object-cover" />
      )}
      {(mode === "intro" || mode === "replay") && (
        <SafeSection
          onError={() => {
            setMode("static");
            setIdx(0);
          }}
        >
          <HeroScene slides={slides} onSlide={onSlide} skipIntro={mode === "replay"} paint={paint} />
        </SafeSection>
      )}

      {/* legibility */}
      <motion.div
        className="pointer-events-none absolute inset-0"
        initial={{ opacity: 0 }}
        animate={{ opacity: ready ? 1 : 0 }}
        transition={{ duration: 1.4 }}
      >
        <div className="absolute inset-x-0 top-0 h-48 bg-gradient-to-b from-ink/80 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-[78%] bg-gradient-to-t from-ink via-ink/55 to-transparent" />
        <div className="absolute inset-y-0 left-0 hidden w-1/2 bg-gradient-to-r from-ink/45 to-transparent md:block" />
      </motion.div>

      {paint && mode !== "static" && (
        <motion.p
          className="pointer-events-none absolute left-1/2 top-24 z-10 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full border border-white/15 bg-black/25 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-white/85 backdrop-blur-md sm:top-28"
          initial={{ opacity: 0, y: -8 }}
          animate={ready ? { opacity: 1, y: 0 } : {}}
          transition={{ delay: 1.6, duration: 0.8 }}
        >
          <span className="h-2 w-2 animate-pulse rounded-full spectrum-line" />
          <span className="hidden sm:inline">Move to turn the design into reality</span>
          <span className="sm:hidden">Touch to turn the design real</span>
        </motion.p>
      )}

      <motion.div className="container-x relative z-10 flex h-full flex-col justify-end pb-8 sm:pb-12" style={{ y, opacity: fade }}>
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <motion.div
            className="max-w-xl"
            initial={{ opacity: 0, y: 24 }}
            animate={ready ? { opacity: 1, y: 0 } : {}}
            transition={{ delay: 0.5, duration: 1, ease }}
          >
            <p className="mb-4 text-[11px] font-semibold uppercase tracking-[0.28em] text-bone/70">
              Ahmedabad · Since {company.founded}
            </p>
            <p className="max-w-md text-[15px] leading-relaxed text-bone/85 sm:text-[17px]">
              We design and build offices, factories, clinics and campuses — from first sketch to the day you get the keys. One team, one
              contract, a {company.warrantyYears}-year warranty.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <CtaButton href="/projects/">View our work</CtaButton>
              <CtaButton href="/plan-your-office/" variant="ghost">
                Plan your office
              </CtaButton>
            </div>
          </motion.div>

          {/* now showing */}
          <motion.div
            className="hidden min-w-[260px] md:block"
            initial={{ opacity: 0, y: 24 }}
            animate={ready ? { opacity: 1, y: 0 } : {}}
            transition={{ delay: 0.7, duration: 1, ease }}
          >
            <p className="mb-3 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.28em] text-bone/60">
              Now showing
              <span className="tabular-nums text-bone/90">
                {String(Math.max(idx, 0) + 1).padStart(2, "0")} / {String(reel.length).padStart(2, "0")}
              </span>
            </p>
            <AnimatePresence mode="wait">
              <motion.div
                key={cur.p.slug}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -14 }}
                transition={{ duration: 0.6, ease }}
              >
                <Link href={`/project/${cur.p.slug}/`} className="group block" data-cursor="View">
                  <span className="display block text-3xl">{displayName(cur.p)}</span>
                  <span className="mt-1 flex items-center gap-2 text-sm text-bone/70">
                    {cur.p.sector}
                    <span className="transition-transform duration-500 group-hover:translate-x-1">→</span>
                  </span>
                </Link>
              </motion.div>
            </AnimatePresence>
            <div className="mt-4 flex gap-1.5" aria-hidden>
              {reel.map((r, i) => (
                <span key={r.p.slug} className={`h-[3px] rounded-full transition-all duration-700 ${i === idx ? "w-10 spectrum-line" : "w-3 bg-bone/30"}`} />
              ))}
            </div>
          </motion.div>
        </div>

        <h1 className="display mt-8 text-[length:min(15vw,9svh)] sm:mt-10 md:text-[length:min(11.5vw,15.5svh)]">
          <span className="sr-only">Vibrant Designs — commercial interior designer and turnkey contractor in Ahmedabad. </span>
          {[
            <>Workplaces</>,
            <>
              <span className="italic spectrum-text">that move</span> people.
            </>,
          ].map((l, i) => (
            <span key={i} className="block overflow-hidden pb-[0.06em]" aria-hidden>
              <motion.span
                className="block"
                initial={{ y: "110%" }}
                animate={ready ? { y: "0%" } : {}}
                transition={{ duration: 1.3, ease, delay: 0.15 + i * 0.12 }}
              >
                {l}
              </motion.span>
            </span>
          ))}
        </h1>
      </motion.div>
    </section>
  );
}
