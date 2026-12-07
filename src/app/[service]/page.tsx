import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getService, services } from "@/data/services";
import { projects } from "@/data/projects";
import { pageMeta, serviceLd } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import Breadcrumbs from "@/components/Breadcrumbs";
import PageHero from "@/components/PageHero";
import ParallaxImage from "@/components/motion/ParallaxImage";
import { FadeUp } from "@/components/motion/Reveal";
import FaqList from "@/components/sections/FaqList";
import CtaButton from "@/components/CtaButton";

// Root-level service URLs (/office-interior-design/) preserve the slugs that already rank.
export const dynamicParams = false;
export function generateStaticParams() {
  return services.map((s) => ({ service: s.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ service: string }> }): Promise<Metadata> {
  const s = getService((await params).service);
  if (!s) return {};
  return pageMeta({ title: s.metaTitle, description: s.metaDescription, path: `/${s.slug}/`, keywords: s.keywords, image: s.cover });
}

export default async function ServicePage({ params }: { params: Promise<{ service: string }> }) {
  const s = getService((await params).service);
  if (!s) notFound();
  const related = projects.filter((p) => s.sectors.includes(p.sector)).slice(0, 6);

  return (
    <>
      <JsonLd data={serviceLd(s)} />
      <Breadcrumbs items={[{ name: "Services", path: "/services/" }, { name: s.name, path: `/${s.slug}/` }]} />
      <PageHero tight eyebrow={s.eyebrow} title={s.title} lede={s.answer} />
      <ParallaxImage src={s.cover} alt={`${s.title} — Vibrant Designs`} priority className="mx-auto aspect-[21/9] w-full max-w-[1480px] sm:rounded-3xl" />

      <section className="container-x grid gap-14 py-24 sm:py-32 lg:grid-cols-2">
        <FadeUp>
          <p className="display text-4xl leading-tight sm:text-5xl">{s.intro}</p>
        </FadeUp>
        <div>
          <h2 className="eyebrow mb-6">What we design</h2>
          <ul className="grid grid-cols-1 border-t border-line sm:grid-cols-2">
            {s.includes.map((x, i) => (
              <FadeUp as="li" key={x} delay={i * 0.05} y={16} className="flex items-center gap-4 border-b border-line py-5 text-lg">
                <span className="text-xs text-stone">{String(i + 1).padStart(2, "0")}</span>
                {x}
              </FadeUp>
            ))}
          </ul>
        </div>
      </section>

      <section className="bg-bone py-24 text-ink sm:py-32" aria-labelledby="why-h">
        <div className="container-x">
          <h2 id="why-h" className="display max-w-3xl text-5xl sm:text-6xl">
            Why clients choose <em>Vibrant</em>
          </h2>
          <ul className="mt-16 grid gap-px overflow-hidden rounded-3xl bg-line-dark sm:grid-cols-2 lg:grid-cols-4">
            {s.outcomes.map((o, i) => (
              <FadeUp as="li" key={o.title} delay={i * 0.08} className="bg-bone p-8 sm:p-10">
                <span className="mb-10 block h-1 w-10 spectrum-line" />
                <h3 className="text-xl font-semibold">{o.title}</h3>
                <p className="mt-3 leading-relaxed text-ink/70">{o.text}</p>
              </FadeUp>
            ))}
          </ul>
        </div>
      </section>

      {related.length > 0 && (
        <section className="container-x py-24 sm:py-32" aria-labelledby="rel-h">
          <div className="mb-12 flex items-end justify-between gap-6">
            <h2 id="rel-h" className="display text-5xl">
              Related projects
            </h2>
            <Link href="/projects/" className="link-underline text-sm text-bone/80">
              All work →
            </Link>
          </div>
          <ul className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((p) => (
              <li key={p.slug}>
                <Link href={`/project/${p.slug}/`} data-cursor="View" className="group block">
                  <div className="relative aspect-[4/3] overflow-hidden rounded-2xl">
                    <Image src={p.images[0].src} alt={`${p.name} interior`} fill sizes="(min-width:1024px) 33vw, 100vw" className="object-cover transition-transform duration-[1.4s] group-hover:scale-105" />
                  </div>
                  <p className="display mt-4 text-2xl">{p.name}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <FaqList faqs={s.faqs} title={`${s.name}: common questions`} />
      <div className="container-x pb-24">
        <CtaButton href="/contact-us/">Book a free consultation</CtaButton>
      </div>
    </>
  );
}
