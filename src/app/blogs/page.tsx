import { pageMeta } from "@/lib/seo";
import { blogPosts } from "@/data/site";
import PageHero from "@/components/PageHero";
import { FadeUp } from "@/components/motion/Reveal";

export const metadata = pageMeta({
  title: "Journal — Office Interior Design Tips, Trends & Insights",
  description: "Practical guides on office layouts, director cabins, reception design, turnkey projects and materials from the Vibrant Designs studio in Ahmedabad.",
  path: "/blogs/",
  keywords: ["office interior design tips", "office layout ideas", "interior design blog Ahmedabad"],
});

export default function BlogsPage() {
  return (
    <>
      <PageHero eyebrow="Journal" title="Notes from the studio." italicWords={["studio."]} lede="Guides and ideas for anyone planning a new office, clinic, factory or store." />
      <section className="container-x pb-32">
        <ul className="border-t border-line">
          {blogPosts.map((b, i) => (
            <FadeUp as="li" key={b.url} delay={i * 0.05} className="border-b border-line">
              <a href={b.url} className="group grid gap-3 py-9 sm:grid-cols-[140px_1fr_120px] sm:items-baseline" data-cursor="Read">
                <time dateTime={b.date} className="text-sm text-stone">
                  {new Date(b.date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                </time>
                <h2 className="display text-3xl transition-all duration-500 group-hover:translate-x-3 group-hover:italic sm:text-4xl">{b.title}</h2>
                <span className="text-sm text-bone/60 sm:text-right">{b.tag}</span>
              </a>
            </FadeUp>
          ))}
        </ul>
      </section>
    </>
  );
}
