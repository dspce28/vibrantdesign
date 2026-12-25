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

  // pages that open on photography or a dark stage keep the bar dark until scrolled
  const onDark = (pathname === "/" || pathname.startsWith("/lab/") || pathname.startsWith("/team")) && !solid;

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    document.documentElement.style.overflow = open ? "hidden" : "";
  }, [open]);

  return (
    <>
      <motion.header
        className={`fixed inset-x-0 top-0 z-50 pt-3 ${onDark || open ? "theme-dark" : ""}`}
        animate={{ y: hidden ? "-120%" : "0%" }}
        transition={{ duration: 0.6, ease }}
      >
        <div className="container-x">
          <div
            className={`flex h-16 items-center justify-between gap-4 rounded-full pl-5 pr-2 transition-[background-color,box-shadow,border-color] duration-500 sm:pl-7 ${open ? "border border-transparent" : "glass"}`}
          >
            <Logo className="w-32 sm:w-40" />
            <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
              {nav.slice(0, 6).map((n) => {
                const on = pathname.startsWith(n.href);
                return (
                  <Link
                    key={n.href}
                    href={n.href}
                    aria-current={on ? "page" : undefined}
                    className={`rounded-full px-3.5 py-2 text-[13px] font-medium transition-colors xl:px-4 ${on ? "bg-bone/10 text-bone" : "text-bone/70 hover:bg-bone/5 hover:text-bone"}`}
                  >
                    {n.label}
                  </Link>
                );
              })}
            </nav>
            <div className="flex items-center gap-2">
              <Link
                href="/contact-us/"
                className="group hidden items-center gap-2 rounded-full bg-bone py-2 pl-5 pr-2 text-[12px] font-semibold uppercase tracking-[0.14em] text-ink sm:inline-flex"
              >
                Start a project
                <span className="grid h-8 w-8 place-items-center rounded-full bg-ink text-bone transition-transform duration-500 group-hover:-rotate-45" aria-hidden>
                  →
                </span>
              </Link>
              <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-expanded={open}
                aria-controls="site-menu"
                aria-label={open ? "Close menu" : "Open menu"}
                data-cursor=""
                className="relative grid h-12 w-12 place-items-center rounded-full border border-line text-bone"
              >
                <span className={`absolute h-px w-5 bg-bone transition-transform duration-500 ${open ? "rotate-45" : "-translate-y-[4px]"}`} />
                <span className={`absolute h-px w-5 bg-bone transition-transform duration-500 ${open ? "-rotate-45" : "translate-y-[4px]"}`} />
              </button>
            </div>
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
