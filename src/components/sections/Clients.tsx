import Image from "next/image";
import Marquee from "../motion/Marquee";

// Logos as shown on the current website. CONFIRM permission for each before launch.
const logos = Array.from({ length: 35 }, (_, i) => `/media/clients/${i + 1}.webp`);

export default function Clients() {
  const half = Math.ceil(logos.length / 2);
  const row = (list: string[]) =>
    list.map((src) => (
      <div key={src} className="mx-3 flex h-24 w-44 items-center justify-center rounded-2xl border border-line bg-white px-6 grayscale transition duration-500 hover:grayscale-0 sm:w-52">
        <Image src={src} alt="Client logo" width={200} height={100} unoptimized className="max-h-14 w-auto object-contain" />
      </div>
    ));
  return (
    <section className="py-28 sm:py-36" aria-labelledby="clients-h">
      <div className="container-x mb-14 flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
        <h2 id="clients-h" className="display max-w-2xl text-4xl sm:text-6xl">
          Trusted by <em className="spectrum-text">650+</em> businesses.
        </h2>
        <p className="max-w-sm text-bone/70">From global brands and listed companies to founders building their first office.</p>
      </div>
      <div className="space-y-5">
        <Marquee duration={55}>{row(logos.slice(0, half))}</Marquee>
        <Marquee duration={55} reverse>
          {row(logos.slice(half))}
        </Marquee>
      </div>
    </section>
  );
}
