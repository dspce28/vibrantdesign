"use client";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useMotionValue, useSpring } from "motion/react";
import { useState } from "react";
import { projects, type Sector } from "@/data/projects";
import { FadeUp } from "../motion/Reveal";

const items: { name: string; href: string; sector: Sector }[] = [
  { name: "IT & corporate offices", href: "/office-interior-design/", sector: "IT & Technology" },
  { name: "Factories & warehouses", href: "/industrial-interior-design/", sector: "Industrial" },
  { name: "Hospitals & clinics", href: "/healthcare-interior-design/", sector: "Healthcare" },
  { name: "Schools & colleges", href: "/education-interior-design/", sector: "Education" },
  { name: "Shops, cafés & gyms", href: "/retail-interior-design/", sector: "Retail & Fitness" },
  { name: "Law & CA firms", href: "/office-interior-design/", sector: "Professional" },
  { name: "Corporate headquarters", href: "/office-interior-design/", sector: "Corporate" },
];

const count = (s: Sector) => projects.filter((p) => p.sector === s).length;
const cover = (s: Sector) => projects.find((p) => p.sector === s && p.images[0])?.images[0]?.src;

/** Sector index: hovering a sector floats a photo from that sector beside the cursor. */
export default function Sectors() {
  const [active, setActive] = useState<number | null>(null);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const x = useSpring(mx, { stiffness: 160, damping: 22, mass: 0.3 });
  const y = useSpring(my, { stiffness: 160, damping: 22, mass: 0.3 });

  return (
    <section className="container-x pb-28 sm:pb-40" aria-labelledby="sectors-h">
      <h2 id="sectors-h" className="eyebrow mb-10">
        Sectors we design for
      </h2>
      <ul
        className="flex flex-wrap gap-x-4 gap-y-3"
        onPointerMove={(e) => {
          mx.set(e.clientX);
          my.set(e.clientY);
        }}
        onPointerLeave={() => setActive(null)}
      >
        {items.map((it, i) => (
          <FadeUp as="li" key={it.name} delay={i * 0.04} y={20}>
            <Link
              href={it.href}
              onPointerEnter={(e) => e.pointerType === "mouse" && setActive(i)}
              className={`display group inline-flex items-center gap-4 text-3xl transition-all duration-500 sm:text-5xl ${
                active === null ? "text-bone/60" : active === i ? "text-bone" : "text-bone/20"
              }`}
            >
              <span className="group-hover:italic">{it.name}</span>
              <sup className="font-sans text-xs font-semibold tabular-nums text-stone">{String(count(it.sector)).padStart(2, "0")}</sup>
              <span className="text-bone/20">/</span>
            </Link>
          </FadeUp>
        ))}
      </ul>

      <motion.div className="pointer-events-none fixed left-0 top-0 z-30 hidden lg:block" style={{ x, y }} aria-hidden>
        <AnimatePresence>
          {active !== null && (
            <motion.div
              className="relative ml-8 mt-8 h-[220px] w-[300px] overflow-hidden rounded-2xl shadow-2xl"
              initial={{ opacity: 0, scale: 0.7, rotate: 6 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              exit={{ opacity: 0, scale: 0.7 }}
              transition={{ type: "spring", stiffness: 220, damping: 22 }}
            >
              {items.map((it, i) => {
                const src = cover(it.sector);
                return src ? (
                  <motion.div key={it.name} className="absolute inset-0" animate={{ opacity: i === active ? 1 : 0, scale: i === active ? 1 : 1.12 }} transition={{ duration: 0.5 }}>
                    <Image src={src} alt="" fill sizes="300px" className="object-cover" />
                  </motion.div>
                ) : null;
              })}
              <span className="absolute bottom-3 left-3 rounded-full bg-[#f3eee6]/90 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#1a1320]">
                {count(items[active].sector)} projects
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </section>
  );
}
