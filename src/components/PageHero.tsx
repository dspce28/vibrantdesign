import { SplitReveal, FadeUp } from "./motion/Reveal";

/** Interior page hero: eyebrow, H1 with reveal, answer-first lede (for AEO). */
export default function PageHero({ eyebrow, title, lede, italicWords = [], tight = false }: { eyebrow: string; title: string; lede?: string; italicWords?: string[]; tight?: boolean }) {
  return (
    <section className={`container-x pb-16 ${tight ? "pt-10" : "pt-40 sm:pt-48"}`}>
      <FadeUp>
        <p className="eyebrow mb-8">{eyebrow}</p>
      </FadeUp>
      <SplitReveal as="h1" text={title} italicWords={italicWords} className="display max-w-6xl text-[12vw] sm:text-7xl lg:text-8xl" />
      {lede ? (
        <FadeUp delay={0.3}>
          <p className="mt-10 max-w-2xl text-lg leading-relaxed text-bone/75">{lede}</p>
        </FadeUp>
      ) : null}
    </section>
  );
}
