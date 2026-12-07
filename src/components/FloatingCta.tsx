"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { company } from "@/data/site";

/** Bottom-right pill that appears after the first screen: plan your office + WhatsApp. */
export default function FloatingCta() {
  const pathname = usePathname();
  const [show, setShow] = useState(false);
  const hidden = pathname.startsWith("/contact-us") || pathname.startsWith("/plan-your-office");

  useEffect(() => {
    const on = () => setShow(window.scrollY > window.innerHeight * 0.9);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, [pathname]);

  return (
    <AnimatePresence>
      {show && !hidden && (
        <motion.div
          className="fixed bottom-4 right-4 z-40 flex items-center gap-2 sm:bottom-6 sm:right-6"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 30 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          <Link
            href="/plan-your-office/"
            className="group relative overflow-hidden rounded-full p-[1.5px] shadow-[0_18px_40px_-12px_rgb(26_19_32/0.55)]"
          >
            <span className="absolute inset-0 spectrum-line" aria-hidden />
            <span className="relative flex items-center gap-2.5 rounded-full bg-[#1a1320] px-5 py-3.5 text-[12px] font-semibold uppercase tracking-[0.16em] text-[#f3eee6]">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
                <rect x="1.5" y="1.5" width="13" height="13" rx="1" stroke="currentColor" />
                <path d="M1.5 6h6V1.5M9.5 14.5V9h5" stroke="currentColor" />
              </svg>
              Plan your office
            </span>
          </Link>
          <a
            href={`https://wa.me/${company.contact.whatsapp}?text=${encodeURIComponent("Hello Vibrant Designs, I'd like to discuss an interior project.")}`}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Chat on WhatsApp"
            className="grid h-[50px] w-[50px] place-items-center rounded-full bg-[#25D366] text-white shadow-[0_18px_40px_-12px_rgb(0_0_0/0.45)] transition-transform hover:scale-105"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
              <path d="M17.5 14.4c-.3-.1-1.8-.9-2-1-.3-.1-.5-.1-.7.1-.2.3-.8 1-.9 1.2-.2.2-.3.2-.6.1-.3-.1-1.3-.5-2.4-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6l.4-.5c.2-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.8-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.2-.3-.3-.6-.4zM12 21.8c-1.8 0-3.5-.5-5-1.4l-.4-.2-3.7 1 1-3.6-.2-.4c-1-1.6-1.5-3.4-1.5-5.2 0-5.4 4.4-9.8 9.8-9.8 2.6 0 5.1 1 6.9 2.9 1.9 1.9 2.9 4.3 2.9 6.9 0 5.4-4.4 9.8-9.8 9.8zM20.3 3.7C18.1 1.4 15.1.2 12 .2 5.5.2.2 5.5.2 12c0 2.1.5 4.1 1.6 5.9L.1 23.8l6-1.6c1.7.9 3.7 1.4 5.7 1.4 6.5 0 11.8-5.3 11.8-11.8 0-3.1-1.2-6.1-3.3-8.1z" />
            </svg>
          </a>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
