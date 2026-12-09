"use client";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { spectrum } from "@/data/site";

/** First-visit-only intro. Purely an overlay: the page underneath is already rendered. */
export default function Preloader() {
  const [show, setShow] = useState(false);
  const pathname = usePathname();
  useEffect(() => {
    if (pathname === "/" || pathname.startsWith("/lab/") || pathname.startsWith("/team")) return; // the home hero has its own intro
    if (sessionStorage.getItem("vd-intro") || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    sessionStorage.setItem("vd-intro", "1");
    setShow(true);
    const t = setTimeout(() => setShow(false), 1900);
    return () => clearTimeout(t);
  }, [pathname]);
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-ink"
          exit={{ clipPath: "inset(0 0 100% 0)" }}
          transition={{ duration: 1, ease: [0.76, 0, 0.24, 1] }}
          aria-hidden
        >
          <div className="flex flex-col items-center gap-6">
            <div className="flex h-16 items-end gap-1.5">
              {spectrum.map((c, i) => (
                <motion.span
                  key={c}
                  className="block w-1.5 rounded-full"
                  style={{ background: c }}
                  initial={{ height: 0 }}
                  animate={{ height: [0, 64, 24 + ((i * 13) % 40)] }}
                  transition={{ duration: 1.2, delay: i * 0.07, ease: [0.22, 1, 0.36, 1] }}
                />
              ))}
            </div>
            <motion.p
              className="display text-2xl italic text-bone"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5, duration: 0.8 }}
            >
              Vibrant Designs
            </motion.p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
