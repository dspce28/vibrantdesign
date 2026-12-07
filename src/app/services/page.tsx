import { pageMeta } from "@/lib/seo";
import PageHero from "@/components/PageHero";
import ServicesStack from "@/components/sections/ServicesStack";
import ProcessScroller from "@/components/sections/ProcessScroller";

export const metadata = pageMeta({
  title: "Interior Design & Turnkey Services in Ahmedabad",
  description:
    "Office, industrial, healthcare, education, retail and turnkey interior design services from Vibrant Designs, Ahmedabad — planning, 3D, Vastu, execution and a 2-year warranty.",
  path: "/services/",
  keywords: ["interior design services Ahmedabad", "commercial interior services", "turnkey fit-out services"],
});

export default function ServicesPage() {
  return (
    <>
      <PageHero
        eyebrow="Services"
        title="Design. Build. Hand over."
        italicWords={["Build."]}
        lede="Vibrant Designs offers architecture, interior design and turnkey execution for commercial and industrial spaces. Pick the type of space you are planning."
      />
      <ServicesStack />
      <ProcessScroller />
    </>
  );
}
