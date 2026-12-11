import type { Metadata } from "next";
import Hero from "@/components/sections/Hero";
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

// The previous home page (butterfly slideshow hero), kept for comparison. Not indexed.
export const metadata: Metadata = {
  title: { absolute: "Vibrant Designs | Previous home page" },
  alternates: { canonical: "/" },
  robots: { index: false, follow: false },
};

export default function ClassicHome() {
  return (
    <>
      <Hero />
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
