import Link from "next/link";
import Magnetic from "./motion/Magnetic";

type Props = { href: string; children: React.ReactNode; variant?: "solid" | "ghost" | "dark"; external?: boolean; className?: string };

export default function CtaButton({ href, children, variant = "solid", external, className = "" }: Props) {
  const base =
    "group relative inline-flex items-center gap-3 overflow-hidden rounded-full px-6 py-3.5 text-[12px] sm:px-7 sm:py-4 sm:text-[13px] font-semibold uppercase tracking-[0.18em] transition-colors duration-500";
  const styles = {
    solid: "bg-bone text-ink",
    ghost: "border border-line bg-ink/30 text-bone backdrop-blur-md hover:border-bone/50",
    dark: "bg-ink text-bone",
  }[variant];
  const inner = (
    <>
      <span className="absolute inset-0 translate-y-full spectrum-line opacity-90 transition-transform duration-700 ease-[var(--ease-lux)] group-hover:translate-y-0" aria-hidden />
      <span className="relative z-10 transition-colors duration-500 group-hover:text-white">{children}</span>
      <span className="relative z-10 transition-transform duration-500 group-hover:translate-x-1 group-hover:text-white" aria-hidden>
        →
      </span>
    </>
  );
  return (
    <Magnetic className={className}>
      {external ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className={`${base} ${styles}`}>
          {inner}
        </a>
      ) : (
        <Link href={href} className={`${base} ${styles}`}>
          {inner}
        </Link>
      )}
    </Magnetic>
  );
}
