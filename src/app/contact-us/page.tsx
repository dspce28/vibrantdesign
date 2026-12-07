import { pageMeta } from "@/lib/seo";
import { company } from "@/data/site";
import PageHero from "@/components/PageHero";
import EnquiryForm from "@/components/sections/EnquiryForm";
import CtaButton from "@/components/CtaButton";

export const metadata = pageMeta({
  title: "Contact — Book a Free Interior Design Consultation in Ahmedabad",
  description: `Talk to Vibrant Designs about your office, factory, clinic or store. Call ${company.contact.phone}, email ${company.contact.email} or visit our studio in Bodakdev, Ahmedabad.`,
  path: "/contact-us/",
  keywords: ["contact interior designer Ahmedabad", "free interior consultation Ahmedabad"],
});

export default function ContactPage() {
  const a = company.contact.address;
  return (
    <>
      <PageHero
        eyebrow="Contact"
        title="Let's talk about your space."
        italicWords={["space."]}
        lede="Share a few details and we'll come back within one working day to schedule a site visit or studio meeting. Consultations are free."
      />
      <section className="container-x grid gap-20 pb-32 lg:grid-cols-[1.5fr_1fr]">
        <EnquiryForm />
        <aside className="space-y-10">
          <div>
            <p className="eyebrow mb-4">Call</p>
            <a href={company.contact.phoneHref} className="display text-4xl">
              {company.contact.phone}
            </a>
            <p className="mt-1 text-bone/60">Landline {company.contact.landline}</p>
          </div>
          <div>
            <p className="eyebrow mb-4">Email</p>
            <a href={`mailto:${company.contact.email}`} className="link-underline text-xl">
              {company.contact.email}
            </a>
          </div>
          <div>
            <p className="eyebrow mb-4">Visit the studio</p>
            <address className="not-italic leading-relaxed text-bone/80">
              {a.street}, {a.locality}, {a.region} {a.postalCode}
            </address>
          </div>
          <div className="flex flex-wrap gap-3">
            <CtaButton href={company.contact.calendly} external variant="ghost">
              Schedule a site visit
            </CtaButton>
            <CtaButton href={company.contact.mapUrl} external variant="ghost">
              Directions
            </CtaButton>
          </div>
        </aside>
      </section>
      <section className="h-[60vh] w-full overflow-hidden grayscale invert-[.92] hue-rotate-180" aria-label="Map">
        <iframe
          title="Vibrant Designs studio location"
          src={`https://www.google.com/maps?q=${encodeURIComponent(`Vibrant Designs Pvt Ltd, ${a.street}, ${a.locality}`)}&output=embed`}
          className="h-full w-full border-0"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </section>
    </>
  );
}
