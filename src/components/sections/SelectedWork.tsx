"use client";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useMotionValue, useSpring } from "motion/react";
import { useState } from "react";
import { featuredProjects, displayName } from "@/data/projects";
import { company } from "@/data/site";
import { SplitReveal, FadeUp } from "../motion/Reveal";
import CtaButton from "../CtaButton";

/**
 * Desktop: an index list; hovering a row floats that project's photo under the cursor.
 * Mobile: plain image cards (no hover on touch).
 */
export default function SelectedWork() {
  const [active, setActive] = useState<number | null>(null);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const x = useSpring(mx, { stiffness: 150, damping: 20, mass: 0.3 });
  const y = useSpring(my, { stiffness: 150, damping: 20, mass: 0.3 });
  const list = featuredProjects;

  return (
    <section className="relative py-28 sm:py-40" aria-labelledby="work-h">
      <div className="container-x">
        <div className="mb-16 flex flex-col justify-between gap-8 sm:flex-row sm:items-end">
          <div>
            <p className="eyebrow mb-6">Selected work</p>
            <SplitReveal as="h2" text="Spaces, delivered." italicWords={["delivered"]} className="display text-6xl sm:text-8xl" />
            <span id="work-h" className="sr-only">
              Selected commercial interior projects
            </span>
          </div>
          <FadeUp>
            <p className="max-w-sm text-bone/70">
              A few of the {company.stats.projects}+ workplaces we have designed and built for brands like Zomato, Sodexo, Abbott and BillDesk.
            </p>
          </FadeUp>
        </div>

        {/* Desktop list */}
        <ul
          className="hidden border-t border-line lg:block"
          onPointerMove={(e) => {
            mx.set(e.clientX);
            my.set(e.clientY);
          }}
          onPointerLeave={() => setActive(null)}
        >
          {list.map((p, i) => (
            <li key={p.slug} className="border-b border-line" onPointerEnter={() => setActive(i)}>
              <Link href={`/project/${p.slug}/`} data-cursor="View" className="group grid grid-cols-[80px_1fr_220px_120px] items-center py-8">
                <span className="text-xs text-stone">{String(i + 1).padStart(2, "0")}</span>
                <span
                  className={`display text-5xl transition-all duration-700 ease-[var(--ease-lux)] xl:text-6xl ${
                    active !== null && active !== i ? "opacity-25" : ""
                  } group-hover:translate-x-6 group-hover:italic`}
                >
                  {p.name}
                </span>
                <span className="text-sm text-bone/70">{p.sector}</span>
                <span className="text-right text-sm text-stone">{p.location ?? "India"}</span>
              </Link>
            </li>
          ))}
        </ul>

        {/* Floating preview */}
        <motion.div className="pointer-events-none fixed left-0 top-0 z-30 hidden lg:block" style={{ x, y }} aria-hidden>
          <AnimatePresence>
            {active !== null && (
              <motion.div
                key="preview"
                className="relative -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-xl"
                style={{ width: 380, height: 260 }}
                initial={{ opacity: 0, scale: 0.6, rotate: -6 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                exit={{ opacity: 0, scale: 0.6 }}
                transition={{ type: "spring", stiffness: 200, damping: 22 }}
              >
                {list.map((p, i) => (
                  <motion.div key={p.slug} className="absolute inset-0" animate={{ opacity: i === active ? 1 : 0, scale: i === active ? 1 : 1.15 }} transition={{ duration: 0.5 }}>
                    <Image src={p.images[0].src} alt="" fill sizes="380px" className="object-cover" />
                  </motion.div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* Mobile cards */}
        <ul className="grid gap-10 sm:grid-cols-2 lg:hidden">
          {list.map((p) => (
            <li key={p.slug}>
              <Link href={`/project/${p.slug}/`} className="block">
                <div className="relative aspect-[4/3] overflow-hidden rounded-xl">
                  <Image src={p.images[0].src} alt={`${displayName(p)} interior`} fill sizes="(min-width:640px) 50vw, 100vw" className="object-cover" />
                </div>
                <p className="display mt-4 text-3xl">{p.name}</p>
                <p className="text-sm text-stone">{p.sector}</p>
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-16">
          <CtaButton href="/projects/" variant="ghost">
            All projects
          </CtaButton>
        </div>
      </div>
    </section>
  );
}
