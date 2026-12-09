"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import { tours, film, type Tour } from "@/data/tours";

/** The studio film plus a grid of 360° tours that open full-screen on demand. */
export default function VirtualTours() {
  const [open, setOpen] = useState<Tour | null>(null);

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
        <div className="theme-dark overflow-hidden rounded-[28px] bg-ink shadow-[0_40px_80px_-40px_rgba(30,15,40,.6)]">
          <video className="aspect-video w-full" controls playsInline preload="none" poster={film.poster}>
            <source src={film.src1080} type="video/mp4" media="(min-width: 1024px)" />
            <source src={film.src720} type="video/mp4" />
          </video>
        </div>
      </section>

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
              <p className="font-display text-xl">{open.title}</p>
              <button type="button" onClick={() => setOpen(null)} className="rounded-full border border-bone/25 px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] hover:bg-bone hover:text-ink">
                Close
              </button>
            </div>
            <iframe
              key={open.slug}
              src={open.kuula}
              title={`360° tour: ${open.title}`}
              className="w-full flex-1 border-0"
              allow="xr-spatial-tracking; gyroscope; accelerometer; fullscreen"
              allowFullScreen
            />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
