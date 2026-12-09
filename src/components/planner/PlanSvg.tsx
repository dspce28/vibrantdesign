"use client";
import { motion } from "motion/react";
import { fmtLen, type Layout, type Mark, type Mood, type Room } from "@/lib/planner";
import { useRef } from "react";

/**
 * Architectural floor plan drawn from a Layout (units: metres, north up).
 * Used live by the planner and, stage by stage, by the process story.
 */

export type PlanShow = {
  dims?: boolean;
  rooms?: boolean;
  labels?: boolean;
  furniture?: number; // 0..1 fraction of furniture drawn
  vastu?: boolean;
  color?: boolean;
  dashed?: boolean;
};

const INK = "#1a1320";
const ease = [0.22, 1, 0.36, 1] as const;
const T = { duration: 0.7, ease };

function roomFill(r: Room, m: Mood, color: boolean) {
  if (!color) return "transparent";
  switch (r.kind) {
    case "conference":
    case "meeting":
    case "booth":
      return "#dfe8ec";
    case "lounge":
    case "quiet":
      return `${m.fabric}22`;
    case "pantry":
      return `${m.accent}2e`;
    case "principal":
    case "cabin":
      return `${m.desk}26`;
    case "reception":
      return `${m.accent}24`;
    default:
      return `${m.wall}`;
  }
}

