import Counter from "../motion/Counter";
import { FadeUp } from "../motion/Reveal";
import ParallaxImage from "../motion/ParallaxImage";
import { company } from "@/data/site";
import { projects } from "@/data/projects";

/** The firm in numbers, on frosted panels floating over a finished room. */
export default function StatsGlass() {
  const s = company.stats;
  const bg = projects.find((p) => p.slug === "sspacia") ?? projects[0];
  const items = [
    { v: s.years, suf: "+", label: "Years of practice", sub: `Founded ${company.founded}` },
    { v: s.projects, suf: "+", label: "Projects delivered", sub: "Commercial & industrial" },
    { v: s.sqftMillions, suf: "M", dec: 1, label: "Sq ft executed", sub: "Design to handover" },
    { v: s.teamSize, suf: "+", label: "In-house specialists", sub: "Architects to site leads" },
  ];
  return (
    <section className="theme-dark relative overflow-hidden bg-ink py-28 sm:py-40" aria-label="Vibrant Designs in numbers">
      <div className="absolute inset-0">
        <ParallaxImage src={bg.images[0].src} alt="" sizes="100vw" className="h-full w-full" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/25 to-black/65" />
      </div>
      <div className="container-x relative">
        <FadeUp>
          <p className="eyebrow mb-6 !text-bone/75">In numbers</p>
          <h2 className="display max-w-3xl text-5xl sm:text-7xl">
            {s.years} years of handing over <em className="spectrum-text">keys.</em>
          </h2>
        </FadeUp>
        <dl className="mt-14 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {items.map((it, i) => (
            <FadeUp key={it.label} delay={i * 0.08} className="glass flex flex-col rounded-[28px] p-5 sm:p-8">
              <dt className="order-2 mt-4 text-sm text-bone/85">{it.label}</dt>
              <dd className="display order-1 text-5xl sm:text-7xl">
                <Counter to={it.v} decimals={it.dec ?? 0} suffix={it.suf} />
              </dd>
              <dd className="order-3 mt-1 text-xs text-bone/55">{it.sub}</dd>
            </FadeUp>
          ))}
        </dl>
        <FadeUp delay={0.3}>
          <p className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-bone/70">
            <span>{company.iso}</span>
            <span>{company.warrantyYears}-year warranty</span>
            <span>Design + build under one contract</span>
          </p>
        </FadeUp>
      </div>
    </section>
  );
}
