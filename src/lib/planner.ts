/**
 * Office layout engine for "Plan your office".
 *
 * Turns a brief (seats, work style, rooms, mood) into a concept floor plate:
 * a top band of enclosed rooms, an open workstation field, and a bottom band
 * of shared spaces. Zoning follows common Vastu guidance with north at the
 * top of the plan: entrance/reception north-east, conference north-west,
 * principal's cabin south-west, pantry south-east.
 *
 * Units are metres. This is a concept for conversation, not a measured plan.
 */

export type WorkStyle = "focus" | "balanced" | "collab";
export type MoodId = "walnut" | "gallery" | "biophilic" | "bold";

export type Brief = {
  seats: number;
  style: WorkStyle;
  cabins: number;
  meetings: number;
  conference: number;
  restrooms: number;
  reception: boolean;
  pantry: boolean;
  training: boolean;
  server: boolean;
  wellness: boolean;
  mood: MoodId;
  /** Optional fixed floor plate in metres (0 = let the planner size it). */
  plateW: number;
  plateD: number;
};

export type RoomKind =
  | "reception"
  | "conference"
  | "meeting"
  | "cabin"
  | "principal"
  | "booth"
  | "server"
  | "lounge"
  | "pantry"
  | "training"
  | "wellness"
  | "quiet"
  | "restroom";

export type Room = { id: string; kind: RoomKind; label: string; x: number; y: number; w: number; d: number; glass: boolean; door: "top" | "bottom" };
export type Desk = { x: number; y: number; flip: boolean };

export type Layout = {
  W: number;
  D: number;
  rooms: Room[];
  desks: Desk[];
  work: { x: number; y: number; w: number; d: number };
  sqft: number;
  sqftPerSeat: number;
  /** Seats the plate can hold, and whether the plate was given by the visitor. */
  capacity: number;
  /** Unused workstation area on a visitor's floor, kept for growth. */
  spare: { x: number; y: number; w: number; d: number; seats: number } | null;
  fixed: boolean;
};

export const defaultBrief: Brief = {
  seats: 40,
  style: "balanced",
  cabins: 3,
  meetings: 2,
  conference: 1,
  restrooms: 2,
  reception: true,
  pantry: true,
  training: false,
  server: true,
  wellness: false,
  mood: "biophilic",
  plateW: 0,
  plateD: 0,
};

export const styles: { id: WorkStyle; label: string; note: string }[] = [
  { id: "focus", label: "Focus", note: "Heads-down teams, more desks" },
  { id: "balanced", label: "Balanced", note: "Desks plus breakout" },
  { id: "collab", label: "Collaborative", note: "Lounges and team tables" },
];

export type Mood = {
  id: MoodId;
  name: string;
  line: string;
  floor: string;
  wall: string;
  desk: string;
  fabric: string;
  accent: string;
  plant: string;
  materials: { name: string; color: string }[];
};

export const moods: Mood[] = [
  {
    id: "walnut",
    name: "Warm Walnut",
    line: "Walnut veneer, brass and soft wool — quiet, expensive, timeless.",
    floor: "#9b7350",
    wall: "#efe6d8",
    desk: "#5b3a26",
    fabric: "#b4532a",
    accent: "#c9a27a",
    plant: "#4f6b4a",
    materials: [
      { name: "Walnut veneer", color: "#5b3a26" },
      { name: "Brushed brass", color: "#c9a27a" },
      { name: "Terracotta wool", color: "#b4532a" },
      { name: "Limewash plaster", color: "#efe6d8" },
    ],
  },
  {
    id: "gallery",
    name: "Gallery White",
    line: "Microcement, white oak and black steel — calm and architectural.",
    floor: "#cfc9c0",
    wall: "#f7f5f1",
    desk: "#f2efe9",
    fabric: "#2b2b2e",
    accent: "#1a1320",
    plant: "#5c7a55",
    materials: [
      { name: "Microcement", color: "#cfc9c0" },
      { name: "White oak", color: "#e3d3b8" },
      { name: "Black steel", color: "#2b2b2e" },
      { name: "Gallery white", color: "#f7f5f1" },
    ],
  },
  {
    id: "biophilic",
    name: "Biophilic",
    line: "Oak, cane, moss walls and daylight — fresh, healthy, alive.",
    floor: "#b8956a",
    wall: "#e9eee5",
    desk: "#d8c3a5",
    fabric: "#4f6b4a",
    accent: "#2e9b3a",
    plant: "#3f7a3a",
    materials: [
      { name: "Natural oak", color: "#b8956a" },
      { name: "Moss wall", color: "#4f6b4a" },
      { name: "Rattan cane", color: "#d8c3a5" },
      { name: "Sage paint", color: "#c9d3bf" },
    ],
  },
  {
    id: "bold",
    name: "Brand Bold",
    line: "Graphite floors, gallery walls and your brand colours in light.",
    floor: "#46434a",
    wall: "#f1ede6",
    desk: "#e8e2d8",
    fabric: "#e6007e",
    accent: "#1ea5df",
    plant: "#2e9b3a",
    materials: [
      { name: "Graphite vinyl", color: "#46434a" },
      { name: "Magenta felt", color: "#e6007e" },
      { name: "Cyan acoustic", color: "#1ea5df" },
      { name: "Warm white", color: "#f1ede6" },
    ],
  },
];

