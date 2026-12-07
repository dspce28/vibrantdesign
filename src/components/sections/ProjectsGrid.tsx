"use client";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import type { Project, Sector } from "@/data/projects";
import { displayName } from "@/data/projects";

export default function ProjectsGrid({ projects, sectors }: { projects: Project[]; sectors: Sector[] }) {
  const [filter, setFilter] = useState<Sector | "All">("All");
  const list = filter === "All" ? projects : projects.filter((p) => p.sector === filter);
  const tabs: (Sector | "All")[] = ["All", ...sectors];
  return (
    <section className="container-x pb-32">
      <div className="sticky top-20 z-20 -mx-5 mb-12 overflow-x-auto bg-ink/80 px-5 py-4 backdrop-blur-xl sm:mx-0 sm:rounded-full sm:px-2">
        <ul className="flex w-max gap-2" role="tablist" aria-label="Filter projects by sector">
          {tabs.map((t) => (
            <li key={t}>
              <button
                role="tab"
                aria-selected={filter === t}
                onClick={() => setFilter(t)}
                className={`relative rounded-full px-5 py-2.5 text-sm transition-colors ${filter === t ? "text-ink" : "text-bone/70 hover:text-bone"}`}
              >
                {filter === t && <motion.span layoutId="pill" className="absolute inset-0 rounded-full bg-bone" transition={{ type: "spring", stiffness: 300, damping: 30 }} />}
                <span className="relative">
                  {t}
                  <span className="ml-1.5 text-xs opacity-60">{t === "All" ? projects.length : projects.filter((p) => p.sector === t).length}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <motion.ul layout className="grid gap-x-8 gap-y-16 sm:grid-cols-2 lg:grid-cols-3">
        <AnimatePresence mode="popLayout">
          {list.map((p, i) => (
            <motion.li
              key={p.slug}
              layout
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay: Math.min(i, 8) * 0.04 }}
              className={i % 3 === 1 ? "lg:mt-24" : ""}
            >
              <Link href={`/project/${p.slug}/`} data-cursor="View" className="group block">
                <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-ink-3">
                  {p.images[0] && (
                    <Image
                      src={p.images[0].src}
                      alt={`${displayName(p)} — ${p.sector.toLowerCase()} interior design`}
                      fill
                      sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw"
                      className="object-cover transition-transform duration-[1.4s] ease-[var(--ease-lux)] group-hover:scale-[1.06]"
                    />
                  )}
                  {p.images[1] && (
                    <Image
                      src={p.images[1].src}
                      alt=""
                      fill
                      sizes="(min-width:1024px) 33vw, 50vw"
                      className="object-cover opacity-0 transition-opacity duration-700 group-hover:opacity-100"
                    />
                  )}
                </div>
                <div className="mt-5 flex items-baseline justify-between gap-4">
                  <h2 className="display text-3xl transition-all duration-500 group-hover:italic">{p.name}</h2>
                  <span className="shrink-0 text-xs text-stone">{p.sector}</span>
                </div>
                {p.location && <p className="mt-1 text-sm text-bone/60">{p.location}</p>}
              </Link>
            </motion.li>
          ))}
        </AnimatePresence>
      </motion.ul>
    </section>
  );
}
