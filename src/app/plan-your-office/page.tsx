import { pageMeta, breadcrumbLd } from "@/lib/seo";
import PageHero from "@/components/PageHero";
import Planner from "@/components/planner/Planner";
import FaqList from "@/components/sections/FaqList";
import JsonLd from "@/components/JsonLd";
import { SITE_URL } from "@/data/site";

export const metadata = pageMeta({
  title: "Plan Your Office — Free Office Layout & Area Planner",
  description:
    "Plan your office in 60 seconds: choose team size, cabins, meeting rooms and a mood, and see a Vastu-aware concept floor plan, a 3D model and the approximate carpet area you need. Free, from Vibrant Designs, Ahmedabad.",
  path: "/plan-your-office/",
  keywords: ["office layout planner", "office space calculator India", "how much office space do I need", "office floor plan Ahmedabad", "Vastu office layout"],
});

const faqs = [
  {
    q: "How much office space do I need per employee in India?",
    a: "For a typical Indian corporate office, plan roughly 60–100 sq ft of carpet area per seat. Lean, desk-heavy teams sit near 60; offices with cabins, a conference room, a café and breakout space sit nearer 90–120. Very small teams use more per seat because reception, a cabin and a meeting room are needed regardless of headcount.",
  },
  {
    q: "Is the plan from this tool a real layout?",
    a: "No. It is a concept to start the conversation: a rectangular plate, standard room sizes and common Vastu zoning. A real layout starts from a site survey of your actual floor — columns, windows, shafts and fire exits change everything. Our team does that survey free.",
  },
  {
    q: "How does the planner apply Vastu?",
    a: "With north at the top of the plan it places the entrance and reception in the north-east, the conference room toward the north-west, the principal's cabin in the south-west and the pantry in the south-east. On your actual site we align these to the real compass bearing.",
  },
  {
    q: "What happens after I send my plan?",
    a: "A designer calls you within one working day, visits your site to measure it, and presents layout options, a 3D of every area and an itemised estimate. You approve each before anything is built.",
  },
];

export default function PlanYourOfficePage() {
  return (
    <>
      <JsonLd
        data={[
          breadcrumbLd([
            { name: "Home", path: "/" },
            { name: "Plan your office", path: "/plan-your-office/" },
          ]),
          {
            "@context": "https://schema.org",
            "@type": "WebApplication",
            name: "Plan Your Office",
            url: `${SITE_URL}/plan-your-office/`,
            applicationCategory: "DesignApplication",
            operatingSystem: "Any (web browser)",
            offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
            description: "Concept office layout planner: team size, rooms and mood to a Vastu-aware floor plan, 3D model and approximate carpet area.",
          },
        ]}
      />
      <PageHero
        eyebrow="Plan your office"
        title="Plan your office in sixty seconds."
        italicWords={["sixty", "seconds."]}
        lede="Tell us your team and the rooms you need. You'll see a Vastu-aware concept plan, walk through it in 3D, and learn roughly how much carpet area to lease — before you sign anything."
      />
      <section className="container-x pb-24">
        <Planner />
      </section>
      <FaqList faqs={faqs} title="Planning questions" />
    </>
  );
}
