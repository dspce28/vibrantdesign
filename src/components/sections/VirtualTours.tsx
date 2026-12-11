"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { tours, film, type Tour } from "@/data/tours";
import { company } from "@/data/site";
import ProjectFilms from "@/components/sections/ProjectFilms";

const wa = (text: string) => `https://wa.me/${company.contact.whatsapp}?text=${encodeURIComponent(text)}`;
const NUDGE_AFTER_MS = 40000;

/** The studio film plus a grid of 360° tours that open full-screen on demand. */
export default function VirtualTours() {
  const [open, setOpen] = useState<Tour | null>(null);
  const [nudge, setNudge] = useState(false);
  const [filmDone, setFilmDone] = useState(false);

  // after a real look around, offer the next step without blocking the tour
  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => setNudge(true), NUDGE_AFTER_MS);
    return () => {
      window.clearTimeout(t);
      setNudge(false);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", key);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", key);
      document.body.style.overflow = prev;
    };
  }, [open]);

  return (
    <>
      <section className="container-x pb-20" aria-labelledby="film-h">
        <div className="mb-6 flex items-end justify-between gap-6">
          <h2 id="film-h" className="font-display text-3xl sm:text-4xl">{film.title}</h2>
          <span className="hidden text-xs uppercase tracking-[0.2em] text-bone/60 sm:block">2 min · sound on</span>
        </div>
        <div className="theme-dark relative overflow-hidden rounded-[28px] bg-ink shadow-[0_40px_80px_-40px_rgba(30,15,40,.6)]">
          <video className="aspect-video w-full" controls playsInline preload="none" poster={film.poster} onEnded={() => setFilmDone(true)} onPlay={() => setFilmDone(false)}>
            <source src={film.src1080} type="video/mp4" media="(min-width: 1024px)" />
            <source src={film.src720} type="video/mp4" />
          </video>
          <AnimatePresence>
            {filmDone && (
              <motion.div
                className="absolute inset-0 flex flex-col items-center justify-center gap-5 bg-ink/80 p-6 text-center text-bone backdrop-blur-md"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <p className="text-[11px] uppercase tracking-[0.22em] text-bone/70">That was two minutes. The real thing takes an hour.</p>
                <p className="max-w-xl font-display text-3xl leading-tight sm:text-5xl">Walk a finished Vibrant office in person.</p>
                <div className="flex flex-wrap justify-center gap-3">
                  <a href={wa("Hello Vibrant Designs, I watched the Veolia office film on your website. I'd like to book a visit to one of your finished offices.")} target="_blank" rel="noopener" className="rounded-full bg-bone px-6 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-ink">
                    Book a site visit
                  </a>
                  <button type="button" onClick={(e) => { setFilmDone(false); const v = e.currentTarget.closest(".relative")?.querySelector("video"); if (v) { v.currentTime = 0; void v.play(); } }} className="rounded-full border border-bone/30 px-6 py-3 text-xs font-semibold uppercase tracking-[0.18em]">
                    Watch again
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>

      <ProjectFilms />

      <section className="container-x pb-28" aria-labelledby="tours-h">
        <div className="mb-8 max-w-2xl">
          <h2 id="tours-h" className="font-display text-3xl sm:text-4xl">Step inside in 360°</h2>
          <p className="mt-3 text-bone/70">Drag to look around, click the floor to move, and switch rooms from the strip at the bottom. Works with a VR headset too.</p>
        </div>
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {tours.map((t) => (
            <li key={t.slug}>
              <button
                type="button"
                onClick={() => setOpen(t)}
                className="theme-dark group relative block aspect-[4/3.4] w-full overflow-hidden rounded-[24px] bg-ink text-left"
                aria-label={`Open the 360° tour: ${t.title}`}
              >
                <Image src={`/media/tours/${t.slug}.webp`} alt="" fill sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw" className="object-cover transition duration-700 group-hover:scale-105" />
                <span className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/10 to-transparent" />
                <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 text-bone sm:p-6">
                  <span>
                    <span className="block text-[11px] uppercase tracking-[0.2em] text-bone/70">{t.kind}</span>
                    <span className="mt-1 block font-display text-2xl leading-tight">{t.title}</span>
                  </span>
                  <span className="shrink-0 rounded-full border border-bone/30 bg-bone/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] backdrop-blur-md transition group-hover:bg-bone group-hover:text-ink">
                    Enter
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <AnimatePresence>
        {open && (
          <motion.div
            className="theme-dark fixed inset-0 z-[90] flex flex-col bg-ink/95 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            role="dialog"
            aria-modal="true"
            aria-label={`360° tour: ${open.title}`}
          >
            <div className="flex items-center justify-between gap-4 px-4 py-3 text-bone sm:px-6">
              <p className="min-w-0 truncate font-display text-xl">{open.title}</p>
              <div className="flex shrink-0 items-center gap-2">
                <a
                  href={wa(`Hello Vibrant Designs, I just toured "${open.title}" on your website. I'd like something like this for our office.`)}
                  target="_blank"
                  rel="noopener"
                  className="rounded-full bg-bone px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-ink"
                >
                  <span className="sm:hidden">Want this?</span>
                  <span className="hidden sm:inline">Want this for your office?</span>
                </a>
                <button type="button" onClick={() => setOpen(null)} className="rounded-full border border-bone/25 px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] hover:bg-bone hover:text-ink">
                  Close
                </button>
              </div>
            </div>
            <iframe
              key={open.slug}
              src={open.kuula}
              title={`360° tour: ${open.title}`}
              className="w-full flex-1 border-0"
              allow="xr-spatial-tracking; gyroscope; accelerometer; fullscreen"
              allowFullScreen
            />
            <AnimatePresence>
              {nudge && (
                <motion.aside
                  className="absolute bottom-24 left-4 right-4 max-w-sm rounded-[22px] border border-bone/15 bg-ink/90 p-5 text-bone shadow-2xl backdrop-blur-xl sm:bottom-28 sm:left-6 sm:right-auto"
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 24 }}
                  transition={{ type: "spring", stiffness: 260, damping: 26 }}
                  aria-live="polite"
                >
                  <button type="button" onClick={() => setNudge(false)} className="absolute right-3 top-3 h-8 w-8 rounded-full text-bone/60 hover:text-bone" aria-label="Dismiss">
                    ✕
                  </button>
                  <span className="mb-3 block h-[3px] w-12 rounded-full spectrum-line" />
                  <p className="pr-6 font-display text-xl leading-snug">Like this space? We'll plan one for your floor.</p>
                  <div className="mt-4 flex flex-col gap-2">
                    <a
                      href={wa(`Hello Vibrant Designs, I toured "${open.title}" on your website and would like a similar office. Can we talk?`)}
                      target="_blank"
                      rel="noopener"
                      className="rounded-full bg-bone px-4 py-2.5 text-center text-xs font-semibold uppercase tracking-[0.16em] text-ink"
                    >
                      Talk to a designer on WhatsApp
                    </a>
                    <a
                      href={wa(`Hello Vibrant Designs, I toured "${open.title}" on your website. Please send me similar ${open.kind.toLowerCase()} projects.`)}
                      target="_blank"
                      rel="noopener"
                      className="rounded-full border border-bone/25 px-4 py-2.5 text-center text-xs font-semibold uppercase tracking-[0.16em]"
                    >
                      Send me similar projects
                    </a>
                    <Link href="/plan-your-office/" className="pt-1 text-center text-xs text-bone/70 underline-offset-4 hover:underline">
                      Or plan your layout in 60 seconds →
                    </Link>
                  </div>
                </motion.aside>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
