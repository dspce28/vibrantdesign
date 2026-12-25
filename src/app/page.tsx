import type { Metadata } from "next";
import FilmEntry from "@/components/sections/FilmEntry";
import Hero from "@/components/sections/Hero";
import SafeSection from "@/components/SafeSection";
import Statement from "@/components/sections/Statement";
import StatsGlass from "@/components/sections/StatsGlass";
import WipeShowcase from "@/components/sections/WipeShowcase";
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

export const metadata: Metadata = {
  title: { absolute: "Vibrant Designs | Commercial Interior Designer & Turnkey Contractor in Ahmedabad" },
  alternates: { canonical: "/" },
};

export default function Home() {
  return (
    <>
      <SafeSection
        fallback={
          <SafeSection>
            <Hero />
          </SafeSection>
        }
      >
        <FilmEntry />
      </SafeSection>
      <div id="after-entry" />
      <Statement
        eyebrow="Vibrant Designs, in one sentence"
        text={`Vibrant Designs is an Ahmedabad interior design and turnkey firm that has planned, designed and built ${company.stats.projects}+ commercial spaces since ${company.founded} — offices, factories, hospitals, schools and stores that look exceptional and work even better.`}
      />
      <WipeShowcase />
      <ServicesStack />
      <StatsGlass />
      <TurnkeyBuild />
      <ProcessJourney />
      <StepInside />
      <Clients />
      <Sectors />
      <Founder />
      <FaqList faqs={homeFaqs} />
    </>
  );
}
