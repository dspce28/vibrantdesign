import Image from "next/image";
import { pageMeta } from "@/lib/seo";
import { company } from "@/data/site";
import PageHero from "@/components/PageHero";
import { FadeUp } from "@/components/motion/Reveal";

export const metadata = pageMeta({
  title: "Careers — Join Our Architects & Interior Designers in Ahmedabad",
  description: "Open roles at Vibrant Designs, Ahmedabad: interior designers, 3D visualisers, site supervisors, coordinators and more. Send us your portfolio.",
  path: "/career/",
  keywords: ["interior designer jobs Ahmedabad", "3D visualizer jobs Ahmedabad", "site supervisor jobs"],
});

const roles = ["Interior Designer", "3D Visualizer", "Site Supervisor", "Back Office Coordinator", "Purchase Process Coordinator", "Digital Marketer", "MIS (Advanced Excel)", "CRM Admin"];

export default function CareerPage() {
  return (
    <>
      <PageHero
        eyebrow="Careers"
        title="Build the spaces people remember."
        italicWords={["remember."]}
        lede={`Join a ${company.stats.teamSize}+ strong team of architects, designers, visualisers and site leads delivering commercial projects across India.`}
      />
      <section className="container-x pb-32">
        <ul className="border-t border-line">
          {roles.map((r, i) => (
            <FadeUp as="li" key={r} delay={i * 0.04} className="border-b border-line">
              <a
                href={`mailto:${company.contact.email}?subject=${encodeURIComponent(`Application: ${r}`)}`}
                className="group flex items-center justify-between py-7"
                data-cursor="Apply"
              >
                <span className="display text-3xl transition-all duration-500 group-hover:translate-x-3 group-hover:italic sm:text-5xl">{r}</span>
                <span className="text-sm text-bone/60">Ahmedabad · Full-time</span>
              </a>
            </FadeUp>
          ))}
        </ul>
        <p className="mt-10 text-bone/70">
          Don&apos;t see your role? Send your CV and portfolio to{" "}
          <a className="link-underline text-bone" href={`mailto:${company.contact.email}`}>
            {company.contact.email}
          </a>
          .
        </p>
        <div className="relative mt-20 aspect-[21/9] overflow-hidden rounded-3xl">
          <Image src="/media/projects/digital-sandip-academy/0" alt="Inside a Vibrant Designs project" fill sizes="100vw" className="object-cover" />
        </div>
      </section>
    </>
  );
}
