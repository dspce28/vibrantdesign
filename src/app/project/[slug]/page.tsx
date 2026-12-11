import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getProject, projects, displayName } from "@/data/projects";
import { services } from "@/data/services";
import { pageMeta, projectLd } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import Breadcrumbs from "@/components/Breadcrumbs";
import ParallaxImage from "@/components/motion/ParallaxImage";
import { FadeUp, SplitReveal } from "@/components/motion/Reveal";
import CtaBand from "@/components/CtaBand";
import ProjectCard from "@/components/ProjectCard";
import FilmFacade from "@/components/FilmFacade";
import { clipForProject } from "@/data/tours";

export const dynamicParams = false;
export function generateStaticParams() {
  return projects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = getProject(slug);
  if (!p) return {};
  return pageMeta({
    title: `${displayName(p)} — ${p.sector} Interior Design`,
    description: `${p.summary} Designed and delivered turnkey by Vibrant Designs, Ahmedabad.`,
    path: `/project/${p.slug}/`,
    image: p.images[0]?.src,
    keywords: [`${p.name} interior`, `${p.sector.toLowerCase()} interior design Ahmedabad`],
  });
}

export default async function ProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = getProject(slug);
  if (!p) notFound();
  const idx = projects.findIndex((x) => x.slug === slug);
  const next = projects[(idx + 1) % projects.length];
  const service = services.find((s) => s.sectors.includes(p.sector) && s.slug !== "turnkey-interior-solutions");
  const [cover, ...rest] = p.images;
  const clip = clipForProject(p.slug);
  const related = [...projects.filter((x) => x.sector === p.sector && x.slug !== p.slug), ...projects.filter((x) => x.sector !== p.sector && x.featured && x.slug !== p.slug)].slice(0, 3);

  return (
    <article>
      <JsonLd data={projectLd(p)} />
      <Breadcrumbs items={[{ name: "Projects", path: "/projects/" }, { name: p.name, path: `/project/${p.slug}/` }]} />
      <header className="container-x pb-12 pt-10">
        <p className="eyebrow mb-6">{p.sector}</p>
        <SplitReveal as="h1" text={displayName(p)} className="display text-[13vw] sm:text-8xl lg:text-9xl" />
      </header>

      {cover && <ParallaxImage src={cover.src} alt={`${displayName(p)} interior by Vibrant Designs`} priority className="mx-auto aspect-[16/9] w-full max-w-[1480px] sm:rounded-3xl" />}

      <section className="container-x grid gap-12 py-20 sm:py-28 lg:grid-cols-[1fr_1.6fr]">
        <dl className="grid grid-cols-2 gap-6 self-start border-t border-line pt-6 text-sm">
          <div>
            <dt className="text-stone">Client</dt>
            <dd className="mt-1 text-bone">{p.name}</dd>
          </div>
          <div>
            <dt className="text-stone">Sector</dt>
            <dd className="mt-1 text-bone">{p.sector}</dd>
          </div>
          <div>
            <dt className="text-stone">Location</dt>
            <dd className="mt-1 text-bone">{p.location ?? "India"}</dd>
          </div>
          <div>
            <dt className="text-stone">Scope</dt>
            <dd className="mt-1 text-bone">Design & turnkey execution</dd>
          </div>
        </dl>
        <FadeUp>
          <p className="display text-3xl leading-snug sm:text-4xl">{p.summary}</p>
          {service && (
            <p className="mt-8 text-bone/70">
              Part of our{" "}
              <Link href={`/${service.slug}/`} className="link-underline text-bone">
                {service.name.toLowerCase()}
              </Link>{" "}
              practice.
            </p>
          )}
        </FadeUp>
      </section>

      {clip && (
        <section className="container-x pb-20" aria-labelledby="film-h">
          <div className="mb-6 flex items-end justify-between gap-6">
            <h2 id="film-h" className="font-display text-3xl sm:text-4xl">Watch the walkthrough</h2>
            <Link href="/virtual-tours/" className="link-underline hidden text-sm text-bone/70 sm:block">
              All project films
            </Link>
          </div>
          <FilmFacade clip={clip} />
        </section>
      )}

      <section className="container-x grid gap-6 pb-28 sm:grid-cols-2" aria-label="Project gallery">
        {rest.map((img, i) => (
          <ParallaxImage
            key={img.src}
            src={img.src}
            alt={`${displayName(p)} — view ${i + 2}`}
            amount={8}
            sizes="(min-width:640px) 50vw, 100vw"
            className={`rounded-2xl ${i % 3 === 0 ? "aspect-[16/10] sm:col-span-2" : "aspect-[4/5]"}`}
          />
        ))}
      </section>

      <CtaBand
        title="Want a space like this?"
        text={`Tell us about your ${p.sector} project. Plan the layout yourself in sixty seconds, or talk to the designers who built ${p.name}.`}
        message={`Hello Vibrant Designs, I saw the ${p.name} project on your website and would like something similar.`}
      />

      <section className="container-x pb-16" aria-labelledby="related-h">
        <h2 id="related-h" className="eyebrow mb-8">
          More work like this
        </h2>
        <ul className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {related.map((r) => (
            <li key={r.slug}>
              <ProjectCard p={r} heading="h3" aspect="aspect-[4/3]" />
            </li>
          ))}
        </ul>
      </section>

      <section className="border-t border-line">
        <Link href={`/project/${next.slug}/`} data-cursor="Next" className="group container-x flex flex-col gap-8 py-24 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="eyebrow mb-4">Next project</p>
            <p className="display text-6xl transition-all duration-700 group-hover:italic sm:text-8xl">{next.name}</p>
          </div>
          {next.images[0] && (
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl sm:w-80">
              <Image src={next.images[0].src} alt="" fill sizes="320px" className="object-cover transition-transform duration-[1.4s] group-hover:scale-110" />
            </div>
          )}
        </Link>
      </section>
    </article>
  );
}
