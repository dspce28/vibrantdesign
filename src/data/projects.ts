import media from "./projects-media.json";

export type Sector =
  | "Corporate"
  | "IT & Technology"
  | "Healthcare"
  | "Education"
  | "Industrial"
  | "Retail & Fitness"
  | "Professional";

export type Project = {
  slug: string; // identical to the live WordPress slug → URLs are preserved
  name: string;
  sector: Sector;
  location?: string; // only where we actually know it
  featured?: boolean;
  summary: string;
  images: { src: string; ratio: number }[];
};

type Seed = Omit<Project, "images">;

// Summaries are written from what the photos show; replace with real briefs
// (area, duration, scope) when the client shares them.
const seeds: Seed[] = [
  { slug: "power-palazzo-pvt-ltd", name: "Power Palazzo", sector: "Corporate", featured: true, summary: "A lounge-led corporate floor with warm timber, curated art and a sculpted reception that sets the tone the moment visitors arrive." },
  { slug: "sodexo-noida", name: "Sodexo", sector: "Corporate", location: "Noida", featured: true, summary: "Open, light-filled workplace for a global facilities leader: long benching runs, branded wayfinding and city views kept clear." },
  { slug: "zomato-ahmedabad", name: "Zomato", sector: "IT & Technology", location: "Ahmedabad", featured: true, summary: "An energetic tech office with exposed services, zig-zag linear lighting and brand murals that carry Zomato's personality into every bay." },
  { slug: "tt-steelserviceindia-pvt-ltd", name: "TT Steel Service India", sector: "Corporate", featured: true, summary: "Quiet, precise corporate interiors: glass-fronted cabins, a backlit reception and a long boardroom finished in light stone and timber." },
  { slug: "sspacia", name: "Sspacia", sector: "Corporate", featured: true, summary: "Soft geometry, layered lighting and biophilic accents for a workspace that feels closer to hospitality than to an office." },
  { slug: "yudiz-solutions-limited", name: "Yudiz Solutions", sector: "IT & Technology", featured: true, summary: "Bold graphic walls and planted dividers turn a high-density studio for a game developer into a place teams want to be." },
  { slug: "nageshwar-shukla", name: "Nageshwar Shukla Office", sector: "Corporate", featured: true, summary: "A boardroom in deep blue, slatted timber ceilings and concealed storage — executive, calm and tightly detailed." },
  { slug: "capital-house", name: "Capital House", sector: "Corporate", featured: true, summary: "A compact financial office where every wall works: display niches, a timber-clad boardroom and bright, efficient cabins." },
  { slug: "sodexo-ahmedabad", name: "Sodexo", sector: "Corporate", location: "Ahmedabad", summary: "Planted workstation clusters, a café-style pantry and clean white storage for an efficient regional office." },
  { slug: "sodexo-gurgaon", name: "Sodexo", sector: "Corporate", location: "Gurgaon", summary: "Breakout lounges and soft seating zones that give a busy corporate floor places to pause." },
  { slug: "cloud-24x7", name: "Cloud 24x7", sector: "IT & Technology", summary: "A textured timber reception, fluted joinery and glass partitions for a cybersecurity and cloud services firm." },
  { slug: "mideahub-design-private-limited", name: "M'ideaHub", sector: "IT & Technology", summary: "A large open studio with suspended linear light frames and long, uninterrupted desk runs." },
  { slug: "bill-desk", name: "BillDesk", sector: "IT & Technology", summary: "Fintech workplace with a bold branded reception and crisp, collaborative meeting zones." },
  { slug: "addat", name: "Abbott Healthcare", sector: "Healthcare", summary: "Clinical-clean corporate space for a global healthcare brand: a white boardroom and a confident branded arrival." },
  { slug: "rml-hospital", name: "RML Hospital", sector: "Healthcare", summary: "Patient-first hospital interiors with calm reception and waiting areas designed for flow and easy cleaning." },
  { slug: "siddhi-clinic", name: "Siddhi Clinic", sector: "Healthcare", summary: "A soft arched reception and warm palette that make a skin and hair clinic feel welcoming." },
  { slug: "arihant-ortho-care", name: "Arihant Ortho Care", sector: "Healthcare", summary: "Bright, hygienic consultation and waiting spaces with a fresh green accent palette." },
  { slug: "pharma-gen", name: "Pharma Gen", sector: "Corporate", summary: "Pharma corporate office with teal-accented workstations, frosted glass cabins and a serene mandir alcove." },
  { slug: "nymak-pharma-private-limited", name: "Nymak Pharma", sector: "Corporate", summary: "Executive cabins with built-in display and a refined, light material palette." },
  { slug: "ldr-international-school", name: "LDR International School", sector: "Education", summary: "Campus architecture and interiors for an international school — colourful facades, open courts and bright classrooms." },
  { slug: "lml-school", name: "LML School", sector: "Education", summary: "Learning spaces and admin areas designed to be durable, safe and cheerful." },
  { slug: "digital-sandip-academy", name: "Digital Sandip Academy", sector: "Education", summary: "A brand-red training academy with a founder's suite, display walls and studio-ready classrooms." },
  { slug: "sneh-desais-training-room", name: "Sneh Desai Training Room", sector: "Education", summary: "A training hall with ceiling-mounted screens and flexible seating for large workshops." },
  { slug: "sneh-desai", name: "Sneh Desai Studio", sector: "Corporate", summary: "A content creator's office and recording studio with dark acoustic finishes and a living green wall." },
  { slug: "hemlai", name: "Hamlai Industries", sector: "Industrial", summary: "Industrial administration block and warehouse planning for a manufacturing client." },
  { slug: "veeglow-industries-pvt-ltd", name: "VeeGlow Industries", sector: "Industrial", summary: "Factory floor and production office planning focused on workflow, safety and visibility." },
  { slug: "hyflyer", name: "HYFLYER", sector: "Industrial", summary: "Architectural planning of an industrial campus — from site layout to a branded facade." },
  { slug: "pathik-patel-factory", name: "Pathik Patel Factory", sector: "Industrial", summary: "Clear-span shed and factory layout prepared for efficient machine placement." },
  { slug: "plus-fitness-24-7-memnagar", name: "Plus Fitness 24/7", sector: "Retail & Fitness", location: "Memnagar, Ahmedabad", summary: "A 24/7 gym with violet cove lighting, zoned training floors and a striking night-time facade." },
  { slug: "the-eye-room", name: "The Eye Room", sector: "Retail & Fitness", summary: "An optical boutique with backlit display walls and a gallery-like browsing aisle." },
  { slug: "ganesh-gruh-udyog", name: "Ganesh Gruh Udyog", sector: "Retail & Fitness", summary: "A bright retail store with flexible shelving and a playful brand moment at the cash counter." },
  { slug: "ca-mevada", name: "CA Mevada & Co.", sector: "Professional", summary: "A chartered accountants' office with a planted reception wall and a bold 'core values' boardroom." },
  { slug: "elite-lex-chambers", name: "Elite Lex Chambers", sector: "Professional", summary: "Law chambers with a calm sage lounge, glass-fronted cabins and generous library storage." },
  { slug: "advocate-office", name: "Advocate Office", sector: "Professional", summary: "A sunlit legal office in timber, marble and leather." },
  { slug: "digital-infratech", name: "Digital Infratech", sector: "Corporate", summary: "Backlit award shelving, pegboard timber walls and glass cabins for an infrastructure firm." },
  { slug: "detox-india-pvt-ltd", name: "Detox India", sector: "Corporate", summary: "A compact corporate office with an executive cabin and a crisp meeting room." },
  { slug: "dk-and-company", name: "DK & Company", sector: "Professional", summary: "Warm timber cabinetry and a well-organised professional workspace." },
  { slug: "djk-office", name: "DJK Office", sector: "Corporate", summary: "Efficient small office planning with a feature hexagon ceiling." },
  { slug: "bakul-thakkar-office", name: "Bakul Thakkar Office", sector: "Corporate", summary: "A private office balancing executive presence with practical storage." },
  { slug: "medip-office", name: "Medip Office", sector: "Corporate", summary: "Linear lighting, timber joinery and a tidy, efficient office plan." },
  // From the company profile portfolio (2026)
  { slug: "veolia-gandhinagar", name: "Veolia", sector: "Corporate", location: "Gandhinagar", summary: "One of several Veolia offices by the studio: long planted workstation runs, glass meeting rooms and exposed red services overhead." },
  { slug: "vibrant-designs-studio", name: "Vibrant Designs Studio", sector: "Corporate", location: "Ahmedabad", summary: "Our own studio on Sindhu Bhavan Road: a blush reception with display shelving, and a planted open studio under a dark grid ceiling." },
  { slug: "taj-sankalp", name: "Taj Sankalp, 6th Floor", sector: "Corporate", summary: "A teal-and-timber arrival lounge with cove lighting, and a boardroom of tan leather chairs under a feature ceiling." },
  { slug: "swati-trinity", name: "Swati Trinity", sector: "Corporate", summary: "Crisp white cabins with crossed linear lights and teal workstation screens that carry one accent through the floor." },
  { slug: "shree-ram-buildcon", name: "Shree Ram Buildcon", sector: "Corporate", summary: "A sage-green curved reception, branded backlit wall and deep blue workstation bays for a construction firm." },
  { slug: "ns-office", name: "NS Office", sector: "Corporate", summary: "A living green wall behind the logo, a starburst light feature over marble, and glass cabins beyond." },
  { slug: "acharya-associates", name: "Acharya Associates", sector: "Professional", summary: "An advocate's office in walnut: a full-height glazed library and teal velvet chairs for client conversations." },
  { slug: "caps-and-closures-veeglow", name: "Caps & Closures by VeeGlow", sector: "Industrial", summary: "The production company's office: magenta-accented workstations, glass-fronted cabins and an open, bright plan." },
  { slug: "solvay-auditorium", name: "Solvay Auditorium", sector: "Corporate", summary: "A tiered auditorium with warm cove lighting, angled acoustic wall panels and twin presentation screens." },
  { slug: "sfintech", name: "Sfintech", sector: "Corporate", summary: "A corporate office in herringbone timber with a backlit art niche and sculpted ceiling coves." },
  { slug: "ashok-bhatt-office", name: "Ashok Bhatt Office", sector: "Professional", summary: "Design visualisation: a fluted-timber desk set against open display shelving, and a calm sage lounge corner." },
  { slug: "kunal-choksi-office", name: "Kunal Choksi Office", sector: "Corporate", summary: "Design visualisation: a light-oak executive cabin with floating shelves and a soft-grey visitors' nook." },
  { slug: "deep-industries", name: "Deep Industries", sector: "Industrial", summary: "Design visualisation: a split-level industrial office with a walnut-clad core and a compact admin floor." },
];

const m = media as Record<string, { i: number; ratio: number }[]>;

export const projects: Project[] = seeds.map((s) => ({
  ...s,
  images: (m[s.slug] ?? []).map((x) => ({ src: `/media/projects/${s.slug}/${x.i}`, ratio: x.ratio })),
}));

export const featuredProjects = projects.filter((p) => p.featured);
export const sectors = Array.from(new Set(projects.map((p) => p.sector)));
export const getProject = (slug: string) => projects.find((p) => p.slug === slug);
export const displayName = (p: Project) => (p.location ? `${p.name}, ${p.location}` : p.name);
