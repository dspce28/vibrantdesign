"use client";
import Image from "next/image";
import Link from "next/link";
import { motion, useMotionTemplate, useMotionValue, useSpring } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { Project } from "@/data/projects";
import { displayName } from "@/data/projects";

/**
 * Project card: 3D tilt toward the pointer, a soft glare, a rainbow edge that
 * traces the frame on hover, and the project's photos cycling while hovered.
 */
export default function ProjectCard({
  p,
  sizes = "(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw",
  aspect = "aspect-[4/5]",
  heading: H = "h2",
}: {
  p: Project;
  sizes?: string;
  aspect?: string;
  heading?: "h2" | "h3";
}) {
  const ref = useRef<HTMLAnchorElement>(null);
  const [hover, setHover] = useState(false);
  const [shot, setShot] = useState(0);
  const rx = useSpring(0, { stiffness: 180, damping: 18 });
  const ry = useSpring(0, { stiffness: 180, damping: 18 });
  const gx = useMotionValue(50);
  const gy = useMotionValue(50);
  const glare = useMotionTemplate`radial-gradient(420px circle at ${gx}% ${gy}%, rgb(255 255 255 / 0.22), transparent 55%)`;
  const imgs = p.images.slice(0, 4);

  useEffect(() => {
    if (!hover || imgs.length < 2) return;
    const t = setInterval(() => setShot((s) => (s + 1) % imgs.length), 1100);
    return () => clearInterval(t);
  }, [hover, imgs.length]);

  return (
    <Link
      ref={ref}
      href={`/project/${p.slug}/`}
      data-cursor="View"
      className="group block [perspective:1100px]"
      onPointerEnter={(e) => e.pointerType === "mouse" && setHover(true)}
      onPointerLeave={() => {
        setHover(false);
        setShot(0);
        rx.set(0);
        ry.set(0);
      }}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse" || !ref.current) return;
        const r = ref.current.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        ry.set((px - 0.5) * 9);
        rx.set(-(py - 0.5) * 7);
        gx.set(px * 100);
        gy.set(py * 100);
      }}
    >
      <motion.div style={{ rotateX: rx, rotateY: ry, transformStyle: "preserve-3d" }} className="relative rounded-[22px] p-[1.5px] will-change-transform">
        {/* rainbow edge */}
        <div className="absolute inset-0 overflow-hidden rounded-[22px] opacity-0 transition-opacity duration-700 group-hover:opacity-100" aria-hidden>
          <div
            className="absolute left-1/2 top-1/2 aspect-square w-[160%] -translate-x-1/2 -translate-y-1/2"
            style={{
              background: "conic-gradient(from 0deg, #8E2B8F, #E6007E, #E3262C, #F28C1C, #F5C400, #2E9B3A, #1EA5DF, transparent 70%, #8E2B8F)",
              animation: hover ? "spin 3.2s linear infinite" : undefined,
            }}
          />
        </div>

        <div className={`relative ${aspect} overflow-hidden rounded-[20.5px] bg-ink-3 shadow-[0_24px_60px_-30px_rgb(26_19_32/0.55)]`}>
          {imgs.map((img, i) => (
            <Image
              key={img.src}
              src={img.src}
              alt={i === 0 ? `${displayName(p)} — ${p.sector.toLowerCase()} interior design` : ""}
              fill
              sizes={sizes}
              className={`object-cover transition-[opacity,transform] duration-[1.2s] ease-[var(--ease-lux)] ${i === shot ? "opacity-100" : "opacity-0"} ${hover ? "scale-[1.07]" : "scale-100"}`}
            />
          ))}
          <motion.div className="pointer-events-none absolute inset-0 opacity-0 mix-blend-soft-light transition-opacity duration-500 group-hover:opacity-100" style={{ background: glare }} />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1a1320]/75 via-transparent to-[#1a1320]/10" />

          <span className="absolute left-4 top-4 rounded-full bg-[#f3eee6]/90 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#1a1320] backdrop-blur">
            {p.sector}
          </span>
          {imgs.length > 1 && (
            <span className="absolute right-4 top-4 flex gap-1" aria-hidden>
              {imgs.map((_, i) => (
                <span key={i} className={`h-[3px] rounded-full transition-all duration-500 ${i === shot && hover ? "w-5 bg-white" : "w-2 bg-white/50"}`} />
              ))}
            </span>
          )}
          <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-5 text-[#f3eee6]" style={{ transform: "translateZ(40px)" }}>
            <div className="min-w-0">
              <H className="display truncate text-3xl transition-all duration-500 group-hover:italic">{p.name}</H>
              <p className="mt-1 text-sm text-[#f3eee6]/75">{p.location ?? "India"}</p>
            </div>
            <span className="grid h-11 w-11 shrink-0 translate-y-3 place-items-center rounded-full bg-[#f3eee6] text-[#1a1320] opacity-0 transition-all duration-500 group-hover:translate-y-0 group-hover:opacity-100">
              →
            </span>
          </div>
        </div>
      </motion.div>
    </Link>
  );
}
