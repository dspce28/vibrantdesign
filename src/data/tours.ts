// 360° tours hosted on Kuula and the studio film. Titles are as published on Kuula.
// CONFIRM: which tours are photographed sites and which are pre-build renders,
// and the client/location for each, before calling any of them "completed".
export type Tour = { slug: string; title: string; kind: string; kuula: string };

const q = "logo=0&info=0&fs=1&vr=1&sd=1&thumbs=1&autorotate=0.2&initload=0";
export const tours: Tour[] = [
  { slug: "veolia", title: "Veolia, Hyderabad", kind: "Corporate office", kuula: `https://kuula.co/share/Ld51V/collection/7Tjhy?${q}` },
  { slug: "veolia-office", title: "Veolia — office area", kind: "Corporate office", kuula: `https://kuula.co/share/collection/711LY?${q}` },
  { slug: "toyota", title: "Toyota — office area", kind: "Corporate office", kuula: `https://kuula.co/share/collection/7HMqG?${q}` },
  { slug: "misam-kalyani", title: "Misam Kalyani office", kind: "Corporate office", kuula: `https://kuula.co/share/collection/7dMk0?${q}` },
  { slug: "venetian-villa", title: "Venetian Villa", kind: "Residence", kuula: `https://kuula.co/share/collection/7T2C5?${q}` },
  { slug: "toyota-full", title: "Toyota — reception and offices", kind: "Corporate office", kuula: `https://kuula.co/share/collection/7Hc6W?${q}` },
  { slug: "sodexo", title: "Sodexo", kind: "Corporate office", kuula: `https://kuula.co/share/collection/7bXWw?${q}` },
  { slug: "sodexo-gurgaon", title: "Sodexo, Gurgaon", kind: "Corporate office", kuula: `https://kuula.co/share/collection/71HVb?${q}` },
  { slug: "zomato", title: "Zomato office", kind: "IT office", kuula: `https://kuula.co/share/collection/7ZyTV?${q}` },
  { slug: "green-brothers", title: "Green Brothers International", kind: "Corporate office", kuula: `https://kuula.co/share/collection/7HC3N?${q}` },
  { slug: "plus-fitness-borivali", title: "Plus Fitness, Borivali", kind: "Gym", kuula: `https://kuula.co/share/collection/7165w?${q}` },
  { slug: "plus-fitness-seawoods", title: "Plus Fitness, Seawoods", kind: "Gym", kuula: `https://kuula.co/share/collection/7Zwwx?${q}` },
  { slug: "plus-fitness-andheri", title: "Plus Fitness, Andheri", kind: "Gym", kuula: `https://kuula.co/share/collection/7ZPnP?${q}` },
  // CONFIRM: project names below are from the studio's link sheet; Kuula titles them by client first name.
  { slug: "rajyash-regus", title: "Rajyash Regus", kind: "Residence", kuula: `https://kuula.co/share/collection/7bcpl?${q}` },
  { slug: "anantara-abode", title: "Anantara Abode", kind: "Residence", kuula: `https://kuula.co/share/collection/7bCCj?${q}` },
  { slug: "akshar-iland", title: "Akshar Iland", kind: "Residence", kuula: `https://kuula.co/share/collection/7b8sR?${q}` },
];

export const film = {
  title: "Veolia — the office film",
  src720: "/media/film/veolia-720.mp4",
  src1080: "/media/film/veolia-1080.mp4",
  poster: "/media/film/veolia-poster.webp",
};

// Walkthrough films on the studio's YouTube channel, plus one self-hosted clip.
// `yt` is the YouTube video id; `file` is a path under /public for self-hosted clips.
// `project` links a film to its page under /project/<slug>/.
export type FilmGroup = "Commercial" | "Industrial" | "Residential";
export type Clip = {
  id: string;
  title: string;
  kind: string;
  group: FilmGroup;
  yt?: string;
  file?: string;
  vertical?: boolean;
  project?: string;
};

const c = (yt: string, title: string, kind: string, group: FilmGroup, extra: Partial<Clip> = {}): Clip => ({ id: yt, yt, title, kind, group, ...extra });