export const moodOf = (id: MoodId) => moods.find((m) => m.id === id) ?? moods[0];

const TOP = 3.6; // depth of the enclosed-room band
const BOTTOM = 4.2; // depth of the shared-space band
const PITCH = 1.2; // workstation width
const DOUBLE = 4.0; // two facing desk rows + aisle
const SIDE = 1.5; // side corridors

const rnd = (n: number) => Math.round(n * 10) / 10;

export function computeLayout(b: Brief): Layout {
  const seats = Math.max(4, Math.min(300, Math.round(b.seats)));

  // Fixed by Vastu: conference + meetings north (top), reception north-east, principal south-west, pantry south-east.
  // Cabins and the server room go to whichever band is shorter, keeping the plate compact.
  type Spec = { kind: RoomKind; label: string; w: number; glass?: boolean; d?: number };
  const north: Spec[] = [];
  for (let i = 0; i < b.conference; i++) north.push({ kind: "conference", label: b.conference > 1 ? `Conference ${i + 1}` : "Conference", w: 6.2, glass: true });
  for (let i = 0; i < b.meetings; i++) north.push({ kind: "meeting", label: `Meeting ${i + 1}`, w: 3.4, glass: true });
  const reception: Spec | null = b.reception ? { kind: "reception", label: "Reception", w: Math.min(8, 4.6 + seats * 0.025) } : null;

  const southWest: Spec[] = b.cabins > 0 ? [{ kind: "principal", label: "Director", w: 4.2 }] : [];
  const southEast: Spec[] = [];
  if (b.training) southEast.push({ kind: "training", label: "Training", w: 6.8 });
  if (b.wellness) southEast.push({ kind: "wellness", label: "Wellness", w: 2.6 });
  if (b.pantry) southEast.push({ kind: "pantry", label: "Pantry", w: Math.min(9, 3.6 + seats * 0.05) });
  // Restrooms and wash area on the west side of the south band (common Vastu guidance: west / north-west)
  // one block: a WC per restroom plus a shared wash counter
  if (b.restrooms > 0) southWest.push({ kind: "restroom", label: "Restrooms", w: 1.7 + b.restrooms * 1.1 });

  const flexible: Spec[] = [];
  for (let i = 0; i < Math.max(0, b.cabins - 1); i++) flexible.push({ kind: "cabin", label: `Cabin ${i + 1}`, w: 2.7 });
  if (b.server) flexible.push({ kind: "server", label: "Server", w: 2.2 });
  const w = (s: Spec[]) => s.reduce((a, r) => a + r.w, 0);
  const northExtra: Spec[] = [];
  const southExtra: Spec[] = [];
  for (const r of flexible) {
    const n = w(north) + w(northExtra) + (reception?.w ?? 0);
    const so = w(southWest) + w(southExtra) + w(southEast);
    (n <= so ? northExtra : southExtra).push(r);
  }
  const top: Spec[] = [...north, ...northExtra, ...(reception ? [reception] : [])];
  const bottom: Spec[] = [...southWest, ...southExtra, ...southEast];

  const sum = (s: Spec[]) => s.reduce((a, r) => a + r.w, 0);
  const deskCols = (W: number) => {
    let c = 0;
    while (SIDE + (c + 1) * PITCH + Math.floor(c / 6) * 1.0 <= W - SIDE) c++;
    return Math.max(1, c);
  };
  const depthFor = (W: number) => {
    const perDouble = deskCols(W) * 2;
    const rows = Math.ceil(seats / perDouble);
    return { rows, mid: rows * DOUBLE + 0.6 };
  };

  const fixed = b.plateW > 0 && b.plateD > 0;
  let W: number, D: number, rows: number, mid: number;
  let pitchY = DOUBLE;
  let capacity = seats;
  if (fixed) {
    // Visitor's own plate: long side runs east-west. Rooms squeeze to fit; desks fill what is left.
    W = Math.max(b.plateW, b.plateD);
    D = Math.min(b.plateW, b.plateD);
    for (const band of [top, bottom]) {
      // squeeze rooms to fit, or let them grow (up to 40%) into spare width
      const k = Math.min(W / sum(band), 1.4);
      band.forEach((r) => { if (!(k > 1 && r.kind === "restroom")) r.w *= k; });
    }
    mid = Math.max(0, D - TOP - BOTTOM);
    // tighter benching rows (3.4 m min) on a fixed floor, spread to use the depth
    rows = Math.max(0, Math.floor((mid - 0.6) / 3.4));
    if (rows > 0) pitchY = Math.min(DOUBLE, (mid - 0.6) / rows);
    capacity = rows * deskCols(W) * 2;
  } else {
    W = Math.max(sum(top), sum(bottom), 10);
    ({ rows, mid } = depthFor(W));
    D = TOP + mid + BOTTOM;
    while (D / W > 0.85) {
      W += PITCH;
      ({ rows, mid } = depthFor(W));
      D = TOP + mid + BOTTOM;
    }
  }

  // leftover band width stays open floor: only rooms the visitor chose are drawn

  const rooms: Room[] = [];
  let x = 0;
  top.forEach((r, i) => {
    rooms.push({ id: `t${i}`, kind: r.kind, label: r.label, x: rnd(x), y: 0, w: rnd(r.w), d: TOP, glass: !!r.glass, door: "bottom" });
    x += r.w;
  });
  x = 0;
  bottom.forEach((r, i) => {
    const d = r.d ?? BOTTOM;
    rooms.push({ id: `b${i}`, kind: r.kind, label: r.label, x: rnd(x), y: rnd(D - d), w: rnd(r.w), d, glass: !!r.glass, door: "top" });
    x += r.w;
  });

  // ---- workstation field, benching in clusters of six
  const desks: Desk[] = [];
  const cols = deskCols(W);
  const rowsUse = fixed ? Math.min(rows, Math.ceil(seats / Math.max(1, cols * 2))) : rows;
  // balance a partial team across the rows instead of leaving a ragged last row
  const rowsNeed = Math.max(1, Math.min(rowsUse, Math.ceil(seats / Math.max(1, cols * 2))));
  const colsUse = Math.min(cols, Math.ceil(seats / (2 * rowsNeed)));
  const usedW = colsUse * PITCH + Math.floor((colsUse - 1) / 6) * 1.0;
  const x0 = (W - usedW) / 2;
  // on a roomy fixed floor, keep the team together and leave the rest as an expansion zone
  let placed = 0;
  for (let r = 0; r < rowsUse && placed < seats; r++) {
    const y = TOP + 0.6 + r * pitchY + 0.8;
    for (let c = 0; c < colsUse && placed < seats; c++) {
      const dx = x0 + c * PITCH + Math.floor(c / 6) * 1.0;
      desks.push({ x: rnd(dx), y: rnd(y), flip: false });
      placed++;
      if (placed < seats) {
        desks.push({ x: rnd(dx), y: rnd(y + 0.75), flip: true });
        placed++;
      }
    }
  }

  let spare: Layout["spare"] = null;
  if (fixed && rowsUse < rows) {
    const y = TOP + 0.6 + rowsUse * pitchY + 0.2;
    spare = { x: SIDE, y: rnd(y), w: rnd(W - SIDE * 2), d: rnd(TOP + mid - 0.4 - y), seats: capacity - Math.min(seats, rowsUse * cols * 2) };
  }
  const sqft = fixed ? Math.round(W * D * 10.764) : Math.round((W * D * 10.764) / 50) * 50;
  return { W: rnd(W), D: rnd(D), rooms, desks, work: { x: 0, y: TOP, w: W, d: mid }, sqft, sqftPerSeat: Math.round(sqft / Math.max(1, desks.length)), capacity, fixed, spare };
}

