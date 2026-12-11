import type { Metadata } from "next";
import OfficeEntry from "@/components/sections/OfficeEntry";
import Statement from "@/components/sections/Statement";
import Stats from "@/components/sections/Stats";
import SelectedWork from "@/components/sections/SelectedWork";
import ServicesStack from "@/components/sections/ServicesStack";
import TurnkeyBuild from "@/components/sections/TurnkeyBuild";
import StepInside from "@/components/sections/StepInside";
import ProcessJourney from "@/components/sections/ProcessJourney";
import Clients from "@/components/sections/Clients";
import Sectors from "@/components/sections/Sectors";
import Founder from "@/components/sections/Founder";
import FaqList from "@/components/sections/FaqList";
import { homeFaqs } from "@/data/services";
import { company } from "@/data/site";

// Comparison copy of the home page that opens with a 3D scroll walk into the studio. Not indexed.
export const metadata: Metadata = {
  title: { absolute: "Vibrant Designs | Walk into the studio (preview)" },
  alternates: { canonical: "/" },
  robots: { index: false, follow: false },
};

export default function OfficeEntryPreview() {
  return (
    <>
      <OfficeEntry />
      <div id="after-entry" />
      <Statement
        eyebrow="Vibrant Designs, in one sentence"
        text={`Vibrant Designs is an Ahmedabad interior design and turnkey firm that has planned, designed and built ${company.stats.projects}+ commercial spaces since ${company.founded} — offices, factories, hospitals, schools and stores that look exceptional and work even better.`}
      />
      <Stats />
      <SelectedWork />
      <StepInside />
      <ServicesStack />
      <TurnkeyBuild />
      <ProcessJourney />
      <Clients />
      <Sectors />
      <Founder />
      <FaqList faqs={homeFaqs} />
    </>
  );
}
