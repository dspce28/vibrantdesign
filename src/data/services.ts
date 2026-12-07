import type { Sector } from "./projects";

export type Faq = { q: string; a: string };

export type Service = {
  slug: string; // root-level URL: two of these already rank on the live site
  title: string; // H1, written for search ("Office Interior Designer in Ahmedabad")
  name: string; // short label for nav/cards
  eyebrow: string;
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
  answer: string; // answer-first paragraph for AI overviews / featured snippets
  intro: string;
  includes: string[];
  outcomes: { title: string; text: string }[];
  sectors: Sector[];
  cover: string;
  faqs: Faq[];
};

const sharedOutcomes = [
  { title: "Clear budget from day one", text: "Itemised estimates before work starts, so there are no surprise costs mid-project." },
  { title: "What you see is what you get", text: "Photorealistic 3D of every area, approved by you before a single wall goes up." },
  { title: "One accountable partner", text: "Design, civil, MEP, carpentry, furniture and handover under one contract." },
  { title: "Milestones, not promises", text: "A dated schedule with weekly site reports so you always know where things stand." },
];

export const services: Service[] = [
  {
    slug: "office-interior-design",
    name: "Office Interiors",
    eyebrow: "Corporate & IT workplaces",
    title: "Office Interior Designer in Ahmedabad",
    metaTitle: "Office Interior Designer in Ahmedabad | Turnkey Office Fit-outs",
    metaDescription:
      "Turnkey office interior design in Ahmedabad by Vibrant Designs: space planning, 3D visualisation, Vastu-aligned layouts and on-time execution for corporate and IT offices. 650+ projects since 2006.",
    keywords: [
      "office interior designer in Ahmedabad",
      "office interior design Ahmedabad",
      "corporate office interiors",
      "IT office interior design",
      "turnkey office fit-out Ahmedabad",
      "commercial interior designer Gujarat",
    ],
    answer:
      "Vibrant Designs is an Ahmedabad-based office interior design firm that plans, designs and builds complete workplaces on a turnkey basis — from layout and 3D renders to civil, electrical, HVAC, furniture and handover — with a 2-year post-installation warranty.",
    intro:
      "Structured. Professional. Performance-driven. We design and execute office interiors that lift productivity, express your brand and scale with your team.",
    includes: ["Corporate headquarters", "IT & tech offices", "Startup workspaces", "Executive & director cabins", "Receptions & boardrooms", "Co-working spaces"],
    outcomes: sharedOutcomes,
    sectors: ["Corporate", "IT & Technology", "Professional"],
    cover: "/media/projects/tt-steelserviceindia-pvt-ltd/0",
    faqs: [
      { q: "How long does an office interior project take in Ahmedabad?", a: "Timelines depend on area and scope. After a site survey we share a structured, dated schedule with defined milestones for your project, and report progress against it every week." },
      { q: "Do you provide complete turnkey office solutions?", a: "Yes. We handle design, planning, vendor coordination, civil and MEP works, carpentry, furniture and final handover as a single point of accountability." },
      { q: "How do you prevent budget overruns?", a: "Scope is documented and itemised before work starts, materials are locked at approval, and any change is priced and signed off before it is executed." },
      { q: "Will I see the office before it is built?", a: "Yes. We produce detailed 3D renders of each area so you approve finishes, lighting and furniture before execution." },
      { q: "Do you design offices as per Vastu?", a: "Yes. Vastu-aligned planning is part of our standard process — directional placement of cabins, reception, pantry and entrances is integrated without compromising modern design." },
    ],
  },
  {
    slug: "industrial-interior-design",
    name: "Industrial & Factory",
    eyebrow: "Plants, warehouses & admin blocks",
    title: "Industrial Interior & Architecture Firm in Ahmedabad",
    metaTitle: "Industrial Interior Design & Factory Architects in Ahmedabad",
    metaDescription:
      "Industrial architecture and interior design in Ahmedabad: factory layout planning, warehouses, admin blocks and production offices, designed for workflow, safety and compliance. Turnkey delivery.",
    keywords: [
      "industrial interior design Ahmedabad",
      "factory layout design",
      "industrial architect Ahmedabad",
      "warehouse design Gujarat",
      "factory office interiors",
    ],
    answer:
      "Vibrant Designs provides industrial architecture and interior design in Ahmedabad — factory layout planning, warehouses, production offices and admin blocks — designed around workflow, machine placement, safety and compliance, and delivered turnkey.",
    intro: "Designed for efficiency. Delivered with discipline. Industrial spaces need precision planning and tightly controlled execution — we bring both.",
    includes: ["Factory layout development", "Manufacturing units", "Warehouses & logistics", "Industrial admin offices", "Canteens & amenity blocks", "Safety & compliance planning"],
    outcomes: [
      { title: "Workflow first", text: "We study material movement, machine placement and storage zones before drawing a single line." },
      { title: "Architecture + interiors", text: "From site master-plan and facade to the production office, under one team." },
      { title: "Multi-phase delivery", text: "Phased execution so your operations keep running while we build." },
      { title: "Safety built in", text: "Fire, egress and functional safety considerations planned from day one." },
    ],
    sectors: ["Industrial"],
    cover: "/media/projects/hemlai/1",
    faqs: [
      { q: "Do you provide architectural design along with industrial interiors?", a: "Yes. We provide complete architectural planning — site layout, building design and facade — together with turnkey interior execution." },
      { q: "How do you optimise a factory layout?", a: "We analyse workflow, machine placement, movement of people and material, and storage zones before planning, so the layout supports production rather than fighting it." },
      { q: "Can you handle large, multi-phase industrial projects?", a: "Yes. Our team is structured to manage multi-phase industrial projects with milestone-based scheduling and vendor coordination." },
      { q: "Do you plan for safety and compliance?", a: "Yes. Industrial projects include safety, egress and functional compliance considerations as part of planning." },
    ],
  },
  {
    slug: "healthcare-interior-design",
    name: "Healthcare",
    eyebrow: "Hospitals, clinics & pharma",
    title: "Hospital & Clinic Interior Designer in Ahmedabad",
    metaTitle: "Hospital & Clinic Interior Design in Ahmedabad | Vibrant Designs",
    metaDescription:
      "Healthcare interior design in Ahmedabad for hospitals, clinics and pharma offices: patient-friendly, hygienic and efficient spaces, planned and delivered turnkey.",
    keywords: ["hospital interior designer Ahmedabad", "clinic interior design", "healthcare interiors Gujarat", "pharma office interiors"],
    answer:
      "Vibrant Designs designs and builds healthcare interiors in Ahmedabad — hospitals, specialist clinics and pharma offices — planned for patient comfort, infection control, easy maintenance and efficient staff movement.",
    intro: "Healthcare spaces must reassure patients and work hard for staff. We design calm, hygienic environments that are easy to clean and easy to navigate.",
    includes: ["Hospitals & wards", "Specialist clinics", "Reception & waiting", "Consultation rooms", "Pharma corporate offices", "Diagnostic centres"],
    outcomes: sharedOutcomes,
    sectors: ["Healthcare"],
    cover: "/media/projects/siddhi-clinic/0",
    faqs: [
      { q: "What materials do you use in clinic interiors?", a: "We specify non-porous, easy-to-clean surfaces, antimicrobial-friendly finishes and durable flooring suited to heavy daily use and frequent cleaning." },
      { q: "Can you work in an operational hospital?", a: "Yes. We phase work and isolate zones so that critical areas keep operating during execution." },
    ],
  },
  {
    slug: "education-interior-design",
    name: "Education",
    eyebrow: "Schools, colleges & academies",
    title: "School & College Interior Design in Ahmedabad",
    metaTitle: "School, College & Academy Interior Design in Ahmedabad",
    metaDescription:
      "Architecture and interiors for schools, colleges and training academies in Ahmedabad: safe, durable and inspiring learning spaces delivered turnkey by Vibrant Designs.",
    keywords: ["school interior design Ahmedabad", "college interior designer", "education architecture Gujarat", "training centre interiors"],
    answer:
      "Vibrant Designs plans and builds learning environments in Ahmedabad — school campuses, classrooms, colleges and training academies — designed to be safe, durable, flexible and inspiring for students and staff.",
    intro: "Spaces that help people learn. From campus architecture to classrooms and training halls, we design for safety, durability and focus.",
    includes: ["School campuses", "Classrooms & labs", "Training academies", "Libraries & activity rooms", "Hostels", "Admin offices"],
    outcomes: sharedOutcomes,
    sectors: ["Education"],
    cover: "/media/projects/ldr-international-school/0",
    faqs: [
      { q: "Do you design school buildings or only interiors?", a: "Both. We have delivered campus architecture as well as interiors for classrooms, administration and activity spaces." },
      { q: "Can work be completed during school vacations?", a: "Yes. We plan schedules around academic calendars so that execution happens during breaks wherever possible." },
    ],
  },
  {
    slug: "retail-interior-design",
    name: "Retail, F&B & Fitness",
    eyebrow: "Shops, cafés, restaurants & gyms",
    title: "Retail, Café & Gym Interior Design in Ahmedabad",
    metaTitle: "Retail, Restaurant, Café & Gym Interior Design in Ahmedabad",
    metaDescription:
      "Retail store, café, restaurant and gym interior design in Ahmedabad — branded customer experiences planned for footfall, display and operations, delivered turnkey.",
    keywords: ["retail interior design Ahmedabad", "showroom interior designer", "cafe interior design Ahmedabad", "gym interior design", "restaurant interiors Gujarat"],
    answer:
      "Vibrant Designs creates retail, café, restaurant and fitness interiors in Ahmedabad that turn brand identity into a physical customer experience, planned around footfall, display, lighting and day-to-day operations.",
    intro: "Spaces that sell. We translate your brand into a physical experience that draws people in and keeps operations smooth.",
    includes: ["Retail stores & showrooms", "Cafés & restaurants", "Gyms & fitness studios", "Optical & specialty boutiques", "Exhibition stalls", "Signage & facades"],
    outcomes: sharedOutcomes,
    sectors: ["Retail & Fitness"],
    cover: "/media/projects/plus-fitness-24-7-memnagar/1",
    faqs: [
      { q: "Do you design exhibition stalls?", a: "Yes. Since 2022 we design and build exhibition stalls alongside permanent retail interiors." },
      { q: "Can you work to a brand's existing design guidelines?", a: "Yes. We adapt brand guidelines to each site, and develop them where none exist." },
    ],
  },
  {
    slug: "turnkey-interior-solutions",
    name: "Turnkey Projects",
    eyebrow: "Design to handover, one contract",
    title: "Turnkey Interior Solutions in Ahmedabad",
    metaTitle: "Turnkey Interior Contractors in Ahmedabad | Design & Build",
    metaDescription:
      "Turnkey interior design-and-build in Ahmedabad: one contract for design, civil, electrical, HVAC, carpentry, furniture and handover, with a 2-year warranty. ISO 9001:2015 certified.",
    keywords: ["turnkey interior contractors Ahmedabad", "design and build interiors", "turnkey interior solutions", "interior fit-out contractor Gujarat"],
    answer:
      "A turnkey interior project means one firm takes responsibility for everything from design to handover. Vibrant Designs delivers turnkey commercial interiors in Ahmedabad — design, civil, electrical, HVAC, acoustics, carpentry, furniture and finishing — under one contract with a 2-year warranty.",
    intro: "One team. One contract. One date you can plan around. You get the keys to a finished, working space.",
    includes: ["Design & 3D visualisation", "Civil & false ceiling", "Electrical, data & lighting", "HVAC & acoustics", "Carpentry & loose furniture", "Signage, art & handover"],
    outcomes: sharedOutcomes,
    sectors: ["Corporate", "IT & Technology", "Healthcare", "Education", "Industrial", "Retail & Fitness", "Professional"],
    cover: "/media/projects/power-palazzo-pvt-ltd/0",
    faqs: [
      { q: "What is included in a turnkey interior project?", a: "Design, approvals, civil work, false ceilings, electrical and data, lighting, HVAC coordination, acoustics, carpentry, loose furniture, signage and final handover — managed by one team." },
      { q: "Is turnkey more expensive than hiring contractors separately?", a: "Usually not. A single contract removes coordination gaps, rework and vendor mark-ups, and gives you a fixed scope and schedule to plan against." },
      { q: "What warranty do you provide?", a: "Every turnkey project carries a 2-year post-installation warranty from Vibrant Designs." },
    ],
  },
];

