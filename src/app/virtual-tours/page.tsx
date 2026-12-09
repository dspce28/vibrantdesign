import { pageMeta, breadcrumbLd } from "@/lib/seo";
import PageHero from "@/components/PageHero";
import VirtualTours from "@/components/sections/VirtualTours";
import CtaBand from "@/components/CtaBand";
import JsonLd from "@/components/JsonLd";
import { SITE_URL } from "@/data/site";
import { film } from "@/data/tours";

export const metadata = pageMeta({
  title: "Virtual Tours — 360° Office Walkthroughs",
  description:
    "Walk through offices by Vibrant Designs in 360°: Veolia, Toyota and more. Watch the Veolia office film, look around every room and see the finish before you visit.",
  path: "/virtual-tours/",
  keywords: ["office virtual tour", "360 office walkthrough", "office interior Ahmedabad", "Veolia office interior"],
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
        lede="Our offices, room by room, in 360°. Look up at the ceilings, down at the joinery, and across every workstation, from your desk or a VR headset."
      />
      <VirtualTours />
      <CtaBand />
    </>
  );
}