/** Bill-of-quantities style counts, used by the process story and the summary. No prices. */
export function quantities(b: Brief, l: Layout) {
  const glassRun = l.rooms.filter((r) => r.glass).reduce((a, r) => a + r.w * 2 + r.d, 0);
  return [
    { item: "Workstations with task chairs", qty: `${l.desks.length}` },
    { item: "Enclosed rooms", qty: `${l.rooms.filter((r) => !["lounge", "quiet"].includes(r.kind)).length}` },
    { item: "Glass partition", qty: `${Math.round(glassRun)} rm` },
    { item: "Acoustic false ceiling", qty: `${Math.round(l.W * l.D)} m²` },
    { item: "Linear & ambient light points", qty: `${Math.round((l.W * l.D) / 6)}` },
    { item: "Data & power points", qty: `${l.desks.length * 2 + 12}` },
  ];
}

export const roomTone: Record<RoomKind, number> = {
  reception: 0.55,
  conference: 0.35,
  meeting: 0.3,
  cabin: 0.25,
  principal: 0.45,
  booth: 0.2,
  server: 0.15,
  lounge: 0.5,
  pantry: 0.4,
  training: 0.3,
  wellness: 0.35,
  quiet: 0.2,
  restroom: 0.15,
};

export function briefSummary(b: Brief, l: Layout) {
  const m = moodOf(b.mood);
  const parts = [
    b.plateW ? `My space: about ${l.sqft.toLocaleString("en-IN")} sq ft (${(b.plateW * 3.281).toFixed(0)} × ${(b.plateD * 3.281).toFixed(0)} ft)` : "",
    `${b.seats} workstations`,
    b.cabins ? `${b.cabins} cabin${b.cabins > 1 ? "s" : ""}` : "",
    b.meetings ? `${b.meetings} meeting room${b.meetings > 1 ? "s" : ""}` : "",
    b.conference ? `${b.conference} conference room${b.conference > 1 ? "s" : ""}` : "",
    b.restrooms ? `${b.restrooms} restroom${b.restrooms > 1 ? "s" : ""} with wash area` : "",
    b.reception ? "reception" : "",
    b.pantry ? "pantry" : "",
    b.training ? "training room" : "",
    b.server ? "server room" : "",
    b.wellness ? "wellness room" : "",
  ].filter(Boolean);
  return `Hello Vibrant Designs, I planned an office on your website:\n• ${parts.join("\n• ")}\n• Mood: ${m.name}\n• ${l.fixed ? `Concept fits about ${l.capacity} workstations` : `Concept area: about ${l.sqft.toLocaleString("en-IN")} sq ft`}\nPlease help me plan it properly.`;
}

