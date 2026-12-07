import Image from "next/image";
import { pageMeta } from "@/lib/seo";
import PageHero from "@/components/PageHero";
import { FadeUp } from "@/components/motion/Reveal";
import media from "@/data/recognition-media.json";

export const metadata = pageMeta({
  title: "Awards & Recognition",
  description:
    "Awards and recognition for Vibrant Designs, Ahmedabad: Build Architecture Awards 2021, Top 3 Interior Designers in Ahmedabad, Global Excellence Awards 2024 and ISO 9001:2015 certification.",
  path: "/recognition/",
  keywords: ["award winning interior designer Ahmedabad", "top interior designers Ahmedabad"],
});

// Two images on the live page are municipal/tax registration documents; they are excluded here.
const EXCLUDE = new Set([18, 19]);
const highlights = [
  "Build Architecture Awards 2021 — Best Commercial Architecture & Interior Design Firm, Ahmedabad",
  "Top 3 Interior Designers in Ahmedabad, 2021 (Three Best Rated)",
  "Global Excellence Awards 2024 — Certificate of Excellence",
  "ISO 9001:2015 certified quality management",
];

export default function RecognitionPage() {
  const items = (media as { i: number; ratio: number }[]).filter((m) => !EXCLUDE.has(m.i));
  return (
    <>
      <PageHero eyebrow="Recognition" title="Recognised for the work." italicWords={["work."]} lede="Independent awards and certifications earned by Vibrant Designs and its founder." />
      <section className="container-x pb-16">
        <ul className="border-t border-line">
          {highlights.map((h) => (
            <li key={h} className="display border-b border-line py-6 text-2xl sm:text-3xl">
              {h}
            </li>
          ))}
        </ul>
      </section>
      <section className="container-x columns-2 gap-5 pb-32 sm:columns-3 lg:columns-4" aria-label="Award gallery">
        {items.map((m, i) => (
          <FadeUp key={m.i} delay={(i % 4) * 0.05} className="mb-5 break-inside-avoid overflow-hidden rounded-2xl bg-ink-3">
            <Image src={`/media/recognition/${m.i}.webp`} alt="Vibrant Designs award or recognition" width={900} height={Math.round(900 * m.ratio)} unoptimized className="h-auto w-full" />
          </FadeUp>
        ))}
      </section>
    </>
  );
}