export const clips: Clip[] = [
  c("WFOFpZ2E3fw", "Veolia, Hyderabad", "15,000 sq ft office · built in 75 days", "Commercial"),
  c("5SLobEeOtq0", "Veolia, GIFT City", "6,000 sq ft office", "Commercial", { vertical: true, project: "veolia-gandhinagar" }),
  c("RNGT8bOU9iA", "Zomato, Ahmedabad", "IT office", "Commercial", { project: "zomato-ahmedabad" }),
  c("0Pls3ENSMJE", "Sodexo, Noida", "Co-working office", "Commercial", { project: "sodexo-noida" }),
  c("aqLcB6CE9vw", "Sodexo, Gurgaon", "Co-working office", "Commercial", { project: "sodexo-gurgaon" }),
  c("RM9snysMc3w", "Sodexo, Ahmedabad", "Corporate office", "Commercial", { project: "sodexo-ahmedabad" }),
  c("TiXEj6psbdI", "Capital House", "Corporate office", "Commercial", { project: "capital-house" }),
  c("4779jElhd7k", "NS Office", "Corporate office", "Commercial", { project: "ns-office" }),
  c("DnEWtIcIjPE", "Swati Trinity", "Pharma office", "Commercial", { project: "swati-trinity" }),
  c("EIayrZQofa4", "Digital Infratech", "IT office", "Commercial", { project: "digital-infratech" }),
  c("gxGDW-GzaYw", "Cloud 24x7", "IT office", "Commercial", { project: "cloud-24x7" }),
  c("0S504LRbmTQ", "M'ideaHub", "IT office", "Commercial", { project: "mideahub-design-private-limited" }),
  c("LnhgSVr1uRM", "Sneh Desai", "Office and studio", "Commercial", { project: "sneh-desai" }),
  c("oe7WdHysMVs", "CA Mevada & Co.", "Chartered accountants' office", "Commercial", { project: "ca-mevada" }),
  c("6u-ELijlceE", "Elite Chambers — Parimal Parmar office", "Advocate's office", "Commercial", { project: "elite-lex-chambers" }),
  c("TjeU0Ea48yk", "Nyay Murti office", "Advocate's office", "Commercial"),
  c("4G0eilAk3Vo", "DK Tours & Travel, Sankalp", "665 sq ft office", "Commercial", { vertical: true }),
  c("uNDCPvjmvNI", "Bakul Thakkar office", "1,600 sq ft office", "Commercial", { vertical: true, project: "bakul-thakkar-office" }),
  c("dCxQUt4mqdg", "Pragnesh Bhai's office", "Corporate office", "Commercial", { vertical: true }),
  c("DsU_9GIM95o", "RML Hospital", "Hospital", "Commercial", { project: "rml-hospital" }),
  c("QGvs1QzoTk8", "Digital Sandip Academy", "Training academy", "Commercial", { project: "digital-sandip-academy" }),
  c("9Hc4S4-oRKA", "Our own studio, Ahmedabad", "Design studio", "Commercial", { project: "vibrant-designs-studio" }),
  c("Iy0EMQCye4g", "VeeGlow factory", "Factory, turnkey", "Industrial", { project: "veeglow-industries-pvt-ltd" }),
  { id: "pathik-patel-factory", title: "Pathik Patel Factory", kind: "Factory shed, site walk", group: "Industrial", file: "/media/films/pathik-patel-factory-720.mp4", vertical: true, project: "pathik-patel-factory" },
  c("NNYqrH0rcCU", "Mr. Jayesh Jain's bungalow", "Luxury bungalow", "Residential"),
  c("IYYHdsnFe6g", "Mukesh Chaudhary bungalow", "1,365 sq ft elevated bungalow", "Residential"),
  c("9ngFhBHQvJc", "Mr. Vivek's bungalow, Gandhidham", "Bungalow", "Residential"),
  c("njxq1modNsM", "Mr. Mahesh Ahir's bungalow, Gandhidham", "Bungalow", "Residential"),
  c("4spsWdusG10", "Mr. Mehul Ahir's bungalow, Gandhidham", "Bungalow", "Residential"),
  c("5w2sFeeuuLQ", "Mr. Haresh Rajput's bungalow, Gandhidham", "Bungalow", "Residential"),
  c("wXvRdB6SrUA", "3 BHK apartment, Ahmedabad", "Apartment", "Residential"),
  c("n4IkWU1cV8w", "3 BHK converted to 2 BHK", "Apartment", "Residential"),
  c("wYAPVNnGTUQ", "Luxury farmhouse, Ahmedabad", "Farmhouse", "Residential", { vertical: true }),
  c("UcOeUzpHiZs", "NS Penthouse", "Penthouse · 3D views", "Residential"),
];

export const clipForProject = (slug: string) => clips.find((x) => x.project === slug);
