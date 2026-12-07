import { pageMeta } from "@/lib/seo";
import { projects, sectors } from "@/data/projects";
import PageHero from "@/components/PageHero";
import ProjectsGrid from "@/components/sections/ProjectsGrid";
import JsonLd from "@/components/JsonLd";
import { SITE_URL } from "@/data/site";

export const metadata = pageMeta({
  title: "Interior Design Projects & Portfolio — Offices, Factories, Clinics",
  description: `Explore ${projects.length} commercial and industrial interior projects by Vibrant Designs in Ahmedabad and across India — Zomato, Sodexo, Abbott, BillDesk, schools, hospitals and factories.`,
  path: "/projects/",
  keywords: ["interior design portfolio Ahmedabad", "office interior projects", "commercial interior projects"],
});

export default function ProjectsPage() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "Vibrant Designs portfolio",
          url: `${SITE_URL}/projects/`,
          mainEntity: {
            "@type": "ItemList",
            itemListElement: projects.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE_URL}/project/${p.slug}/`, name: p.name })),
          },
        }}
      />
      <PageHero
        eyebrow="Portfolio"
        title="Work that works."
        italicWords={["works"]}
        lede="Offices, factories, clinics, schools and stores — each one designed, built and handed over by our team. Filter by sector to see the spaces closest to yours."
      />
      <ProjectsGrid projects={projects} sectors={sectors} />
    </>
  );
}
