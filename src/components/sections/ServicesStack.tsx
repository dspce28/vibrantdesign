import Image from "next/image";
import Link from "next/link";
import { services } from "@/data/services";
import { SplitReveal } from "../motion/Reveal";

/** Sticky stacked cards: each service slides over the previous one as you scroll. */
export default function ServicesStack() {
  return (
    <section className="bg-bone pb-16 pt-28 text-ink sm:pb-20 sm:pt-40" aria-labelledby="services-h">
      <div className="container-x">
        <p className="eyebrow mb-6 !text-clay">What we do</p>
        <SplitReveal
          as="h2"
          text="One studio. Every kind of commercial space."
          italicWords={["Every"]}
          className="display max-w-5xl text-5xl sm:text-7xl"
        />
        <span id="services-h" className="sr-only">
          Interior design services
        </span>
        <ol className="mt-20">
          {services.map((s, i) => (
            <li key={s.slug} className="sticky" style={{ top: `${96 + i * 18}px` }}>
              <Link
                href={`/${s.slug}/`}
                data-cursor="Explore"
                className="group mb-8 grid overflow-hidden rounded-[28px] bg-ink text-bone shadow-[0_-20px_60px_-30px_rgba(0,0,0,.5)] md:grid-cols-[1.1fr_1fr]"
              >
                <div className="flex flex-col justify-between gap-10 p-8 sm:p-12">
                  <div>
                    <p className="mb-5 text-xs text-stone">
                      {String(i + 1).padStart(2, "0")} / {String(services.length).padStart(2, "0")} · {s.eyebrow}
                    </p>
                    <h3 className="display text-4xl sm:text-6xl">{s.name}</h3>
                    <p className="mt-6 max-w-md leading-relaxed text-bone/70">{s.intro}</p>
                  </div>
                  <ul className="flex flex-wrap gap-2">
                    {s.includes.slice(0, 4).map((x) => (
                      <li key={x} className="rounded-full border border-line px-3 py-1.5 text-xs text-bone/80">
                        {x}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="relative min-h-[260px] overflow-hidden md:min-h-[440px]">
                  <Image
                    src={s.cover}
                    alt={`${s.name} by Vibrant Designs`}
                    fill
                    sizes="(min-width:768px) 45vw, 100vw"
                    className="object-cover transition-transform duration-[1.6s] ease-[var(--ease-lux)] group-hover:scale-105"
                  />
                  <span className="absolute bottom-6 right-6 grid h-14 w-14 place-items-center rounded-full bg-bone text-ink transition-transform duration-500 group-hover:-rotate-45">
                    →
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
