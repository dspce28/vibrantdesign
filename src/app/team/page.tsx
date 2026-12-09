import Link from "next/link";
import { pageMeta, breadcrumbLd } from "@/lib/seo";
import { company, SITE_URL, spectrum, timeline } from "@/data/site";
import { deliverables } from "@/data/services";
import Stats from "@/components/sections/Stats";
import Clients from "@/components/sections/Clients";
import { leaders, people } from "@/data/team";
import ButterflyOfFaces from "@/components/team/ButterflyOfFaces";
import TeamDirectory from "@/components/team/TeamDirectory";
import ParallaxImage from "@/components/motion/ParallaxImage";
import { FadeUp, SplitReveal } from "@/components/motion/Reveal";
import CtaBand from "@/components/CtaBand";
import JsonLd from "@/components/JsonLd";

export const metadata = pageMeta({
  title: "Studio & Team — Architects and Interior Designers in Ahmedabad",
  description: `Founded by ${company.founder} in ${company.founded}, Vibrant Designs is an ${company.iso} architecture, interior design and turnkey studio in Ahmedabad. Meet the founders, CEO Vatsal Thacker and the 40+ architects, designers and project managers behind ${company.stats.projects}+ projects.`,
  path: "/team/",
  keywords: ["Vibrant Designs team", "interior designers Ahmedabad", "Kunal Mevcha", "Vatsal Thacker", "architects Ahmedabad"],
});

