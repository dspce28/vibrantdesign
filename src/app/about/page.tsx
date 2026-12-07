import { pageMeta } from "@/lib/seo";
import { company, timeline } from "@/data/site";
import { deliverables } from "@/data/services";
import PageHero from "@/components/PageHero";
import ParallaxImage from "@/components/motion/ParallaxImage";
import { FadeUp, SplitReveal } from "@/components/motion/Reveal";
import Stats from "@/components/sections/Stats";
import Clients from "@/components/sections/Clients";
import JsonLd from "@/components/JsonLd";
import { SITE_URL } from "@/data/site";

export const metadata = pageMeta({
  title: "About Vibrant Designs — Architects & Interior Designers in Ahmedabad",
  description: `Founded by ${company.founder} in ${company.founded}, Vibrant Designs is an ${company.iso} architecture, interior design and turnkey studio in Ahmedabad with ${company.stats.projects}+ projects delivered.`,
  path: "/about/",
  keywords: ["architects in Ahmedabad", "interior design firm Ahmedabad", "Kunal Mevcha"],
});

export default function AboutPage() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "AboutPage",
          url: `${SITE_URL}/about/`,
          mainEntity: { "@id": `${SITE_URL}/#org` },
        }}
      />
      <PageHero
        eyebrow="The studio"
        title="Crazy dreams, carefully built."
        italicWords={["carefully"]}
        lede={`${company.name} is an Ahmedabad architecture, interior design and turnkey studio founded by ${company.founder} in ${company.founded}. We are ${company.iso}, and every project is designed and delivered by our own team.`}
      />
      <ParallaxImage src="/media/projects/sspacia/0" alt="Vibrant Designs interior" priority className="mx-auto aspect-[21/9] w-full max-w-[1480px] sm:rounded-3xl" />
      <Stats />

      <section className="container-x grid gap-14 py-28 lg:grid-cols-2" aria-labelledby="story-h">
        <SplitReveal as="h2" text="Our story" className="display text-6xl sm:text-7xl" />
        <span id="story-h" className="sr-only">
          Our story
        </span>
        <ol className="border-t border-line">
          {timeline.map((t, i) => (
            <FadeUp as="li" key={t.year} delay={i * 0.04} className="grid grid-cols-[100px_1fr] gap-6 border-b border-line py-6">
              <span className="display text-3xl spectrum-text">{t.year}</span>
              <span className="leading-relaxed text-bone/80">{t.text}</span>
            </FadeUp>
          ))}
        </ol>
      </section>

      <section className="bg-bone py-28 text-ink" aria-labelledby="lead-h">
        <div className="container-x">
          <h2 id="lead-h" className="display text-5xl sm:text-6xl">
            Leadership
          </h2>
          <ul className="mt-14 grid gap-8 sm:grid-cols-3">
            {company.leadership.map((p, i) => (
              <FadeUp as="li" key={p.name} delay={i * 0.08} className="border-t border-ink/20 pt-6">
                <p className="display text-3xl">{p.name}</p>
                <p className="mt-2 text-ink/60">{p.role}</p>
              </FadeUp>
            ))}
          </ul>
          <h2 className="display mt-28 text-5xl sm:text-6xl">What every space must deliver</h2>
          <ul className="mt-12 grid gap-px overflow-hidden rounded-3xl bg-line-dark sm:grid-cols-2 lg:grid-cols-4">
            {deliverables.map((d, i) => (
              <li key={d} className="bg-bone p-8">
                <span className="text-xs text-ink/50">0{i + 1}</span>
                <p className="mt-8 text-xl font-semibold">{d}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <Clients />
    </>
  );
}