function RoomFurniture({ r, m, color }: { r: Room; m: Mood; color: boolean }) {
  const cx = r.x + r.w / 2;
  const cy = r.y + r.d / 2;
  const wood = color ? m.desk : "none";
  const soft = color ? m.fabric : "none";
  const s = { stroke: INK, strokeWidth: 0.035 } as const;
  switch (r.kind) {
    case "conference": {
      const tw = Math.min(r.w - 1.6, 4.2);
      const seats = Math.max(3, Math.floor(tw / 0.8));
      return (
        <g>
          <rect x={cx - tw / 2} y={cy - 0.6} width={tw} height={1.2} rx={0.6} fill={wood} {...s} />
          {Array.from({ length: seats }).map((_, i) => {
            const x = cx - tw / 2 + 0.4 + (i * (tw - 0.8)) / Math.max(1, seats - 1);
            return (
              <g key={i}>
                <circle cx={x} cy={cy - 0.95} r={0.2} fill={soft} {...s} />
                <circle cx={x} cy={cy + 0.95} r={0.2} fill={soft} {...s} />
              </g>
            );
          })}
        </g>
      );
    }
    case "meeting":
      return (
        <g>
          <circle cx={cx} cy={cy} r={0.6} fill={wood} {...s} />
          {[0, 1, 2, 3].map((i) => (
            <circle key={i} cx={cx + Math.cos((i * Math.PI) / 2) * 1.0} cy={cy + Math.sin((i * Math.PI) / 2) * 1.0} r={0.2} fill={soft} {...s} />
          ))}
        </g>
      );
    case "cabin":
    case "principal":
      return (
        <g>
          <rect x={cx - 0.8} y={cy - 0.6} width={1.6} height={0.75} rx={0.05} fill={wood} {...s} />
          <circle cx={cx} cy={cy - 0.95} r={0.24} fill={soft} {...s} />
          <circle cx={cx - 0.45} cy={cy + 0.55} r={0.2} fill={soft} {...s} />
          <circle cx={cx + 0.45} cy={cy + 0.55} r={0.2} fill={soft} {...s} />
          {r.kind === "principal" && <rect x={r.x + 0.4} y={r.y + r.d - 1.3} width={1.9} height={0.8} rx={0.3} fill={soft} {...s} />}
        </g>
      );
    case "reception":
      return (
        <g>
          <path d={`M ${cx - 1.4} ${cy - 0.2} Q ${cx} ${cy + 0.9} ${cx + 1.4} ${cy - 0.2}`} fill="none" stroke={INK} strokeWidth={0.5} strokeLinecap="round" opacity={0.85} />
          <rect x={r.x + 0.5} y={r.y + 0.4} width={Math.min(2.4, r.w - 1)} height={0.75} rx={0.3} fill={soft} {...s} />
        </g>
      );
    case "lounge":
      return (
        <g>
          <rect x={cx - 1.6} y={cy - 1.0} width={3.2} height={2.0} rx={0.3} fill={color ? `${m.accent}30` : "none"} stroke={INK} strokeWidth={0.02} strokeDasharray="0.1 0.1" />
          <rect x={cx - 1.4} y={cy - 0.9} width={2.8} height={0.7} rx={0.25} fill={soft} {...s} />
          <rect x={cx - 1.4} y={cy - 0.2} width={0.7} height={1.0} rx={0.25} fill={soft} {...s} />
          <circle cx={cx + 0.5} cy={cy + 0.4} r={0.35} fill={wood} {...s} />
          <circle cx={r.x + r.w - 0.5} cy={r.y + 0.5} r={0.35} fill={color ? m.plant : "none"} {...s} />
        </g>
      );
    case "pantry":
      return (
        <g>
          <rect x={r.x + 0.3} y={r.y + r.d - 0.9} width={r.w - 0.6} height={0.6} fill={wood} {...s} />
          {Array.from({ length: Math.max(1, Math.floor((r.w - 0.6) / 1.8)) }).map((_, i) => (
            <g key={i}>
              <circle cx={r.x + 1.2 + i * 1.8} cy={cy - 0.4} r={0.45} fill={color ? m.wall : "none"} {...s} />
              <circle cx={r.x + 1.2 + i * 1.8 - 0.6} cy={cy - 0.4} r={0.16} fill={soft} {...s} />
              <circle cx={r.x + 1.2 + i * 1.8 + 0.6} cy={cy - 0.4} r={0.16} fill={soft} {...s} />
            </g>
          ))}
        </g>
      );
    case "training": {
      const rows = 3;
      return (
        <g>
          {Array.from({ length: rows }).map((_, i) => (
            <rect key={i} x={r.x + 0.8} y={r.y + 0.9 + i * 1.0} width={r.w - 1.6} height={0.45} fill={wood} {...s} />
          ))}
          <rect x={cx - 1.2} y={r.y + 0.25} width={2.4} height={0.12} fill={INK} />
        </g>
      );
    }
    case "booth":
      return <rect x={r.x + 0.3} y={r.y + 0.3} width={r.w - 0.6} height={0.5} rx={0.15} fill={soft} {...s} />;
    case "server":
      return (
        <g>
          {[0, 1].map((i) => (
            <rect key={i} x={r.x + 0.4 + i * 0.75} y={r.y + 0.5} width={0.6} height={1.0} fill={color ? "#46434a" : "none"} {...s} />
          ))}
        </g>
      );
    case "restroom": {
      const n = Math.max(2, Math.floor((r.w - 1.6) / 1.1));
      return (
        <g>
          {Array.from({ length: n }).map((_, i) => {
            const x = r.x + 0.2 + i * 1.1;
            return (
              <g key={i}>
                <rect x={x} y={r.y + r.d - 1.6} width={1.0} height={1.4} fill="none" stroke={INK} strokeWidth={0.03} />
                <ellipse cx={x + 0.5} cy={r.y + r.d - 0.55} rx={0.2} ry={0.28} fill={color ? "#f7f5f1" : "none"} stroke={INK} strokeWidth={0.03} />
              </g>
            );
          })}
          <rect x={r.x + r.w - 1.1} y={r.y + 0.3} width={0.6} height={r.d - 1.2} fill={color ? m.wall : "none"} stroke={INK} strokeWidth={0.03} />
          {Array.from({ length: Math.max(1, Math.floor((r.d - 1.2) / 0.9)) }).map((_, i) => (
            <ellipse key={i} cx={r.x + r.w - 0.8} cy={r.y + 0.75 + i * 0.9} rx={0.18} ry={0.14} fill="#f7f5f1" stroke={INK} strokeWidth={0.03} />
          ))}
        </g>
      );
    }
    case "wellness":
      return <rect x={r.x + 0.4} y={r.y + 0.6} width={r.w - 0.8} height={0.9} rx={0.3} fill={soft} {...s} />;
    case "quiet":
      return (
        <g>
          {Array.from({ length: Math.max(1, Math.floor((r.w - 0.8) / 2.2)) }).map((_, i) => (
            <rect key={i} x={r.x + 0.6 + i * 2.2} y={cy - 0.5} width={1.6} height={1.0} rx={0.2} fill={wood} {...s} />
          ))}
        </g>
      );
  }
}

function Door({ r }: { r: Room }) {
  if (r.kind === "lounge" || r.kind === "quiet") return null;
  const x = r.x + Math.min(0.5, r.w * 0.2);
  const y = r.door === "bottom" ? r.y + r.d : r.y;
  const dir = r.door === "bottom" ? -1 : 1;
  const len = Math.min(0.9, r.w * 0.45);
  return (
    <g>
      <line x1={x} y1={y} x2={x + len} y2={y} stroke="#f3eee6" strokeWidth={0.14} />
      <path d={`M ${x} ${y} L ${x} ${y + dir * len} A ${len} ${len} 0 0 ${dir > 0 ? 0 : 1} ${x + len} ${y}`} fill="none" stroke={INK} strokeWidth={0.025} />
    </g>
  );
}

