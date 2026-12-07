import Counter from "../motion/Counter";
import { FadeUp } from "../motion/Reveal";
import { company } from "@/data/site";

export default function Stats() {
  const s = company.stats;
  const items = [
    { v: s.years, suf: "+", label: "Years of practice", sub: `Founded ${company.founded}` },
    { v: s.projects, suf: "+", label: "Projects delivered", sub: "Commercial & industrial" },
    { v: s.sqftMillions, suf: "M", dec: 1, label: "Sq ft executed", sub: "Design to handover" },
    { v: s.teamSize, suf: "+", label: "In-house specialists", sub: "Architects to site leads" },
  ];
  return (
    <section className="theme-light border-y border-line" aria-label="Vibrant Designs in numbers">
      <dl className="container-x grid grid-cols-2 lg:grid-cols-4">
        {items.map((it, i) => (
          <FadeUp key={it.label} delay={i * 0.08} className={`flex flex-col py-12 sm:py-16 ${i % 2 ? "pl-6 sm:pl-10" : ""} ${i > 0 ? "lg:border-l lg:border-line lg:pl-10" : ""} ${i % 2 ? "border-l border-line lg:border-l" : ""}`}>
            <dt className="order-2 mt-3 text-sm text-bone/80">{it.label}</dt>
            <dd className="display order-1 text-6xl sm:text-7xl lg:text-8xl">
              <Counter to={it.v} decimals={it.dec ?? 0} suffix={it.suf} />
            </dd>
            <dd className="order-3 mt-1 text-xs text-stone">{it.sub}</dd>
          </FadeUp>
        ))}
      </dl>
    </section>
  );
}
