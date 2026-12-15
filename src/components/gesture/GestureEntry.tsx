"use client";

import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";

/** Way into touch-free mode from any page. Hidden when the page is already inside it. */
export default function GestureEntry() {
  const pathname = usePathname();
  const show = useSyncExternalStore(() => () => {}, () => window.self === window.top, () => false);
  if (!show || pathname.startsWith("/gesture")) return null;
  return (
    <a
      href={`/gesture/?p=${encodeURIComponent(pathname)}`}
      className="theme-dark fixed bottom-4 left-4 z-[70] flex items-center gap-2 rounded-full border border-bone/15 bg-ink/90 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-bone shadow-[0_12px_40px_-12px_rgba(10,5,15,.6)] backdrop-blur-xl sm:bottom-6 sm:left-6"
    >
      <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11m0-1.5V4a1.5 1.5 0 0 1 3 0v7m0-4.5a1.5 1.5 0 0 1 3 0V12m0-2a1.5 1.5 0 0 1 3 0v5a7 7 0 0 1-7 7h-1.2a6 6 0 0 1-4.6-2.2L4.5 16a1.6 1.6 0 0 1 2.4-2.1L8 15" />
      </svg>
      Use hand gestures
    </a>
  );
}