/* ---------- measuring tape ---------- */

/** A point on the plan, in metres (x east, y south). */
export type Mark = { x: number; y: number };

/** Snap a tapped point to the nearest room corner, else to a wall line, else to 5 cm. */
export function snapMark(p: Mark, l: Layout): Mark {
  const xs = [0, l.W];
  const ys = [0, l.D];
  for (const r of l.rooms) {
    xs.push(r.x, r.x + r.w);
    ys.push(r.y, r.y + r.d);
  }
  let best: Mark | null = null;
  let bd = 0.45;
  for (const x of xs)
    for (const y of ys) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bd) (bd = d), (best = { x, y });
    }
  if (best) return best;
  const near = (v: number, list: number[]) => {
    const n = list.reduce((a, c) => (Math.abs(c - v) < Math.abs(a - v) ? c : a), Infinity);
    return Math.abs(n - v) < 0.3 ? n : Math.round(v * 20) / 20;
  };
  return { x: Math.min(l.W, Math.max(0, near(p.x, xs))), y: Math.min(l.D, Math.max(0, near(p.y, ys))) };
}

/** "4.25 m · 13′ 11″" */
export function fmtLen(m: number) {
  const totalIn = Math.round(m * 39.3701);
  return `${m.toFixed(2)} m · ${Math.floor(totalIn / 12)}′ ${totalIn % 12}″`;
}
