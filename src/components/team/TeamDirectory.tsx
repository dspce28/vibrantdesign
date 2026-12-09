"use client";

import { useState } from "react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { departments, people, type DeptId } from "@/data/team";
import { spectrum } from "@/data/site";

/** Seven ribbons, seven departments: filter the team and the cards rearrange. */
export default function TeamDirectory() {
  const [dept, setDept] = useState<DeptId | "all">("all");
  const list = dept === "all" ? people : people.filter((p) => p.dept === dept);
  const active = departments.find((d) => d.id === dept);

  return (
    <LayoutGroup>
      <div className="mb-10 flex flex-wrap gap-2" role="tablist" aria-label="Departments">
        {[{ id: "all" as const, label: "Everyone", color: "" }, ...departments].map((d) => {
          const on = dept === d.id;
          return (
            <button
              key={d.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setDept(d.id)}
              className={`relative flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] transition-colors ${on ? "border-transparent text-ink" : "border-bone/15 text-bone/75 hover:text-bone"}`}
            >
              {on && (
                <motion.span
                  layoutId="dept-pill"
                  className="absolute inset-0 rounded-full"
                  style={{ background: d.color || `linear-gradient(90deg, ${spectrum.join(",")})` }}
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                />
              )}
              <span className="relative h-2 w-2 rounded-full" style={{ background: d.color || "conic-gradient(" + spectrum.join(",") + ")", boxShadow: on ? "0 0 0 2px rgba(255,255,255,.6)" : undefined }} />
              <span className="relative">{d.label}</span>
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        <motion.p
          key={dept}
          className="mb-8 max-w-xl text-bone/70"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.25 }}
        >
          {active ? active.blurb : `${people.length} of our 40+ people, across seven departments. Hover anyone to meet them.`}
        </motion.p>
      </AnimatePresence>

      <motion.ul layout className="grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        <AnimatePresence mode="popLayout">
          {list.map((p, i) => {
            const color = departments.find((d) => d.id === p.dept)!.color;
            return (
              <motion.li
                layout
                key={p.slug}
                id={p.slug}
                className="group scroll-mt-32"
                initial={{ opacity: 0, y: 30, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ type: "spring", stiffness: 260, damping: 28, delay: Math.min(i, 10) * 0.03 }}
              >
                <div className="relative aspect-[4/5] overflow-hidden rounded-t-full rounded-b-[22px] bg-[#d6d4d2]">
                  {/* ribbon that sweeps up behind the portrait on hover */}
                  <span
                    className="absolute inset-x-0 bottom-0 h-0 transition-[height] duration-500 ease-out group-hover:h-full"
                    style={{ background: `linear-gradient(to top, ${color}, ${color}00)` }}
                  />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/media/team/${p.slug}.webp`}
                    alt={`${p.name}, ${p.role} at Vibrant Designs`}
                    loading="lazy"
                    className="relative h-full w-full object-cover object-top mix-blend-multiply transition duration-500 group-hover:scale-[1.04]"
                  />
                </div>
                <div className="mt-4 flex items-start gap-3">
                  <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full transition-transform duration-300 group-hover:scale-150" style={{ background: color }} />
                  <div>
                    <p className="font-display text-lg leading-tight text-bone">{p.name}</p>
                    <p className="mt-1 text-[11px] uppercase tracking-[0.16em] text-bone/55">{p.role}</p>
                  </div>
                </div>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </motion.ul>
    </LayoutGroup>
  );
}
