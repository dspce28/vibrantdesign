"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { clips, type Clip, type FilmGroup } from "@/data/tours";
import { company } from "@/data/site";

const wa = (text: string) => `https://wa.me/${company.contact.whatsapp}?text=${encodeURIComponent(text)}`;
const FIRST = 9;
const groups: ("All" | FilmGroup)[] = ["All", "Commercial", "Industrial", "Residential"];

export const clipPoster = (c: Clip) => `/media/films/${c.id}.webp`;
export const clipEmbed = (c: Clip) => `https://www.youtube-nocookie.com/embed/${c.yt}?autoplay=1&rel=0&playsinline=1`;

function PlayMark() {
  return (
    <span className="flex h-14 w-14 items-center justify-center rounded-full border border-bone/40 bg-ink/45 backdrop-blur-md transition group-hover:scale-110 group-hover:bg-bone group-hover:text-ink">
      <svg viewBox="0 0 24 24" className="ml-0.5 h-5 w-5" fill="currentColor" aria-hidden="true">
        <path d="M8 5v14l11-7z" />
      </svg>
    </span>
  );
}

/** Every project walkthrough film, filterable by type. Nothing loads from YouTube until a film is opened. */
export default function ProjectFilms() {
  const [group, setGroup] = useState<(typeof groups)[number]>("All");
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<Clip | null>(null);

  const list = useMemo(() => (group === "All" ? clips : clips.filter((c) => c.group === group)), [group]);
  const shown = all ? list : list.slice(0, FIRST);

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
      <section className="container-x pb-24" aria-labelledby="films-h">
        <div className="mb-8 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <h2 id="films-h" className="font-display text-3xl sm:text-4xl">Project walkthrough films</h2>
            <p className="mt-3 text-bone/70">{clips.length} films from finished offices, factories and homes. Pick one and walk through it with us.</p>
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter films by type">
            {groups.map((g) => {
              const n = g === "All" ? clips.length : clips.filter((c) => c.group === g).length;
              const on = g === group;
              return (
                <button
                  key={g}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    setGroup(g);
                    setAll(false);
                  }}
                  className={`rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] transition ${on ? "border-bone bg-bone text-ink" : "border-line text-bone/70 hover:border-bone hover:text-bone"}`}
                >
                  {g} <span className="opacity-60">{n}</span>
                </button>
              );
            })}
          </div>
        </div>

        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => setOpen(c)} className="theme-dark group relative block aspect-video w-full overflow-hidden rounded-[24px] bg-ink text-left" aria-label={`Play the film: ${c.title}`}>
                <Image src={clipPoster(c)} alt="" fill sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw" className="object-cover transition duration-700 group-hover:scale-105" />
                <span className="absolute inset-0 bg-gradient-to-t from-ink/95 via-ink/40 to-ink/5" />
                <span className="absolute inset-0 flex items-center justify-center text-bone">
                  <PlayMark />
                </span>
                {c.vertical && <span className="absolute right-4 top-4 rounded-full bg-ink/60 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-bone backdrop-blur-md">Short</span>}
                <span className="absolute inset-x-0 bottom-0 block p-5 text-bone">
                  <span className="block text-[11px] uppercase tracking-[0.2em] text-bone/70">{c.kind}</span>
                  <span className="mt-1 block font-display text-xl leading-tight sm:text-2xl">{c.title}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>

        {list.length > FIRST && !all && (
          <div className="mt-10 flex justify-center">
            <button type="button" onClick={() => setAll(true)} className="rounded-full border border-bone px-7 py-3 text-xs font-semibold uppercase tracking-[0.18em] transition hover:bg-bone hover:text-ink">
              Show all {list.length} films
            </button>
          </div>
        )}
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
            aria-label={`Film: ${open.title}`}
          >
            <div className="flex items-center justify-between gap-4 px-4 py-3 text-bone sm:px-6">
              <p className="min-w-0 truncate font-display text-xl">{open.title}</p>
              <div className="flex shrink-0 items-center gap-2">
                {open.project && (
                  <Link href={`/project/${open.project}/`} className="hidden rounded-full border border-bone/25 px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] hover:bg-bone hover:text-ink sm:block">
                    See the project
                  </Link>
                )}
                <a
                  href={wa(`Hello Vibrant Designs, I just watched the "${open.title}" film on your website. I'd like something like this.`)}
                  target="_blank"
                  rel="noopener"
                  className="rounded-full bg-bone px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-ink"
                >
                  Want this?
                </a>
                <button type="button" onClick={() => setOpen(null)} className="rounded-full border border-bone/25 px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] hover:bg-bone hover:text-ink">
                  Close
                </button>
              </div>
            </div>
            <div className="flex min-h-0 flex-1 items-center justify-center p-3 sm:p-6" onClick={(e) => e.target === e.currentTarget && setOpen(null)}>
              <div
                className={`overflow-hidden rounded-[20px] bg-black ${open.vertical ? "aspect-[9/16] h-full max-w-full" : "aspect-video w-full"}`}
                style={open.vertical ? undefined : { maxWidth: "calc((100dvh - 7rem) * 16 / 9)" }}
              >
                {open.yt ? (
                  <iframe
                    key={open.id}
                    src={clipEmbed(open)}
                    title={`Film: ${open.title}`}
                    className="h-full w-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                    allowFullScreen
                  />
                ) : (
                  <video key={open.id} src={open.file} poster={clipPoster(open)} className="h-full w-full" controls autoPlay playsInline />
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
