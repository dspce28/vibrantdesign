"use client";
import dynamic from "next/dynamic";
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { company } from "@/data/site";
import { briefSummary, computeLayout, defaultBrief, moodOf, moods, quantities, snapMark, styles, type Brief, type Mark } from "@/lib/planner";
import PlanSvg from "./PlanSvg";
import SafeSection from "../SafeSection";

const Model3D = dynamic(() => import("./Model3D"), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm text-bone/50">Building the model…</div>,
});

const ease = [0.22, 1, 0.36, 1] as const;

function Num({ value, format = (n: number) => Math.round(n).toLocaleString("en-IN") }: { value: number; format?: (n: number) => string }) {
  const mv = useMotionValue(value);
  const text = useTransform(mv, format);
  useEffect(() => {
    const c = animate(mv, value, { duration: 0.8, ease });
    return () => c.stop();
  }, [mv, value]);
  return <motion.span>{text}</motion.span>;
}

function Stepper({ label, value, set, min = 0, max = 8 }: { label: string; value: number; set: (n: number) => void; min?: number; max?: number }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <span className="text-[15px] text-bone/85">{label}</span>
      <div className="flex items-center gap-1 rounded-full border border-line p-1">
        <button
          type="button"
          aria-label={`Fewer ${label}`}
          onClick={() => set(Math.max(min, value - 1))}
          disabled={value <= min}
          className="grid h-8 w-8 place-items-center rounded-full text-lg transition hover:bg-bone hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-bone"
        >
          −
        </button>
        <span className="w-6 text-center tabular-nums">{value}</span>
        <button
          type="button"
          aria-label={`More ${label}`}
          onClick={() => set(Math.min(max, value + 1))}
          disabled={value >= max}
          className="grid h-8 w-8 place-items-center rounded-full text-lg transition hover:bg-bone hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-bone"
        >
          +
        </button>
      </div>
    </div>
  );
}

function Chip({ on, children, onClick }: { on: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`rounded-full border px-4 py-2 text-[13px] transition-all duration-300 ${on ? "border-bone bg-bone text-ink" : "border-line text-bone/75 hover:border-bone/40"}`}
    >
      {on ? "✓ " : "+ "}
      {children}
    </button>
  );
}

// brief <-> URL hash, so a plan can be shared or revisited
const keys: (keyof Brief)[] = ["seats", "style", "cabins", "meetings", "conference", "restrooms", "reception", "pantry", "training", "server", "wellness", "mood", "plateW", "plateD"];
function encode(b: Brief) {
  // plate sizes go in centimetres so the link never carries a decimal point
  return keys.map((k) => (typeof b[k] === "boolean" ? (b[k] ? 1 : 0) : k === "plateW" || k === "plateD" ? Math.round((b[k] as number) * 100) : b[k])).join(".");
}
function decode(s: string): Brief | null {
  const p = s.split(".");
  if (p.length !== keys.length && p.length !== keys.length - 2) return null;
  const b = { ...defaultBrief } as Record<string, unknown>;
  keys.forEach((k, i) => {
    const d = defaultBrief[k];
    if (p[i] === undefined) return;
    b[k] = typeof d === "boolean" ? p[i] === "1" : typeof d === "number" ? (Number.isFinite(Number(p[i])) ? Number(p[i]) : d) : p[i];
    if (k === "plateW" || k === "plateD") b[k] = (b[k] as number) / 100;
  });
  const r = b as Brief;
  if (!styles.some((x) => x.id === r.style) || !moods.some((m) => m.id === r.mood)) return null;
  return r;
}