export default function PlanSvg({
  layout: l,
  mood,
  show = { rooms: true, labels: true, furniture: 1, color: true },
  highlight,
  onRoomClick,
  marks = [],
  onMeasure,
  className = "",
}: {
  layout: Layout;
  mood: Mood;
  show?: PlanShow;
  highlight?: string | null;
  onRoomClick?: (id: string) => void;
  /** Measuring tape: points in plan metres, read in pairs. Passing onMeasure turns measure mode on. */
  marks?: Mark[];
  onMeasure?: (p: Mark) => void;
  className?: string;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const pad = 2.2;
  const color = !!show.color;
  const furn = show.furniture ?? 0;
  const deskCount = Math.round(l.desks.length * furn);
  const roomFurn = furn > 0.15;

  return (
    <svg
      ref={svgRef}
      onClick={
        onMeasure
          ? (e) => {
              const ctm = svgRef.current?.getScreenCTM();
              if (!ctm) return;
              const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
              onMeasure({ x: pt.x, y: pt.y });
            }
          : undefined
      }
      style={onMeasure ? { cursor: "crosshair" } : undefined}
      viewBox={`${-pad} ${-pad} ${l.W + pad * 2} ${l.D + pad * 2}`} className={className} role="img" aria-label={`Concept floor plan, about ${l.sqft} square feet`}>
      <defs>
        <pattern id="grid" width="1" height="1" patternUnits="userSpaceOnUse">
          <path d="M 1 0 L 0 0 0 1" fill="none" stroke={INK} strokeOpacity="0.06" strokeWidth="0.02" />
        </pattern>
      </defs>
      <rect x={-pad} y={-pad} width={l.W + pad * 2} height={l.D + pad * 2} fill="url(#grid)" />

      {/* floor */}
      <motion.rect
        initial={false}
        animate={{ width: l.W, height: l.D, fill: color ? `${mood.floor}33` : "rgba(0,0,0,0)" }}
        transition={T}
        x={0}
        y={0}
      />

      {/* workstation field */}
      {Array.from({ length: deskCount }).map((_, i) => {
        const d = l.desks[i];
        return (
          <motion.g key={i} initial={{ opacity: 0 }} animate={{ opacity: 1, x: d.x, y: d.y }} transition={{ duration: 0.6, ease, delay: Math.min(i, 60) * 0.004 }}>
            <rect width={1.1} height={0.7} y={d.flip ? 0 : -0.7} fill={color ? mood.desk : "none"} stroke={INK} strokeWidth={0.03} />
            <circle cx={0.55} cy={d.flip ? 1.05 : -1.05} r={0.22} fill={color ? mood.fabric : "none"} stroke={INK} strokeWidth={0.03} />
          </motion.g>
        );
      })}

      {/* expansion zone on a roomy floor */}
      {show.rooms && l.spare && l.spare.d > 1 && (
        <g>
          <rect x={l.spare.x} y={l.spare.y} width={l.spare.w} height={l.spare.d} rx={0.3} fill={color ? `${mood.plant}14` : "none"} stroke={INK} strokeOpacity={0.45} strokeWidth={0.05} strokeDasharray="0.3 0.2" />
          <text x={l.spare.x + l.spare.w / 2} y={l.spare.y + l.spare.d / 2 + 0.2} textAnchor="middle" fontSize={Math.min(0.6, l.spare.d * 0.25)} fontWeight={600} letterSpacing={0.05} fill={INK} opacity={0.6} fontFamily="var(--font-manrope), sans-serif">
            FUTURE EXPANSION · ROOM FOR {l.spare.seats} MORE DESKS
          </text>
        </g>
      )}

      {/* rooms */}
      {show.rooms &&
        l.rooms.map((r) => {
          const hot = highlight === r.id;
          return (
            <motion.g
              key={r.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={T}
              onClick={onRoomClick ? () => onRoomClick(r.id) : undefined}
              style={{ cursor: onRoomClick ? "pointer" : undefined }}
            >
              <motion.rect
                initial={false}
                animate={{ x: r.x, y: r.y, width: r.w, height: r.d, fill: hot ? `${mood.accent}55` : roomFill(r, mood, color) }}
                transition={T}
                stroke={INK}
                strokeWidth={r.glass ? 0.05 : 0.12}
                strokeDasharray={r.glass ? "0.25 0.12" : undefined}
              />
              {roomFurn && <RoomFurniture r={r} m={mood} color={color} />}
              <Door r={r} />
              {show.labels && r.w > 1.6 && (
                <text
                  x={r.x + 0.35}
                  y={r.door === "bottom" ? r.y + 0.65 : r.y + r.d - 0.35}
                  fontSize={Math.min(0.42, (r.w - 0.5) / (r.label.length * 0.62))}
                  fontFamily="var(--font-manrope), sans-serif"
                  fontWeight={600}
                  letterSpacing={0.04}
                  fill={INK}
                  opacity={0.8}
                >
                  {r.label.toUpperCase()}
                </text>
              )}
            </motion.g>
          );
        })}

      {/* outer walls */}
      <motion.rect
        initial={false}
        animate={{ width: l.W, height: l.D }}
        transition={T}
        x={0}
        y={0}
        fill="none"
        stroke={INK}
        strokeWidth={0.28}
        strokeDasharray={show.dashed ? "0.6 0.35" : undefined}
      />
      {/* entrance (north-east) */}
      {show.rooms && <rect x={l.W - 2.2} y={-0.2} width={1.6} height={0.4} fill="#f3eee6" />}

      {/* dimensions */}
      {show.dims && (
        <g fontSize={0.55} fontFamily="var(--font-manrope), sans-serif" fill={INK}>
          <line x1={0} y1={-1.2} x2={l.W} y2={-1.2} stroke={INK} strokeWidth={0.03} />
          <line x1={0} y1={-1.5} x2={0} y2={-0.9} stroke={INK} strokeWidth={0.03} />
          <line x1={l.W} y1={-1.5} x2={l.W} y2={-0.9} stroke={INK} strokeWidth={0.03} />
          <text x={l.W / 2} y={-1.45} textAnchor="middle">
            {l.W.toFixed(1)} m
          </text>
          <line x1={l.W + 1.2} y1={0} x2={l.W + 1.2} y2={l.D} stroke={INK} strokeWidth={0.03} />
          <text x={l.W + 1.55} y={l.D / 2} transform={`rotate(90 ${l.W + 1.55} ${l.D / 2})`} textAnchor="middle">
            {l.D.toFixed(1)} m
          </text>
          {Array.from({ length: Math.floor(l.W / 7.5) }).map((_, i) =>
            Array.from({ length: Math.floor(l.D / 7.5) }).map((__, j) => (
              <rect key={`${i}-${j}`} x={(i + 1) * 7.5 - 0.25} y={(j + 1) * 7.5 - 0.25} width={0.5} height={0.5} fill={INK} opacity={0.75} />
            )),
          )}
        </g>
      )}

      {/* vastu overlay */}
      {show.vastu && (
        <g>
          {[
            { x: l.W - 1.4, y: 1.2, t: "NE · Entrance" },
            { x: 1.4, y: 1.2, t: "NW · Conference" },
            { x: 1.4, y: l.D - 1.2, t: "SW · Principal" },
            { x: l.W - 1.4, y: l.D - 1.2, t: "SE · Pantry" },
          ].map((z) => (
            <g key={z.t}>
              <motion.circle cx={z.x} cy={z.y} initial={{ r: 0 }} animate={{ r: 2.4 }} transition={{ duration: 1.2, ease }} fill="#f5c400" opacity={0.22} />
              <text x={z.x} y={z.y + 0.18} textAnchor="middle" fontSize={0.5} fontWeight={700} fill={INK} fontFamily="var(--font-manrope), sans-serif">
                {z.t}
              </text>
            </g>
          ))}
          <g transform={`translate(${l.W / 2} ${l.D / 2})`}>
            <circle r={1.6} fill="#f3eee6" stroke={INK} strokeWidth={0.04} />
            <path d="M 0 -1.3 L 0.3 0 L 0 1.3 L -0.3 0 Z" fill={INK} opacity={0.15} />
            <path d="M 0 -1.3 L 0.3 0 L -0.3 0 Z" fill="#e3262c" />
            <text y={-1.9} textAnchor="middle" fontSize={0.6} fontWeight={700} fill={INK}>
              N
            </text>
          </g>
        </g>
      )}
      {/* measuring tape */}
      {marks.map((m, i) => {
        const b = i % 2 === 1 ? marks[i - 1] : null;
        return (
          <g key={i} pointerEvents="none">
            {b && (
              <g>
                <line x1={b.x} y1={b.y} x2={m.x} y2={m.y} stroke="#e6007e" strokeWidth={0.07} />
                {(() => {
                  const mx = (b.x + m.x) / 2;
                  const my = (b.y + m.y) / 2;
                  const t = fmtLen(Math.hypot(m.x - b.x, m.y - b.y));
                  const w = t.length * 0.27 + 0.5;
                  return (
                    <g>
                      <rect x={mx - w / 2} y={my - 0.42} width={w} height={0.84} rx={0.42} fill="#1a1320" />
                      <text x={mx} y={my + 0.17} textAnchor="middle" fontSize={0.46} fontWeight={700} fill="#f3eee6" fontFamily="var(--font-manrope), sans-serif">
                        {t}
                      </text>
                    </g>
                  );
                })()}
              </g>
            )}
            <circle cx={m.x} cy={m.y} r={0.18} fill="#f3eee6" stroke="#e6007e" strokeWidth={0.07} />
          </g>
        );
      })}
    </svg>
  );
}
