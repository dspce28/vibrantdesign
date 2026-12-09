"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The logo butterfly as the site-wide pointer: it trails the mouse a little,
 * banks toward the direction of travel, flaps faster while moving and opens
 * up over links. It steps aside wherever the page wants a real cursor (text
 * fields, sliders, the planner's measuring crosshair) and where a labelled
 * disc takes over ([data-cursor]). Mouse and trackpad only.
 */
export default function ButterflyCursor() {
  const el = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);

  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches) return;
    const root = document.documentElement;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    root.setAttribute("data-bcursor", "");
    let tx = -100, ty = -100, x = -100, y = -100, tilt = 0, speed = 0, phase = 0;
    let visible = false, hover = 0, hoverT = 0, down = 0, downT = 0, raf = 0, last = performance.now();

    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      const t = e.target as Element | null;
      const labelled = !!t?.closest?.("[data-cursor],iframe,video");
      const native = t instanceof Element && getComputedStyle(t).cursor !== "none";
      visible = !labelled && !native;
      hoverT = t?.closest?.("a,button,[role=button],summary,label") ? 1 : 0;
      tx = e.clientX;
      ty = e.clientY;
      if (x < -50) { x = tx; y = ty; }
    };
    const leave = () => { visible = false; };
    // moving into an iframe (a 360° tour) or out of the window: the page stops hearing the mouse
    const out = (e: PointerEvent) => { if (!e.relatedTarget) visible = false; };
    const press = () => { downT = 1; };
    const release = () => { downT = 0; };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const k = reduce ? 1 : 1 - Math.pow(0.0005, dt);
      const dx = tx - x, dy = ty - y;
      x += dx * k;
      y += dy * k;
      speed += (Math.min(Math.hypot(dx, dy) / 40, 1) - speed) * Math.min(1, dt * 6);
      tilt += (Math.max(-28, Math.min(28, dx * 0.6)) - tilt) * Math.min(1, dt * 8);
      hover += (hoverT - hover) * Math.min(1, dt * 10);
      down += (downT - down) * Math.min(1, dt * 16);
      phase += dt * (reduce ? 0 : 4 + speed * 14 + hover * 4);
      const flap = 0.55 + 0.45 * Math.cos(phase * Math.PI);
      const s = (1 + hover * 0.3) * (1 - down * 0.18);
      const n = el.current;
      if (n) {
        n.style.opacity = visible ? "1" : "0";
        n.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) rotate(${tilt}deg) scale(${s})`;
        n.style.setProperty("--flap", String(flap));
      }
      raf = requestAnimationFrame(tick);
    };

    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", press);
    window.addEventListener("pointerup", release);
    document.addEventListener("pointerleave", leave);
    window.addEventListener("blur", leave);
    window.addEventListener("pointerout", out);
    raf = requestAnimationFrame(tick);
    setOn(true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", press);
      window.removeEventListener("pointerup", release);
      document.removeEventListener("pointerleave", leave);
      window.removeEventListener("blur", leave);
      window.removeEventListener("pointerout", out);
      root.removeAttribute("data-bcursor");
    };
  }, []);

  if (!on) return null;
  const wing = "absolute top-0 h-full w-1/2 overflow-hidden";
  const img = "absolute top-0 h-full w-[200%] max-w-none bg-contain bg-no-repeat";
  const src = "url(/media/brand/butterfly.webp)";
  return (
    <div
      ref={el}
      aria-hidden
      className="pointer-events-none fixed left-0 top-0 z-[100] h-10 w-[45px] opacity-0 transition-opacity duration-200 [perspective:120px]"
      style={{ filter: "drop-shadow(0 3px 8px rgba(0,0,0,.35))" }}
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
