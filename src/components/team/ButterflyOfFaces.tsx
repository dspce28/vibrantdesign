"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { leaders, people, deptColor, departments, type Person } from "@/data/team";
import { spectrum } from "@/data/site";

/**
 * Everyone on the team, placed at equal spacing along the butterfly curve of
 * the logo and drifting slowly around it. Hover a face to pause the flight and
 * read who it is; click to jump to their card.
 */

// same wing curve as the hero shader: r(θ) = e^cos θ − 2 cos 4θ + 0.18 sin(3θ + 2.7)
const rr = (t: number) => Math.exp(Math.cos(t)) - 2 * Math.cos(4 * t) + 0.18 * Math.sin(3 * t + 2.7);

function buildCurve(n = 1400) {
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI * 2;
    const r = rr(t);
    pts.push({ x: r * Math.sin(t), y: -r * Math.cos(t) });
  }
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of pts) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  const span = Math.max(maxX - minX, maxY - minY);
  const norm = pts.map((p) => ({ x: (p.x - (minX + maxX) / 2) / span, y: (p.y - (minY + maxY) / 2) / span }));
  const len = [0];
  for (let i = 1; i < norm.length; i++) len.push(len[i - 1] + Math.hypot(norm[i].x - norm[i - 1].x, norm[i].y - norm[i - 1].y));
  return { pts: norm, len, total: len[len.length - 1], aspect: (maxY - minY) / (maxX - minX) };
}

function at(c: ReturnType<typeof buildCurve>, s: number) {
  const d = ((s % 1) + 1) % 1 * c.total;
  let lo = 0, hi = c.len.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (c.len[m] < d) lo = m; else hi = m;
  }
  const f = (d - c.len[lo]) / Math.max(1e-9, c.len[hi] - c.len[lo]);
  return { x: c.pts[lo].x + (c.pts[hi].x - c.pts[lo].x) * f, y: c.pts[lo].y + (c.pts[hi].y - c.pts[lo].y) * f };
}

