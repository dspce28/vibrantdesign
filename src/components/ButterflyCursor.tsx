"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The logo butterfly as the pointer inside `scope`: it trails the mouse a
 * little, banks toward the direction of travel and flaps faster while moving.
 * Over links and buttons the native pointer takes over. Mouse and trackpad only; touch keeps the native behaviour.
 */
export default function ButterflyCursor({ scope }: { scope: React.RefObject<HTMLElement | null> }) {
  const el = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const host = scope.current;
    if (!host || !window.matchMedia("(pointer: fine)").matches) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    host.style.cursor = "none";
    let tx = -100, ty = -100, x = -100, y = -100, tilt = 0, speed = 0, phase = 0, inside = false, raf = 0, shown = false, last = performance.now();

    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      const r = host.getBoundingClientRect();
      inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
        && !(e.target as Element | null)?.closest?.("a,button");
      tx = e.clientX;
      ty = e.clientY;
      if (x < -50) { x = tx; y = ty; }
    };
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const k = reduce ? 1 : 1 - Math.pow(0.0008, dt);
      const dx = tx - x, dy = ty - y;
      x += dx * k;
      y += dy * k;
      const v = Math.hypot(dx, dy);
      speed += (Math.min(v / 40, 1) - speed) * Math.min(1, dt * 6);
      tilt += (Math.max(-28, Math.min(28, dx * 0.6)) - tilt) * Math.min(1, dt * 8);
      phase += dt * (reduce ? 0 : 5 + speed * 14);
      const flap = 0.55 + 0.45 * Math.cos(phase * Math.PI);
      const n = el.current;
      if (n) {
        n.style.opacity = inside ? "1" : "0";
        if (shown !== inside) { shown = inside; document.documentElement.toggleAttribute("data-butterfly", inside); }
        n.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) rotate(${tilt}deg)`;
        n.style.setProperty("--flap", String(flap));
      }
      raf = requestAnimationFrame(tick);
    };
    const leave = () => { inside = false; };
    window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", leave);
    raf = requestAnimationFrame(tick);
    setOn(true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", leave);
      host.style.cursor = "";
      document.documentElement.removeAttribute("data-butterfly");
    };
  }, [scope]);

  if (!on) return null;
  const wing = "absolute top-0 h-full w-1/2 overflow-hidden";
  const img = "absolute top-0 h-full w-[200%] max-w-none bg-contain bg-no-repeat";
  const src = "url(/media/brand/butterfly.webp)";
  return (
    <div
      ref={el}
      aria-hidden
      className="pointer-events-none fixed left-0 top-0 z-[60] h-12 w-[54px] opacity-0 transition-opacity duration-300 [perspective:120px]"
      style={{ filter: "drop-shadow(0 4px 10px rgba(0,0,0,.45))" }}
    >
      <span className={`${wing} left-0 origin-right`} style={{ transform: "rotateY(calc((1 - var(--flap, 1)) * 70deg))" }}>
        <span className={`${img} left-0`} style={{ backgroundImage: src }} />
      </span>
      <span className={`${wing} right-0 origin-left`} style={{ transform: "rotateY(calc((1 - var(--flap, 1)) * -70deg))" }}>
        <span className={`${img} right-0`} style={{ backgroundImage: src, backgroundPosition: "right" }} />
      </span>
    </div>
  );
}
