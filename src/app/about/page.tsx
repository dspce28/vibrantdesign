import Link from "next/link";
import type { Metadata } from "next";

// The studio page now lives with the team. Kept so old links and search results land correctly.
export const metadata: Metadata = {
  title: "Studio & Team | Vibrant Designs",
  alternates: { canonical: "/team/" },
  robots: { index: false, follow: true },
};

export default function AboutPage() {
  return (
    <>
      <meta httpEquiv="refresh" content="0; url=/team/" />
      <section className="container-x py-40 text-center">
        <p>
          Our studio page has moved. <Link href="/team/" className="underline">Meet the studio and the team →</Link>
        </p>
      </section>
    </>
  );
}
