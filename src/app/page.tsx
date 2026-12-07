import type { Metadata } from "next";
import Hero from "@/components/sections/Hero";
import Showreel from "@/components/sections/Showreel";
import Statement from "@/components/sections/Statement";
import Stats from "@/components/sections/Stats";
import SelectedWork from "@/components/sections/SelectedWork";
import ServicesStack from "@/components/sections/ServicesStack";
import TurnkeyBuild from "@/components/sections/TurnkeyBuild";
import ProcessScroller from "@/components/sections/ProcessScroller";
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
      <Hero />
      <Showreel />
      <Statement
        eyebrow="Vibrant Designs, in one sentence"
        text={`Vibrant Designs is an Ahmedabad interior design and turnkey firm that has planned, designed and built ${company.stats.projects}+ commercial spaces since ${company.founded} — offices, factories, hospitals, schools and stores that look exceptional and work even better.`}
      />
      <Stats />
      <SelectedWork />
      <ServicesStack />
      <TurnkeyBuild />
      <ProcessScroller />
      <Clients />
      <Sectors />
      <Founder />
      <FaqList faqs={homeFaqs} />
    </>
  );
}
