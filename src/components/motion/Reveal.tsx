"use client";
import { motion, useReducedMotion, type Variants } from "motion/react";
import type { ElementType, ReactNode } from "react";

const ease = [0.22, 1, 0.36, 1] as const;

/** Masked line-by-word reveal. Text stays in the server HTML (good for SEO). */
export function SplitReveal({
  text,
  as: Tag = "h2",
  className = "",
  delay = 0,
  italicWords = [],
}: {
  text: string;
  as?: ElementType;
  className?: string;
  delay?: number;
  italicWords?: string[];
}) {
  const reduce = useReducedMotion();
  const words = text.split(" ");
  const container: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.06, delayChildren: delay } } };
  const child: Variants = {
    hidden: { y: reduce ? 0 : "110%" },
    show: { y: "0%", transition: { duration: 1.1, ease } },
  };
  return (
    <Tag className={className} aria-label={text}>
      <motion.span
        aria-hidden
        className="inline"
        variants={container}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: "0px 0px -10% 0px" }}
      >
        {words.map((w, i) => {
          const clean = w.replace(/[.,]/g, "");
          const italic = italicWords.includes(clean);
          return (
            <span key={i} className="inline-block overflow-hidden pb-[0.12em] -mb-[0.12em] align-top">
              <motion.span
                variants={child}
                className={`inline-block ${italic ? "italic spectrum-text pr-[0.06em]" : ""}`}
              >
                {w}
              </motion.span>
              {i < words.length - 1 ? " " : null}
            </span>
          );
        })}
      </motion.span>
    </Tag>
  );
}

export function FadeUp({
  children,
  delay = 0,
  className = "",
  y = 40,
  as = "div",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  y?: number;
  as?: "div" | "li" | "section" | "article" | "p";
}) {
  const reduce = useReducedMotion();
  const Comp = motion[as];
  return (
    <Comp
      className={className}
      initial={{ opacity: 0, y: reduce ? 0 : y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -8% 0px" }}
      transition={{ duration: 1, ease, delay }}
    >
      {children}
    </Comp>
  );
}
