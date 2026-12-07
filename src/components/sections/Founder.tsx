import Image from "next/image";
import { company } from "@/data/site";
import ParallaxImage from "../motion/ParallaxImage";
import { FadeUp, SplitReveal } from "../motion/Reveal";
import CtaButton from "../CtaButton";

export default function Founder() {
  return (
    <section className="container-x grid items-center gap-14 py-28 sm:py-40 lg:grid-cols-2" aria-labelledby="studio-h">
      <div className="relative">
        <ParallaxImage src="/media/brand/founder.webp" alt={`${company.founder}, founder of Vibrant Designs`} className="aspect-[4/5] rounded-3xl" sizes="(min-width:1024px) 45vw, 100vw" />
        <div className="absolute -bottom-8 -right-4 hidden w-40 sm:block">
          <Image src="/media/brand/logo-round.webp" alt="" width={300} height={294} unoptimized className="animate-[spin-slow_30s_linear_infinite] rounded-full" />
        </div>
      </div>
      <div>
        <p className="eyebrow mb-6">The studio</p>
        <SplitReveal as="h2" text="Built in Ahmedabad. Trusted across India." italicWords={["Trusted"]} className="display text-5xl sm:text-6xl" />
        <span id="studio-h" className="sr-only">
          About Vibrant Designs
        </span>
        <FadeUp delay={0.2}>
          <p className="mt-8 text-lg leading-relaxed text-bone/75">
            Founded by {company.founder} in {company.founded}, Vibrant Designs has grown into an {company.iso} studio of architects, interior designers,
            3D visualisers and site supervisors working from a 3,000 sq ft studio on Sindhu Bhavan Road.
          </p>
          <p className="mt-5 leading-relaxed text-bone/60">
            Our promise is the one in our name: to transform your crazy dreams into reality — with multiple design options, honest budgets and committed timelines.
          </p>
          <div className="mt-10">
            <CtaButton href="/about/" variant="ghost">
              Meet the studio
            </CtaButton>
          </div>
        </FadeUp>
      </div>
    </section>
  );
}
