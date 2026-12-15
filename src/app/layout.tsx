import type { Metadata, Viewport } from "next";
import { Fraunces, Manrope } from "next/font/google";
import "./globals.css";
import { SITE_URL, company } from "@/data/site";
import { organizationLd, websiteLd } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SmoothScroll from "@/components/motion/SmoothScroll";
import Cursor from "@/components/motion/Cursor";
import ButterflyCursor from "@/components/ButterflyCursor";
import LeadCard from "@/components/LeadCard";
import FloatingCta from "@/components/FloatingCta";
import Preloader from "@/components/Preloader";
import GestureEntry from "@/components/gesture/GestureEntry";

const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", axes: ["opsz", "SOFT"], style: ["normal", "italic"], display: "swap" });
const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Vibrant Designs | Commercial Interior Designer & Turnkey Contractor in Ahmedabad",
    template: "%s | Vibrant Designs Pvt. Ltd.",
  },
  description: `Vibrant Designs is an Ahmedabad-based, ${company.iso} commercial interior design and turnkey fit-out firm. ${company.stats.projects}+ offices, factories, clinics and campuses delivered since ${company.founded}, with a ${company.warrantyYears}-year warranty.`,
  keywords: [
    "interior designer in Ahmedabad",
    "commercial interior designer Ahmedabad",
    "office interior designer Ahmedabad",
    "turnkey interior contractor Ahmedabad",
    "industrial interior design",
    "architects in Ahmedabad",
    "Vastu office design",
  ],
  applicationName: company.name,
  authors: [{ name: company.name, url: SITE_URL }],
  creator: company.name,
  publisher: company.name,
  category: "Interior Design",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: company.name,
    locale: "en_IN",
    url: "/",
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: company.name }],
  },
  twitter: { card: "summary_large_image", images: ["/og.jpg"] },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  formatDetection: { telephone: true },
  other: { "geo.region": "IN-GJ", "geo.placename": "Ahmedabad", "geo.position": `${company.contact.geo.lat};${company.contact.geo.lng}`, ICBM: `${company.contact.geo.lat}, ${company.contact.geo.lng}` },
};

export const viewport: Viewport = { themeColor: "#f3eee6", colorScheme: "light" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-IN" className={`${fraunces.variable} ${manrope.variable}`}>
      <body>
        <JsonLd data={[organizationLd, websiteLd]} />
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-full focus:bg-bone focus:px-4 focus:py-2 focus:text-ink">
          Skip to content
        </a>
        <SmoothScroll />
        <Preloader />
        <Cursor />
        <ButterflyCursor />
        <Header />
        <main id="main">{children}</main>
        <Footer />
        <FloatingCta />
        <LeadCard />
        {process.env.NEXT_PUBLIC_GESTURES === "1" ? <GestureEntry /> : null}
      </body>
    </html>
  );
}
