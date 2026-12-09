"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "motion/react";
import { useEffect, useState } from "react";
import { company, nav } from "@/data/site";
import { services } from "@/data/services";
import Logo from "./Logo";

const ease = [0.22, 1, 0.36, 1] as const;

export default function Header() {
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [solid, setSolid] = useState(false);
  const pathname = usePathname();
  const { scrollY } = useScroll();

  useMotionValueEvent(scrollY, "change", (y) => {
    const prev = scrollY.getPrevious() ?? 0;
    setHidden(y > prev && y > 400 && !open);
    setSolid(y > 40);
  });

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    document.documentElement.style.overflow = open ? "hidden" : "";
  }, [open]);

  return (
    <>
      <motion.header
        className={`fixed inset-x-0 top-0 z-50 transition-colors duration-500 ${((pathname === "/" || pathname.startsWith("/lab/") || pathname.startsWith("/team")) && !solid) || open ? "theme-dark" : ""} ${solid && !open ? "bg-ink/75 backdrop-blur-xl" : ""}`}
        animate={{ y: hidden ? "-100%" : "0%" }}
        transition={{ duration: 0.6, ease }}
      >
        <div className="container-x flex h-20 items-center justify-between gap-6">
          <Logo className="w-36 sm:w-44" />
          <nav aria-label="Primary" className="hidden items-center gap-5 lg:flex xl:gap-8">
            {nav.slice(0, 7).map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className={`link-underline pb-1 text-[13px] font-medium tracking-wide ${pathname.startsWith(n.href) ? "text-bone" : "text-bone/70 hover:text-bone"}`}
              >
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <Link
              href="/contact-us/"
              className="hidden rounded-full border border-line px-5 py-2.5 text-[12px] font-semibold uppercase tracking-[0.18em] transition hover:border-bone/60 sm:inline-flex"
            >
              Start a project
            </Link>
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-controls="site-menu"
              aria-label={open ? "Close menu" : "Open menu"}
              data-cursor=""
              className="relative grid h-12 w-12 place-items-center rounded-full bg-bone text-ink"
            >
              <span className={`absolute h-px w-5 bg-ink transition-transform duration-500 ${open ? "rotate-45" : "-translate-y-[4px]"}`} />
              <span className={`absolute h-px w-5 bg-ink transition-transform duration-500 ${open ? "-rotate-45" : "translate-y-[4px]"}`} />
            </button>
          </div>
        </div>
      </motion.header>

      <AnimatePresence>
        {open && (
          <motion.div
            id="site-menu"
            className="theme-dark fixed inset-0 z-40 overflow-y-auto bg-ink-2"
            initial={{ clipPath: "circle(0% at calc(100% - 64px) 40px)" }}
            animate={{ clipPath: "circle(150% at calc(100% - 64px) 40px)" }}
            exit={{ clipPath: "circle(0% at calc(100% - 64px) 40px)" }}
            transition={{ duration: 0.9, ease }}
          >
            <div className="container-x grid min-h-full gap-14 pb-14 pt-32 lg:grid-cols-[1.4fr_1fr]">
              <nav aria-label="Menu">
                <ul>
                  {nav.map((n, i) => (
                    <li key={n.href} className="overflow-hidden border-b border-line">
                      <motion.div initial={{ y: "100%" }} animate={{ y: "0%" }} transition={{ duration: 0.9, ease, delay: 0.15 + i * 0.06 }}>
                        <Link href={n.href} className="group flex items-baseline justify-between py-4">
                          <span className="display text-5xl transition-[letter-spacing] duration-700 group-hover:italic sm:text-7xl">{n.label}</span>
                          <span className="text-xs text-stone">0{i + 1}</span>
                        </Link>
                      </motion.div>
                    </li>
                  ))}
                </ul>
              </nav>
              <motion.div className="flex flex-col gap-10" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, duration: 0.8 }}>
                <div>
                  <p className="eyebrow mb-5">Services</p>
                  <ul className="space-y-2">
                    {services.map((s) => (
                      <li key={s.slug}>
                        <Link href={`/${s.slug}/`} className="link-underline text-lg text-bone/80 hover:text-bone">
                          {s.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="space-y-1 text-bone/80">
                  <p className="eyebrow mb-5">Talk to us</p>
                  <a href={company.contact.phoneHref} className="block text-2xl text-bone">
                    {company.contact.phone}
                  </a>
                  <a href={`mailto:${company.contact.email}`} className="link-underline">
                    {company.contact.email}
                  </a>
                </div>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
