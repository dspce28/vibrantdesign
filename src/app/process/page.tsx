import { pageMeta } from "@/lib/seo";
import PageHero from "@/components/PageHero";
import TurnkeyBuild from "@/components/sections/TurnkeyBuild";
import ProcessScroller from "@/components/sections/ProcessScroller";
import FaqList from "@/components/sections/FaqList";
import { getService } from "@/data/services";

export const metadata = pageMeta({
  title: "Our 8-Step Interior Design & Turnkey Process",
  description:
    "How Vibrant Designs delivers commercial interiors: consultation, survey, layout options, Vastu alignment, itemised estimate, 3D of every area, execution and handover with a 2-year warranty.",
  path: "/process/",
  keywords: ["interior design process", "turnkey interior process", "Vastu office planning"],
});

export default function ProcessPage() {
  return (
    <>
      <PageHero
        eyebrow="Process"
        title="Eight steps from brief to keys."
        italicWords={["keys."]}
        lede="Every project follows the same disciplined path: you approve the layout, the budget and the 3D before anything is built, and you get weekly progress against a dated schedule."
      />
      <ProcessScroller />
      <TurnkeyBuild />
      <FaqList faqs={getService("turnkey-interior-solutions")!.faqs} title="About turnkey projects" />
    </>
  );
}
