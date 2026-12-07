import type { Metadata } from "next";
import { SITE_URL, company } from "@/data/site";
import type { Faq } from "@/data/services";

const ogDefault = "/og.jpg";

export function pageMeta({
  title,
  description,
  path,
  keywords = [],
  image,
}: {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
  image?: string;
}): Metadata {
  const img = image ? `${image}-1600.webp` : ogDefault;
  return {
    title,
    description,
    keywords: [...keywords, "Vibrant Designs", "interior designer Ahmedabad", "turnkey interiors"],
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      url: path,
      title,
      description,
      siteName: company.name,
      locale: "en_IN",
      images: [{ url: img, width: 1600, alt: title }],
    },
    twitter: { card: "summary_large_image", title, description, images: [img] },
  };
}

const addr = company.contact.address;

export const organizationLd = {
  "@context": "https://schema.org",
  "@type": ["Organization", "LocalBusiness", "HomeAndConstructionBusiness"],
  "@id": `${SITE_URL}/#org`,
  name: company.name,
  alternateName: [company.shortName, "Vibrant Design"],
  slogan: company.tagline,
  description: `${company.name} is an Ahmedabad-based, ${company.iso} firm providing ${company.descriptor.toLowerCase()} since ${company.founded}.`,
  url: SITE_URL,
  logo: `${SITE_URL}/media/brand/logo-round.png`,
  image: `${SITE_URL}/og.jpg`,
  foundingDate: String(company.founded),
  founder: { "@type": "Person", name: company.founder },
  numberOfEmployees: { "@type": "QuantitativeValue", minValue: company.stats.teamSize },
  telephone: company.contact.phone,
  email: company.contact.email,
  priceRange: "₹₹₹",
  address: {
    "@type": "PostalAddress",
    streetAddress: addr.street,
    addressLocality: addr.locality,
    addressRegion: addr.region,
    postalCode: addr.postalCode,
    addressCountry: addr.country,
  },
  geo: { "@type": "GeoCoordinates", latitude: company.contact.geo.lat, longitude: company.contact.geo.lng },
  hasMap: company.contact.mapUrl,
  openingHours: company.contact.hours,
  areaServed: company.areaServed.map((name) => ({ "@type": "Place", name })),
  knowsAbout: [
    "Commercial interior design",
    "Office interior design",
    "Industrial architecture",
    "Factory layout planning",
    "Turnkey interior fit-out",
    "Vastu-compliant space planning",
    "Healthcare interior design",
    "School and college interiors",
  ],
  hasCredential: { "@type": "EducationalOccupationalCredential", credentialCategory: company.iso },
  sameAs: Object.values(company.social),
};

export const websiteLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${SITE_URL}/#website`,
  url: SITE_URL,
  name: company.name,
  publisher: { "@id": `${SITE_URL}/#org` },
  inLanguage: "en-IN",
};

export const faqLd = (faqs: Faq[]) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
});

export const breadcrumbLd = (items: { name: string; path: string }[]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: `${SITE_URL}${it.path}` })),
});

export const serviceLd = (s: { title: string; answer: string; slug: string; name: string }) => ({
  "@context": "https://schema.org",
  "@type": "Service",
  name: s.title,
  serviceType: s.name,
  description: s.answer,
  url: `${SITE_URL}/${s.slug}/`,
  provider: { "@id": `${SITE_URL}/#org` },
  areaServed: company.areaServed.map((name) => ({ "@type": "Place", name })),
});

export const projectLd = (p: { name: string; summary: string; slug: string; images: { src: string }[]; sector: string }) => ({
  "@context": "https://schema.org",
  "@type": "CreativeWork",
  name: `${p.name} — ${p.sector} interior design`,
  description: p.summary,
  url: `${SITE_URL}/project/${p.slug}/`,
  image: p.images.map((i) => `${SITE_URL}${i.src}-1600.webp`),
  creator: { "@id": `${SITE_URL}/#org` },
  genre: p.sector,
});
