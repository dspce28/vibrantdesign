import Link from "next/link";
import { company, nav } from "@/data/site";
import { services } from "@/data/services";
import { SplitReveal } from "./motion/Reveal";
import CtaButton from "./CtaButton";

export default function Footer() {
  const a = company.contact.address;
  return (
    <footer className="theme-dark relative overflow-hidden border-t border-line bg-ink pt-24 sm:pt-32">
      <div className="container-x">
        <p className="eyebrow mb-8">Start a project</p>
        <SplitReveal
          as="p"
          text="Let's build a space your people love walking into."
          italicWords={["love"]}
          className="display max-w-5xl text-[13vw] sm:text-7xl lg:text-[7.5rem]"
        />
        <div className="mt-12 flex flex-wrap gap-4">
          <CtaButton href="/contact-us/">Book a free consultation</CtaButton>
          <CtaButton href={`https://wa.me/${company.contact.whatsapp}`} external variant="ghost">
            WhatsApp us
          </CtaButton>
        </div>

        <div className="mt-24 grid gap-12 border-t border-line py-16 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="eyebrow mb-5">Studio</p>
            <address className="not-italic leading-relaxed text-bone/75">
              {company.name}
              <br />
              {a.street}
              <br />
              {a.locality}, {a.region} {a.postalCode}
            </address>
            <a href={company.contact.mapUrl} target="_blank" rel="noopener noreferrer" className="link-underline mt-3 inline-block text-sm text-bone">
              Get directions
            </a>
          </div>
          <div>
            <p className="eyebrow mb-5">Contact</p>
            <ul className="space-y-2 text-bone/75">
              <li>
                <a className="link-underline" href={company.contact.phoneHref}>
                  {company.contact.phone}
                </a>
              </li>
              <li>{company.contact.landline}</li>
              <li>
                <a className="link-underline" href={`mailto:${company.contact.email}`}>
                  {company.contact.email}
                </a>
              </li>
            </ul>
          </div>
          <div>
            <p className="eyebrow mb-5">Services</p>
            <ul className="space-y-2 text-bone/75">
              {services.map((s) => (
                <li key={s.slug}>
                  <Link className="link-underline" href={`/${s.slug}/`}>
                    {s.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="eyebrow mb-5">Explore</p>
            <ul className="space-y-2 text-bone/75">
              {nav.map((n) => (
                <li key={n.href}>
                  <Link className="link-underline" href={n.href}>
                    {n.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link className="link-underline" href="/recognition/">
                  Recognition
                </Link>
              </li>
              <li>
                <Link className="link-underline" href="/career/">
                  Careers
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="flex flex-col gap-4 border-t border-line py-8 text-xs text-stone sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {company.name} · {company.iso} · CIN {company.cin}
          </p>
          <ul className="flex flex-wrap gap-5">
            {Object.entries(company.social).map(([k, v]) => (
              <li key={k}>
                <a href={v} target="_blank" rel="noopener noreferrer me" className="link-underline capitalize text-bone/70 hover:text-bone">
                  {k}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="spectrum-line h-1 w-full" aria-hidden />
    </footer>
  );
}