export const getService = (slug: string) => services.find((s) => s.slug === slug);

export const process = [
  { n: "01", title: "Consultation & brief", text: "Site visit, stakeholder discussions, functional requirements, budget and timeline." },
  { n: "02", title: "Survey & measurement", text: "Precise measurement of every space, structural check and existing services audit." },
  { n: "03", title: "Layout options", text: "Multiple space-planning options tested against headcount, flow and growth." },
  { n: "04", title: "Vastu alignment", text: "Directional planning for entrances, cabins and key zones, without compromising design." },
  { n: "05", title: "Detailed estimate", text: "An itemised, transparent cost before anything is ordered." },
  { n: "06", title: "3D of every area", text: "Photorealistic renders and material boards, revised until you sign off." },
  { n: "07", title: "Execution", text: "Milestone schedule, on-site supervision, quality checks at every stage." },
  { n: "08", title: "Handover & warranty", text: "Snag-free handover, documentation and a 2-year warranty." },
];

export const homeFaqs: Faq[] = [
  { q: "What does Vibrant Designs do?", a: "Vibrant Designs Pvt. Ltd. is an Ahmedabad-based, ISO 9001:2015 certified firm providing commercial and industrial interior design, architecture and turnkey execution for offices, factories, hospitals, schools, retail and fitness spaces." },
  { q: "Who is the best commercial interior designer in Ahmedabad?", a: "Choose a firm with a verifiable portfolio, in-house design and execution, transparent costing and a warranty. Vibrant Designs has delivered 650+ projects since 2006 for clients including Zomato, Sodexo and Abbott, and backs every turnkey project with a 2-year warranty." },
  { q: "How much does office interior design cost in Ahmedabad?", a: "Cost depends on area, specification and services included. We provide a free consultation and an itemised estimate after a site survey, so you know the full cost before work begins." },
  { q: "Do you work outside Ahmedabad?", a: "Yes. We are based in Ahmedabad and deliver projects across Gujarat and in other cities including Noida and Gurgaon." },
  { q: "Do you do residential interiors?", a: "Our focus is commercial and industrial spaces: offices, factories, healthcare, education, retail and hospitality." },
];

export const deliverables = [
  "Welcoming, professional atmosphere",
  "Safe and secure workspaces",
  "Inspiring, productive environments",
  "Ease of use for employees and clients",
];
