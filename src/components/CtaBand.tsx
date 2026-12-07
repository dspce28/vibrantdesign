import { company } from "@/data/site";
import CtaButton from "./CtaButton";

/** Closing call-to-action band, dark aubergine with a slow rainbow glow. */
export default function CtaBand({
  eyebrow = "Your space next",
  title = "Want a space like this?",
  text = "Plan your office in sixty seconds, or talk to a designer today. Site visits and first concepts are free.",
  message = "Hello Vibrant Designs, I'd like to discuss an interior project.",
}: {
  eyebrow?: string;
  title?: string;
  text?: string;
  message?: string;
}) {
  return (
    <section className="container-x py-16 sm:py-24">
      <div className="theme-dark grain relative overflow-hidden rounded-[32px] bg-ink px-6 py-16 sm:px-14 sm:py-20">
        <div className="cta-glow pointer-events-none absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full opacity-50 blur-[90px]" aria-hidden />
        <div className="cta-glow pointer-events-none absolute -bottom-56 -left-32 h-[420px] w-[420px] rounded-full opacity-30 blur-[90px] [animation-delay:-6s]" aria-hidden />
        <div className="relative grid gap-10 lg:grid-cols-[1.4fr_1fr] lg:items-end">
          <div>
            <p className="eyebrow mb-6">{eyebrow}</p>
            <h2 className="display text-5xl sm:text-7xl">{title}</h2>
            <p className="mt-6 max-w-lg text-lg text-bone/75">{text}</p>
          </div>
          <div className="flex flex-wrap gap-3 lg:justify-end">
            <CtaButton href="/plan-your-office/">Plan your office</CtaButton>
            <CtaButton href={`https://wa.me/${company.contact.whatsapp}?text=${encodeURIComponent(message)}`} external variant="ghost">
              WhatsApp us
            </CtaButton>
          </div>
        </div>
      </div>
    </section>
  );
}
