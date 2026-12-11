import { pageMeta, breadcrumbLd } from "@/lib/seo";
import PageHero from "@/components/PageHero";
import VirtualTours from "@/components/sections/VirtualTours";
import CtaBand from "@/components/CtaBand";
import JsonLd from "@/components/JsonLd";
import { SITE_URL } from "@/data/site";
import { film } from "@/data/tours";

export const metadata = pageMeta({
  title: "Virtual Tours — Project Films and 360° Walkthroughs",
  description:
    "Watch 34 walkthrough films of offices, factories and homes by Vibrant Designs, and step inside 16 spaces in 360°: Veolia, Zomato, Sodexo, Toyota and more.",
  path: "/virtual-tours/",
  keywords: ["office virtual tour", "office walkthrough video", "360 office walkthrough", "office interior Ahmedabad", "bungalow interior tour"],
});

export default function VirtualToursPage() {
  return (
    <>
      <JsonLd
        data={[
          breadcrumbLd([
            { name: "Home", path: "/" },
            { name: "Virtual tours", path: "/virtual-tours/" },
          ]),
          {
            "@context": "https://schema.org",
            "@type": "VideoObject",
            name: film.title,
            description: "A walkthrough of the Veolia office interior by Vibrant Designs.",
            thumbnailUrl: `${SITE_URL}${film.poster}`,
            contentUrl: `${SITE_URL}${film.src1080}`,
            duration: "PT2M5S",
            uploadDate: "2026-12-09",
          },
        ]}
      />
      <PageHero
        eyebrow="Virtual tours"
        title="Walk the floor before you visit."
        italicWords={["before", "you", "visit."]}
        lede="Films of the offices, factories and homes we have built, and 360° tours you can steer yourself. Look up at the ceilings, down at the joinery, and across every workstation."
      />
      <VirtualTours />
      <CtaBand />
    </>
  );
}
