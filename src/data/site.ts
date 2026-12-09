// ─────────────────────────────────────────────────────────────────────────────
// SINGLE SOURCE OF TRUTH for every fact the site states.
// The company profile PDF and the live site disagree on several numbers
// (650 vs 500 vs 550 projects; 40 vs 25 vs 20 people). Every figure below is
// marked CONFIRM until the client signs it off. Change it here, it changes
// everywhere: page copy, JSON-LD, llms.txt and meta descriptions.
// ─────────────────────────────────────────────────────────────────────────────

export const SITE_URL = "https://vibrantdesign.in";

export const company = {
  name: "Vibrant Designs Pvt. Ltd.",
  shortName: "Vibrant Designs",
  tagline: "Transforming your crazy dreams into reality",
  descriptor: "Commercial & industrial interior design, architecture and turnkey fit-outs",
  founded: 2006,
  founder: "Kunal Mevcha",
  iso: "ISO 9001:2015 certified",
  cin: "U74120GJ2010PTC062332",
  warrantyYears: 2,
  // CONFIRM ↓
  stats: {
    years: 18,
    projects: 650,
    teamSize: 40,
    sqftMillions: 1.2,
  },
  leadership: [
    { name: "Kunal Mevcha", role: "Managing Director & Founder" },
    { name: "Priyanka Mevcha", role: "Director" },
    { name: "Vatsal Thacker", role: "Chief Executive Officer" },
  ],
  contact: {
    phone: "+91 95741 55499",
    phoneHref: "tel:+919574155499",
    landline: "079 4895 5499",
    whatsapp: "919574155499",
    email: "sales@vibrantdesign.in",
    calendly: "https://calendly.com/vibrantdesign-sales",
    address: {
      street: "916, B Square-3, Sindhubhavan Road, near AMC car parking, Bodakdev",
      locality: "Ahmedabad",
      region: "Gujarat",
      postalCode: "380054",
      country: "IN",
    },
    geo: { lat: 23.0395, lng: 72.5113 }, // CONFIRM exact pin
    mapUrl: "https://maps.app.goo.gl/ZHHFkrRMcK7436Q2A",
    hours: "Mo-Sa 10:00-19:00", // CONFIRM
  },
  social: {
    instagram: "https://www.instagram.com/vibrantdesignspvt.ltd",
    linkedin: "https://www.linkedin.com/company/vibrant-designs-pvt-ltd123",
    youtube: "https://www.youtube.com/@VibrantdesignsPvtLtd",
    facebook: "https://www.facebook.com/people/Vibrant-Design-Pvt-Ltd/61550940744943",
    pinterest: "https://in.pinterest.com/vibrantdesignspvtltd",
  },
  areaServed: ["Ahmedabad", "Gandhinagar", "Gujarat", "Delhi NCR", "India"],
};

export const nav = [
  { href: "/projects/", label: "Work" },
  { href: "/services/", label: "Services" },
  { href: "/process/", label: "Process" },
  { href: "/team/", label: "Team" },
  { href: "/virtual-tours/", label: "Virtual tours" },
  { href: "/plan-your-office/", label: "Plan your office" },
  { href: "/contact-us/", label: "Contact us" },
  { href: "/about/", label: "Studio" },
  { href: "/blogs/", label: "Journal" },
];

// The seven ribbons of the butterfly mark, sampled from the logo.
export const spectrum = ["#8E2B8F", "#E6007E", "#E3262C", "#F28C1C", "#F5C400", "#2E9B3A", "#1EA5DF"];

export const timeline = [
  { year: 2006, text: "Founded in Ahmedabad by Kunal Mevcha." },
  { year: 2010, text: "Incorporated as Vibrant Designs Pvt. Ltd.; 300 projects delivered." },
  { year: 2015, text: "ISO 9001:2015 certification for design and execution quality." },
  { year: 2018, text: "Adds acoustic solutions, electrical works and Vastu consultation." },
  { year: 2020, text: "Crosses 550 completed projects." },
  { year: 2022, text: "Expands into exhibition stalls and art installations." },
  { year: 2024, text: "A 3,000 sq ft studio on Sindhu Bhavan Road and a multi-disciplinary team." },
];

// Posts still live on WordPress; they migrate in phase 2 (same slugs, so no
// redirects are needed). Until then the Journal links out to them.
export const blogPosts = [
  { title: "The Ideal Office Layout for Different Types of Businesses", tag: "Planning", date: "2026-09-24", url: "https://vibrantdesign.in/the-ideal-office-layout-for-different-types-of-businesses-retail-it-legal-more/" },
  { title: "Premium Director Cabin Interior Design Ideas for Corporate Offices", tag: "Cabins", date: "2026-07-22", url: "https://vibrantdesign.in/premium-director-cabin-interior-design-ideas-for-corporate-offices/" },
  { title: "Why a Turnkey Interior Solution is Ideal for Commercial Spaces", tag: "Turnkey", date: "2026-07-07", url: "https://vibrantdesign.in/why-turnkey-interior-solution-is-ideal-for-commercial-spaces/" },
  { title: "First Impressions: The Psychology Behind Reception Design", tag: "Reception", date: "2026-07-03", url: "https://vibrantdesign.in/the-importance-of-first-impressions-understanding-the-psychology-behind-reception-design/" },
  { title: "Why Modern Office Interior Design is a Growth Strategy, Not a Luxury", tag: "Strategy", date: "2026-06-27", url: "https://vibrantdesign.in/why-modern-office-interior-design-is-not-a-luxury-but-a-growth-strategy-for-offices/" },
  { title: "False Ceilings: Gypsum or POP — Which is the Better Option?", tag: "Materials", date: "2026-06-25", url: "https://vibrantdesign.in/which-is-the-better-option-for-a-false-ceiling-gypsum-or-pop-plaster-of-paris/" },
];