const FT = 3.281;
function SpaceInput({ b, onPlate }: { b: Brief; onPlate: (w: number, d: number) => void }) {
  const [mode, setMode] = useState<"auto" | "area" | "dims">(b.plateW ? "dims" : "auto");
  const [area, setArea] = useState(b.plateW ? String(Math.round(b.plateW * b.plateD * 10.764)) : "");
  const [len, setLen] = useState(b.plateW ? String(Math.round(b.plateW * FT)) : "");
  const [wid, setWid] = useState(b.plateD ? String(Math.round(b.plateD * FT)) : "");
  const [err, setErr] = useState("");

  const apply = (m: typeof mode, a = area, l = len, w = wid) => {
    setErr("");
    if (m === "auto") return onPlate(0, 0);
    if (m === "area") {
      const sq = Number(a);
      if (!a) return onPlate(0, 0);
      if (!(sq >= 500 && sq <= 60000)) return setErr("Enter a carpet area between 500 and 60,000 sq ft.");
      const m2 = sq / 10.764;
      const W = Math.sqrt(m2 * 1.5); // assume a 3:2 floor
      return onPlate(+W.toFixed(2), +(m2 / W).toFixed(2));
    }
    const L = Number(l);
    const Wd = Number(w);
    if (!l || !w) return onPlate(0, 0);
    if (!(L >= 20 && Wd >= 20 && L <= 600 && Wd <= 600)) return setErr("Each side should be between 20 and 600 ft.");
    onPlate(+(L / FT).toFixed(2), +(Wd / FT).toFixed(2));
  };
  const field = "w-full rounded-xl border border-line bg-ink px-4 py-3 text-[15px] tabular-nums outline-none transition focus:border-bone/60";

  return (
    <div>
      <p className="eyebrow mb-3">Your space</p>
      <div className="grid grid-cols-3 gap-1 rounded-full border border-line p-1 text-[12px] font-semibold">
        {([
          ["auto", "Not sure yet"],
          ["area", "Area"],
          ["dims", "Dimensions"],
        ] as const).map(([m, label]) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            onClick={() => {
              setMode(m);
              apply(m);
            }}
            className={`rounded-full px-2 py-2 transition-colors ${mode === m ? "bg-bone text-ink" : "text-bone/70 hover:text-bone"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {mode === "area" && (
        <label className="mt-3 block">
          <span className="sr-only">Carpet area in square feet</span>
          <div className="relative">
            <input inputMode="numeric" placeholder="e.g. 4500" value={area} onChange={(e) => { const v = e.target.value.replace(/[^0-9]/g, ""); setArea(v); apply("area", v); }} className={field} />
            <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm text-bone/50">sq ft</span>
          </div>
        </label>
      )}
      {mode === "dims" && (
        <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <input aria-label="Length in feet" inputMode="numeric" placeholder="Length ft" value={len} onChange={(e) => { const v = e.target.value.replace(/[^0-9]/g, ""); setLen(v); apply("dims", area, v, wid); }} className={field} />
          <span className="text-bone/50">×</span>
          <input aria-label="Width in feet" inputMode="numeric" placeholder="Width ft" value={wid} onChange={(e) => { const v = e.target.value.replace(/[^0-9]/g, ""); setWid(v); apply("dims", area, len, v); }} className={field} />
        </div>
      )}
      <p className={`mt-2 text-[12px] leading-snug ${err ? "text-[#e3262c]" : "text-bone/50"}`}>
        {err || (mode === "auto" ? "We'll size the floor to fit your team." : "Use carpet area, not super built-up. Columns and shafts usually take 10–15% more.")}
      </p>
    </div>
  );
}

export default function Planner() {
  const [b, setB] = useState<Brief>(defaultBrief);
  const [view, setView] = useState<"plan" | "3d">("plan");
  const [focus, setFocus] = useState<string | null>(null);
  const [touring, setTouring] = useState(false);
  const [copied, setCopied] = useState(false);
  const [measure, setMeasure] = useState(false);
  const [marks, setMarks] = useState<Mark[]>([]);
  const loaded = useRef(false);
  const [linkKey, setLinkKey] = useState(0);

  const layout = useMemo(() => computeLayout(b), [b]);
  const mood = moodOf(b.mood);
  const qty = useMemo(() => quantities(b, layout), [b, layout]);
  const set = <K extends keyof Brief>(k: K, v: Brief[K]) => setB((o) => ({ ...o, [k]: v }));

  useEffect(() => {
    const m = window.location.hash.match(/plan=([\w.]+)/);
    const d = m && decode(m[1]);
    if (d) {
      setB(d);
      setLinkKey(1); // remount the space input so it shows the linked floor
    }
    loaded.current = true;
  }, []);
  useEffect(() => {
    if (!loaded.current) return;
    history.replaceState(null, "", `#plan=${encode(b)}`);
  }, [b]);

  // guided walkthrough: hop room to room in 3D
  const tourRooms = useMemo(() => {
    const order = ["reception", "conference", "meeting", "principal", "cabin", "lounge", "pantry", "training", "restroom", "wellness"];
    return [...layout.rooms].sort((a, c) => order.indexOf(a.kind) - order.indexOf(c.kind)).filter((r, i, a) => a.findIndex((x) => x.kind === r.kind) === i);
  }, [layout]);
  useEffect(() => {
    if (!touring) return;
    let i = 0;
    setView("3d");
    setFocus(tourRooms[0]?.id ?? null);
    const t = setInterval(() => {
      i++;
      if (i >= tourRooms.length) {
        setTouring(false);
        setFocus(null);
        return;
      }
      setFocus(tourRooms[i].id);
    }, 3400);
    return () => clearInterval(t);
  }, [touring, tourRooms]);

  const addMark = (p: Mark) => setMarks((m) => [...m, snapMark(p, layout)]);
  // a new plan makes old measurements meaningless
  const [marksFor, setMarksFor] = useState(layout);
  if (marksFor !== layout) {
    setMarksFor(layout);
    setMarks([]);
  }

  const wa = `https://wa.me/${company.contact.whatsapp}?text=${encodeURIComponent(briefSummary(b, layout))}`;
  const focusRoom = layout.rooms.find((r) => r.id === focus);

  return (
    <div className="grid gap-8 lg:grid-cols-[380px_1fr] xl:grid-cols-[420px_1fr]">
      {/* ---------- controls */}
      <div className="order-2 lg:order-1">
        <div className="space-y-8 rounded-[28px] border border-line bg-ink-2/60 p-6 sm:p-8">
          <SpaceInput key={linkKey} b={b} onPlate={(w, d) => setB((o) => ({ ...o, plateW: w, plateD: d }))} />

          <div>
            <div className="mb-3 flex items-baseline justify-between">
              <label htmlFor="seats" className="eyebrow">
                Team size
              </label>
              <span className="display text-4xl tabular-nums">{b.seats}</span>
            </div>
            <input
              id="seats"
              type="range"
              min={8}
              max={300}
              step={2}
              value={b.seats}
              onChange={(e) => set("seats", Number(e.target.value))}
              className="planner-range w-full"
              style={{ ["--p" as string]: `${((b.seats - 8) / 292) * 100}%` }}
            />
            <div className="mt-2 flex justify-between text-[11px] uppercase tracking-[0.2em] text-bone/45">
              <span>8</span>
              <span>workstations</span>
              <span>300</span>
            </div>
          </div>

          <div className="divide-y divide-line">
            <Stepper label="Cabins" value={b.cabins} set={(n) => set("cabins", n)} max={10} />
            <Stepper label="Meeting rooms" value={b.meetings} set={(n) => set("meetings", n)} max={6} />
            <Stepper label="Restrooms" value={b.restrooms} set={(n) => set("restrooms", n)} max={10} />
            <Stepper label="Conference rooms" value={b.conference} set={(n) => set("conference", n)} max={3} />
          </div>

          <div>
            <p className="eyebrow mb-3">Also include</p>
            <div className="flex flex-wrap gap-2">
              <Chip on={b.reception} onClick={() => set("reception", !b.reception)}>
                Reception
              </Chip>
              <Chip on={b.pantry} onClick={() => set("pantry", !b.pantry)}>
                Pantry
              </Chip>
              <Chip on={b.training} onClick={() => set("training", !b.training)}>
                Training
              </Chip>
              <Chip on={b.server} onClick={() => set("server", !b.server)}>
                Server
              </Chip>
              <Chip on={b.wellness} onClick={() => set("wellness", !b.wellness)}>
                Wellness
              </Chip>
            </div>
          </div>

        </div>
      </div>

      {/* ---------- stage */}
      <div className="order-1 min-w-0 lg:order-2">
        <div className="relative overflow-hidden rounded-[28px] border border-line bg-[#efe8dd]">
          <div className="absolute inset-x-0 top-0 z-10 flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
            <div className="flex rounded-full bg-[#1a1320]/90 p-1 text-[12px] font-semibold uppercase tracking-[0.16em] text-[#f3eee6] backdrop-blur">
              {(["plan", "3d"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => {
                    setTouring(false);
                    setView(v);
                  }}
                  className={`relative rounded-full px-4 py-2 transition-colors ${view === v ? "text-[#1a1320]" : "text-[#f3eee6]/70 hover:text-[#f3eee6]"}`}
                >
                  {view === v && <motion.span layoutId="planner-tab" className="absolute inset-0 rounded-full bg-[#f3eee6]" transition={{ duration: 0.5, ease }} />}
                  <span className="relative">{v === "plan" ? "Floor plan" : "3D model"}</span>
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
            {measure && marks.length > 0 && (
              <button
                type="button"
                onClick={() => setMarks([])}
                className="rounded-full bg-[#f3eee6]/90 px-4 py-2.5 text-[12px] font-semibold uppercase tracking-[0.16em] text-[#1a1320] backdrop-blur"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              aria-pressed={measure}
              onClick={() => {
                setTouring(false);
                setFocus(null);
                setMeasure((m) => !m);
              }}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-[12px] font-semibold uppercase tracking-[0.16em] backdrop-blur transition-colors ${measure ? "bg-[#e6007e] text-white" : "bg-[#1a1320]/90 text-[#f3eee6]"}`}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
                <rect x="1" y="5" width="14" height="6" rx="1" stroke="currentColor" />
                <path d="M4 5v2.5M7 5v3.5M10 5v2.5M13 5v3.5" stroke="currentColor" />
              </svg>
              {measure ? "Done" : "Measure"}
            </button>
            <button
              type="button"
              onClick={() => (setMeasure(false), setTouring((t) => !t))}
              className="group inline-flex items-center gap-2 rounded-full bg-[#1a1320]/90 px-4 py-2.5 text-[12px] font-semibold uppercase tracking-[0.16em] text-[#f3eee6] backdrop-blur"
            >
              <span className="relative grid h-5 w-5 place-items-center rounded-full spectrum-line">
                {touring ? <span className="h-2 w-2 bg-white" /> : <span className="ml-0.5 h-0 w-0 border-y-[5px] border-l-[8px] border-y-transparent border-l-white" />}
              </span>
              {touring ? "Stop tour" : "Play walkthrough"}
            </button>
            </div>
          </div>

          <div className="relative h-[62svh] min-h-[420px] lg:h-[calc(100svh-180px)] lg:max-h-[760px]">
            <AnimatePresence mode="wait" initial={false}>
              {view === "plan" ? (
                <motion.div key="plan" className="absolute inset-0 px-3 pb-16 pt-20 sm:px-8" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.02 }} transition={{ duration: 0.5, ease }}>
                  <PlanSvg
                    layout={layout}
                    mood={mood}
                    show={{ rooms: true, labels: true, furniture: 1, color: true, dims: true }}
                    highlight={focus}
                    onRoomClick={
                      measure
                        ? undefined
                        : (id) => {
                            setFocus(id);
                            setView("3d");
                          }
                    }
                    marks={marks}
                    onMeasure={measure ? addMark : undefined}
                    className="h-full w-full"
                  />
                </motion.div>
              ) : (
                <motion.div key="3d" className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }}>
                  <SafeSection fallback={<p className="flex h-full w-full items-center justify-center p-6 text-center text-sm opacity-70">The 3D view could not start in this browser. Turning on graphics acceleration in the browser settings usually fixes it.</p>}>
                    <Model3D layout={layout} mood={mood} focus={focus} onFocus={(id) => (setTouring(false), setFocus(id))} marks={marks} onMeasure={measure ? addMark : undefined} className="h-full w-full" />
                  </SafeSection>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-3 p-4 text-[#1a1320] sm:p-5">
            <span className="rounded-full bg-[#f3eee6]/90 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] backdrop-blur">Concept · illustrative</span>
            <AnimatePresence mode="wait">
              <motion.span
                key={measure ? "measure" : (focusRoom?.id ?? "hint")}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="hidden rounded-full bg-[#f3eee6]/90 px-3 py-1.5 text-[11px] backdrop-blur sm:block"
              >
                {measure ? (
                  <>
                    <b>Measuring</b> · tap two points · snaps to corners and walls{layout.fixed ? "" : " · concept sizes"}
                  </>
                ) : focusRoom ? (
                  <>
                    Viewing <b>{focusRoom.label}</b> · {focusRoom.w.toFixed(1)} × {focusRoom.d.toFixed(1)} m
                  </>
                ) : view === "plan" ? (
                  "Tap any room to step inside"
                ) : (
                  "Drag to orbit · scroll to zoom · tap a room"
                )}
              </motion.span>
            </AnimatePresence>
          </div>
        </div>

        {/* ---------- summary */}
        <div className="mt-6 grid gap-px overflow-hidden rounded-[28px] border border-line bg-line sm:grid-cols-3">
          {[
            layout.fixed
              ? { k: "Your space", v: <Num value={layout.sqft} />, u: "sq ft" }
              : { k: "Carpet area, approx.", v: <Num value={layout.sqft} />, u: "sq ft" },
            layout.fixed
              ? { k: "Fits up to", v: <Num value={layout.capacity} />, u: "seats" }
              : { k: "Area per seat", v: <Num value={layout.sqftPerSeat} />, u: "sq ft" },
            { k: "Plate", v: <><Num value={layout.W * 3.281} /> × <Num value={layout.D * 3.281} /></>, u: "ft" },
          ].map((s) => (
            <div key={s.k} className="bg-ink p-6">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-bone/55">{s.k}</p>
              <p className="display mt-2 text-4xl tabular-nums sm:text-5xl">
                {s.v} <span className="text-base text-bone/55">{s.u}</span>
              </p>
            </div>
          ))}
        </div>

        {layout.fixed && (
          <div className={`mt-4 rounded-2xl border px-5 py-4 text-[15px] ${b.seats > layout.capacity ? "border-[#e3262c]/40 bg-[#e3262c]/[0.06]" : "border-line"}`}>
            {b.seats > layout.capacity ? (
              <>
                <b>{b.seats - layout.capacity} seats short.</b> With these rooms your space holds about {layout.capacity} workstations. Drop a cabin or meeting
                room, or talk to us — a real survey often finds space a rectangle can&apos;t.
              </>
            ) : (
              <>
                <b>It fits.</b> {b.seats} workstations plus your rooms, with room for about {layout.capacity - b.seats} more desks as you grow.
              </>
            )}
          </div>
        )}

        <div className="mt-6">
          <div className="rounded-[28px] border border-line p-6">
            <p className="eyebrow mb-4">What goes into it</p>
            <ul className="divide-y divide-line">
              {qty.map((q) => (
                <li key={q.item} className="flex items-baseline justify-between gap-4 py-2.5 text-[15px]">
                  <span className="text-bone/80">{q.item}</span>
                  <span className="tabular-nums font-semibold">{q.qty}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* ---------- CTA */}
        <div className="theme-dark relative mt-6 overflow-hidden rounded-[28px] bg-ink p-8 sm:p-10">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full opacity-40 blur-3xl spectrum-line" aria-hidden />
          <p className="eyebrow mb-4">Next step</p>
          <h2 className="display max-w-xl text-4xl sm:text-5xl">
            Turn this concept into <span className="italic spectrum-text">your</span> office.
          </h2>
          <p className="mt-4 max-w-lg text-bone/75">
            Send this plan to our design team. We&apos;ll visit your site, measure it, and come back with a real layout, a 3D of every area and a detailed
            estimate — free.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href={wa}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-3 rounded-full bg-[#25D366] px-7 py-4 text-[13px] font-semibold uppercase tracking-[0.18em] text-[#0b2e17] transition hover:brightness-110"
            >
              Send plan on WhatsApp →
            </a>
            <a
              href={company.contact.calendly}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-3 rounded-full border border-line px-7 py-4 text-[13px] font-semibold uppercase tracking-[0.18em] transition hover:border-bone/50"
            >
              Book a site visit
            </a>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(window.location.href);
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              }}
              className="inline-flex items-center gap-3 rounded-full px-5 py-4 text-[13px] font-semibold uppercase tracking-[0.18em] text-bone/70 transition hover:text-bone"
            >
              {copied ? "Link copied ✓" : "Copy link to this plan"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