export default function TeamPage() {
  const all = [...leaders, ...people];
  return (
    <>
      <JsonLd
        data={[
          breadcrumbLd([
            { name: "Home", path: "/" },
            { name: "Team", path: "/team/" },
          ]),
          { "@context": "https://schema.org", "@type": "AboutPage", url: `${SITE_URL}/team/`, mainEntity: { "@id": `${SITE_URL}/#org` } },
          {
            "@context": "https://schema.org",
            "@type": "Organization",
            name: company.name,
            url: SITE_URL,
            numberOfEmployees: { "@type": "QuantitativeValue", minValue: company.stats.teamSize },
            employee: all.map((p) => ({ "@type": "Person", name: p.name, jobTitle: p.role, image: `${SITE_URL}/media/team/${p.slug}.webp` })),
          },
        ]}
      />

      {/* 1 · the butterfly is the team */}
      <section className="theme-dark relative overflow-hidden bg-ink pb-16 pt-28 lg:flex lg:min-h-[100svh] lg:items-center lg:pt-20">
        <div className="pointer-events-none absolute inset-0 opacity-60" style={{ background: "radial-gradient(60% 50% at 50% 55%, rgba(142,43,143,.28), transparent 70%)" }} />
        <div className="container-x relative grid w-full items-center gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="text-[11px] uppercase tracking-[0.24em] text-bone/60">The studio &amp; the team</p>
            <h1 className="mt-5 font-display text-5xl leading-[1.02] text-bone sm:text-7xl">
              Every ribbon <br />
              of the butterfly <br />
              <span className="italic spectrum-text">is a person.</span>
            </h1>
            <p className="mt-6 max-w-md text-bone/70">
              Architects, interior designers, visualisers, project managers and the people who keep it all running. {company.stats.teamSize}+ of us, one team, from first sketch to the day you get the keys.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-6">
              <a href="#people" className="rounded-full bg-bone px-6 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-ink">Meet everyone</a>
              <Link href="/career/" className="text-xs font-semibold uppercase tracking-[0.18em] text-bone/80 underline-offset-8 hover:underline">We&apos;re hiring →</Link>
            </div>
          </div>
          <ButterflyOfFaces />
        </div>
      </section>

      {/* 2 · the studio in numbers and years */}
      <Stats />
      <section className="theme-dark bg-ink py-28" aria-labelledby="story-h">
        <div className="container-x grid gap-14 lg:grid-cols-2">
          <div className="lg:sticky lg:top-32 lg:self-start">
            <SplitReveal as="h2" text="Crazy dreams, carefully built." className="font-display text-5xl text-bone sm:text-6xl" />
            <p id="story-h" className="mt-6 max-w-md text-bone/70">
              {company.name} is an Ahmedabad architecture, interior design and turnkey studio founded by {company.founder} in {company.founded}. We are {company.iso}, and every project is designed and delivered by the people on this page.
            </p>
          </div>
          <ol className="border-t border-bone/12">
            {timeline.map((t, i) => (
              <FadeUp as="li" key={t.year} delay={i * 0.04} className="grid grid-cols-[100px_1fr] gap-6 border-b border-bone/12 py-6">
                <span className="font-display text-3xl spectrum-text">{t.year}</span>
                <span className="leading-relaxed text-bone/80">{t.text}</span>
              </FadeUp>
            ))}
          </ol>
        </div>
      </section>

      {/* 3 · the people who started it */}
      <section className="theme-dark bg-ink py-24" aria-labelledby="leaders-h">
        <div className="container-x">
          <SplitReveal as="h2" text="The three who lead it." className="font-display text-4xl text-bone sm:text-5xl" />
          <div className="mt-14 grid gap-8 md:grid-cols-3">
            {leaders.map((p, i) => (
              <FadeUp key={p.slug} delay={i * 0.12}>
                <article id={p.slug} className="group relative scroll-mt-32">
                  <div className="relative overflow-hidden rounded-[28px] p-[1.5px]" style={{ background: `linear-gradient(140deg, ${spectrum.join(",")})` }}>
                    <div className="relative aspect-[4/5] overflow-hidden rounded-[27px] bg-ink">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/media/team/${p.slug}.webp`} alt={`${p.name}, ${p.role}, Vibrant Designs`} className="h-full w-full object-cover transition duration-700 group-hover:scale-105" loading="lazy" />
                      <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/10 to-transparent" />
                      <div className="absolute inset-x-0 bottom-0 p-6">
                        <p className="text-[11px] uppercase tracking-[0.22em] text-bone/70">{p.role}</p>
                        <h3 className="mt-1 font-display text-3xl text-bone">{p.name}</h3>
                      </div>
                    </div>
                  </div>
                  <p className="mt-5 text-bone/70">{p.bio}</p>
                </article>
              </FadeUp>
            ))}
          </div>
        </div>
      </section>

      {/* 4 · everyone, by department */}
      <section id="people" className="theme-dark scroll-mt-24 bg-ink pb-28 pt-8" aria-labelledby="people-h">
        <div className="container-x">
          <h2 id="people-h" className="mb-8 font-display text-4xl text-bone sm:text-5xl">
            Seven departments. <span className="italic spectrum-text">Seven ribbons.</span>
          </h2>
          <TeamDirectory />
        </div>
      </section>

      {/* 5 · what this team promises every space */}
      <section className="theme-dark bg-ink pb-28" aria-labelledby="promise-h">
        <div className="container-x">
          <h2 id="promise-h" className="font-display text-4xl text-bone sm:text-5xl">What every space must deliver</h2>
          <ul className="mt-12 grid gap-px overflow-hidden rounded-3xl bg-bone/10 sm:grid-cols-2 lg:grid-cols-4">
            {deliverables.map((d, i) => (
              <li key={d} className="group relative bg-ink p-8">
                <span className="absolute inset-x-0 top-0 h-[2px] origin-left scale-x-0 transition-transform duration-500 group-hover:scale-x-100" style={{ background: spectrum[i % 7] }} />
                <span className="text-xs text-bone/50">0{i + 1}</span>
                <p className="mt-8 text-xl font-semibold text-bone">{d}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 6 · together */}
      <section className="relative">
        <ParallaxImage src="/media/team/team-group.webp" alt="The Vibrant Designs team together" className="h-[70vh] min-h-[420px]" />
        <div className="theme-dark pointer-events-none absolute inset-0 flex items-end bg-gradient-to-t from-ink/85 via-ink/20 to-transparent">
          <div className="container-x pb-14">
            <p className="max-w-2xl font-display text-3xl leading-snug text-bone sm:text-5xl">“Alone we can do little thing, together we can do so much.”</p>
            <p className="mt-4 text-[11px] uppercase tracking-[0.22em] text-bone/70">Vatsal Thacker, CEO</p>
          </div>
        </div>
      </section>

      <Clients />
      <CtaBand
        eyebrow="Work with this team"
        title="Put these people on your floor."
        text="A designer and a project manager from this page will own your project from site survey to key handover."
        message="Hello Vibrant Designs, I saw your team page and would like to discuss our office project."
      />
    </>
  );
}