export default function ButterflyOfFaces() {
  const everyone = useMemo<Person[]>(() => {
    // interleave departments so colours spread around the wings, leaders spaced evenly
    const rest = [...people];
    const out: Person[] = [];
    for (let k = 0; rest.length; k++) {
      const d = departments[k % departments.length].id;
      const i = rest.findIndex((p) => p.dept === d);
      if (i >= 0) out.push(rest.splice(i, 1)[0]);
    }
    const step = Math.round(out.length / leaders.length);
    leaders.forEach((l, i) => out.splice(i * (step + 1), 0, l));
    return out;
  }, []);
  const curve = useMemo(() => buildCurve(), []);
  const path = useMemo(
    () => curve.pts.map((p, i) => `${i ? "L" : "M"}${(p.x * 100 + 50).toFixed(2)} ${(p.y * 100 + 50).toFixed(2)}`).join(" ") + "Z",
    [curve],
  );
  const box = useRef<HTMLDivElement>(null);
  const nodes = useRef<(HTMLButtonElement | null)[]>([]);
  const [hover, setHover] = useState<Person | null>(null);
  const paused = useRef(false);
  // roll call: each face lands with its name in the centre, one by one
  const STEP = 0.22;
  const [roll, setRoll] = useState(-1);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setRoll(everyone.length + 1); return; }
    const t0 = performance.now() + 600;
    let raf = 0;
    const step = (now: number) => {
      const i = Math.floor((now - t0) / (STEP * 1000));
      setRoll((r) => (r === i ? r : i));
      if (i <= everyone.length + 8) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [everyone]);
  const rolling = roll < everyone.length + 6;
  const current = roll >= 0 && roll < everyone.length ? everyone[roll] : null;

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let off = 0, raf = 0, last = performance.now(), visible = true;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    if (box.current) io.observe(box.current);
    const place = () => {
      const n = everyone.length;
      nodes.current.forEach((el, i) => {
        if (!el) return;
        const p = at(curve, i / n + off);
        el.style.left = `${p.x * 100 + 50}%`;
        el.style.top = `${p.y * 100 + 50}%`;
      });
    };
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (visible && !paused.current && !reduce) off += dt * 0.006;
      if (visible) place();
      raf = requestAnimationFrame(tick);
    };
    place();
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); io.disconnect(); };
  }, [curve, everyone]);

  const go = (p: Person) => document.getElementById(p.slug)?.scrollIntoView({ behavior: "smooth", block: "center" });

  return (
    <div ref={box} className="relative mx-auto aspect-square w-full max-w-[min(780px,calc(100svh-120px))]">
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
        <defs>
          <linearGradient id="wing" x1="0" y1="0" x2="1" y2="1">
            {spectrum.map((c, i) => <stop key={c} offset={i / (spectrum.length - 1)} stopColor={c} />)}
          </linearGradient>
        </defs>
        <path d={path} fill="none" stroke="url(#wing)" strokeWidth="0.35" strokeLinejoin="round" className="opacity-70" pathLength={1} strokeDasharray="1" style={{ animation: "draw-wing 3.2s cubic-bezier(.6,.1,.2,1) both" }} />
        <path d={path} fill="none" stroke="url(#wing)" strokeWidth="2.4" className="opacity-[0.12] blur-[3px]" />
      </svg>

      <ul className="absolute inset-0" onMouseLeave={() => { paused.current = false; setHover(null); }}>
        {everyone.map((p, i) => {
          const lead = p.dept === "leadership";
          return (
            <li key={p.slug}>
              <button
                ref={(el) => { nodes.current[i] = el; }}
                type="button"
                onMouseEnter={() => { paused.current = true; setHover(p); }}
                onFocus={() => { paused.current = true; setHover(p); }}
                onBlur={() => { paused.current = false; setHover(null); }}
                onClick={() => go(p)}
                aria-label={`${p.name}, ${p.role}`}
                className={`face-pop absolute -translate-x-1/2 -translate-y-1/2 rounded-full p-[2px] transition-[transform,box-shadow] duration-300 hover:z-10 hover:scale-[1.6] focus-visible:z-10 focus-visible:scale-[1.6] ${lead ? "h-[9.5%] w-[9.5%]" : "h-[7.2%] w-[7.2%]"}`}
                style={{
                  background: lead ? `conic-gradient(${spectrum.join(",")},${spectrum[0]})` : deptColor(p.dept),
                  animationDelay: `${0.6 + i * STEP}s`,
                  boxShadow: hover?.slug === p.slug ? `0 0 0 4px ${lead ? "rgba(255,255,255,.2)" : deptColor(p.dept) + "55"}, 0 12px 30px -8px rgba(0,0,0,.6)` : "0 8px 20px -10px rgba(0,0,0,.6)",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/media/team/${p.slug}-face.webp`} alt="" className="h-full w-full rounded-full object-cover" loading="lazy" draggable={false} />
              </button>
            </li>
          );
        })}
      </ul>

      <div aria-hidden className={`pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center text-center transition-opacity duration-700 ${rolling ? "opacity-100" : "opacity-0"}`}>
        <p className="text-[10px] uppercase tracking-[0.3em] text-bone/50">{current ? `${Math.min(roll + 1, everyone.length)} / ${everyone.length}` : " "}</p>
        <p key={current?.slug ?? "end"} className="roll-in mt-2 rounded-full bg-ink/85 px-6 py-1.5 font-display shadow-[0_10px_40px_rgba(0,0,0,.5)] text-2xl text-bone backdrop-blur-sm sm:text-4xl">
          {current ? current.name.split(" ")[0] : roll >= everyone.length ? <span className="spectrum-text italic">One butterfly.</span> : " "}
        </p>
        <p className="mt-1 text-[10px] uppercase tracking-[0.22em]" style={{ color: current ? (current.dept === "leadership" ? "#fff" : deptColor(current.dept)) : undefined }}>
          {current?.role ?? " "}
        </p>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-[6%] flex justify-center">
        <div className={`rounded-full border border-bone/15 bg-ink/70 px-5 py-2.5 text-center backdrop-blur-md transition-all duration-300 ${hover ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"}`}>
          <p className="font-display text-lg leading-tight text-bone">{hover?.name ?? " "}</p>
          <p className="text-[11px] uppercase tracking-[0.2em]" style={{ color: hover ? (hover.dept === "leadership" ? "#fff" : deptColor(hover.dept)) : undefined }}>
            {hover?.role ?? " "}
          </p>
        </div>
      </div>
    </div>
  );
}
