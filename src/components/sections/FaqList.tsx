import type { Faq } from "@/data/services";
import JsonLd from "../JsonLd";
import { faqLd } from "@/lib/seo";

/** Native <details> accordion: zero JS, fully crawlable, and emits FAQPage schema. */
export default function FaqList({ faqs, title = "Questions, answered." }: { faqs: Faq[]; title?: string }) {
  return (
    <section className="theme-light" aria-labelledby="faq-h">
      <div className="container-x grid gap-12 py-28 sm:py-36 lg:grid-cols-[1fr_1.6fr]">
      <JsonLd data={faqLd(faqs)} />
      <div>
        <p className="eyebrow mb-6">FAQ</p>
        <h2 id="faq-h" className="display text-5xl sm:text-6xl">
          {title}
        </h2>
      </div>
      <div className="border-t border-line">
        {faqs.map((f) => (
          <details key={f.q} className="group border-b border-line">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-7 text-lg font-medium sm:text-xl [&::-webkit-details-marker]:hidden">
              <h3>{f.q}</h3>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line transition-transform duration-500 group-open:rotate-45">+</span>
            </summary>
            <p className="max-w-2xl pb-8 leading-relaxed text-bone/70">{f.a}</p>
          </details>
        ))}
      </div>
      </div>
    </section>
  );
}
