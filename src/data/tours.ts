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
];

export const film = {
  title: "Veolia — the office film",
  src720: "/media/film/veolia-720.mp4",
  src1080: "/media/film/veolia-1080.mp4",
  poster: "/media/film/veolia-poster.webp",
};
