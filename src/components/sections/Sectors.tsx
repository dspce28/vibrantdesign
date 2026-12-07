import Link from "next/link";
import { FadeUp } from "../motion/Reveal";

const items = [
  { name: "IT & corporate offices", href: "/office-interior-design/" },
  { name: "Factories & warehouses", href: "/industrial-interior-design/" },
  { name: "Hospitals & clinics", href: "/healthcare-interior-design/" },
  { name: "Schools & colleges", href: "/education-interior-design/" },
  { name: "Shops, cafés & restaurants", href: "/retail-interior-design/" },
  { name: "Gyms & fitness", href: "/retail-interior-design/" },
  { name: "Co-working & hostels", href: "/office-interior-design/" },
  { name: "Exhibition stalls", href: "/retail-interior-design/" },
];

export default function Sectors() {
  return (
    <section className="container-x pb-28 sm:pb-40" aria-labelledby="sectors-h">
      <h2 id="sectors-h" className="eyebrow mb-10">
        Sectors we design for
      </h2>
      <ul className="flex flex-wrap gap-x-4 gap-y-3">
        {items.map((it, i) => (
          <FadeUp as="li" key={it.name} delay={i * 0.04} y={20}>
            <Link href={it.href} className="display group inline-flex items-center gap-4 text-3xl text-bone/60 transition-colors hover:text-bone sm:text-5xl">
              <span className="group-hover:italic">{it.name}</span>
              <span className="text-bone/20">/</span>
            </Link>
          </FadeUp>
        ))}
      </ul>
    </section>
  );
}
