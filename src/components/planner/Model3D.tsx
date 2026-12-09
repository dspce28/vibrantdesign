"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, Line, OrbitControls } from "@react-three/drei";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitImpl } from "three-stdlib";
import { fmtLen, type Layout, type Mark, type Mood, type Room } from "@/lib/planner";

/**
 * Concept "maquette" of a Layout: low cut-away walls, glass rooms, instanced
 * workstations. Plan x → world x, plan y → world z, centred on the origin.
 * Clicking a room (here or in the 2D plan) flies the camera to it.
 */

const WALL_H = 1.25;
const T = 0.1;

type Props = {
  layout: Layout;
  mood: Mood;
  focus: string | null;
  onFocus?: (id: string | null) => void;
  /** Measuring tape (plan metres, read in pairs). Passing onMeasure turns measure mode on. */
  marks?: Mark[];
  onMeasure?: (p: Mark) => void;
  className?: string;
};

function useCentre(l: Layout) {
  return useMemo(() => ({ ox: -l.W / 2, oz: -l.D / 2 }), [l.W, l.D]);
}

/** Wall segments for a room, inset so neighbours never overlap. Leaves a door gap. */
function roomWalls(r: Room) {
  const segs: { x: number; z: number; w: number; d: number }[] = [];
  const open = r.kind === "lounge" || r.kind === "quiet";
  if (open) return segs;
  const doorA = r.x + Math.min(0.5, r.w * 0.2);
  const doorB = doorA + Math.min(0.9, r.w * 0.45);
  const yTop = r.y + T / 2;
  const yBot = r.y + r.d - T / 2;
  const doorY = r.door === "bottom" ? yBot : yTop;
  const otherY = r.door === "bottom" ? yTop : yBot;
  // full wall opposite the door
  segs.push({ x: r.x + r.w / 2, z: otherY, w: r.w - T, d: T });
  // door wall in two pieces
  if (doorA - r.x > 0.1) segs.push({ x: (r.x + doorA) / 2, z: doorY, w: doorA - r.x, d: T });
  if (r.x + r.w - doorB > 0.1) segs.push({ x: (doorB + r.x + r.w) / 2, z: doorY, w: r.x + r.w - doorB, d: T });
  // sides
  segs.push({ x: r.x + T / 2, z: r.y + r.d / 2, w: T, d: r.d - T });
  segs.push({ x: r.x + r.w - T / 2, z: r.y + r.d / 2, w: T, d: r.d - T });
  return segs;
}

function Walls({ room, mood, onClick, hot }: { room: Room; mood: Mood; onClick?: () => void; hot: boolean }) {
  const segs = useMemo(() => roomWalls(room), [room]);
  const h = room.glass ? WALL_H * 1.3 : WALL_H;
  return (
    <group
      onClick={
        onClick
          ? (e) => {
              e.stopPropagation();
              onClick();
            }
          : undefined
      }
    >
      {/* floor tile catches clicks and shows the room tone */}
      <mesh position={[room.x + room.w / 2, 0.012, room.y + room.d / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[room.w - 0.05, room.d - 0.05]} />
        <meshStandardMaterial
          color={hot ? mood.accent : room.kind === "lounge" || room.kind === "quiet" ? mood.floor : room.glass ? "#d9d4cc" : mood.wall}
          roughness={0.9}
          transparent
          opacity={hot ? 0.45 : 0.6}
        />
      </mesh>
      {segs.map((s, i) =>
        room.glass ? (
          <group key={i}>
            <mesh position={[s.x, h / 2, s.z]}>
              <boxGeometry args={[s.w, h, s.d * 0.4]} />
              <meshStandardMaterial color="#bfd6de" transparent opacity={0.28} roughness={0.05} metalness={0.1} depthWrite={false} />
            </mesh>
            <mesh position={[s.x, h, s.z]}>
              <boxGeometry args={[s.w, 0.05, s.d * 0.7]} />
              <meshStandardMaterial color="#2a2530" metalness={0.6} roughness={0.35} />
            </mesh>
          </group>
        ) : (
          <mesh key={i} position={[s.x, h / 2, s.z]} castShadow receiveShadow>
            <boxGeometry args={[s.w, h, s.d]} />
            <meshStandardMaterial color={mood.wall} roughness={0.85} />
          </mesh>
        ),
      )}
    </group>
  );
}

function Chair({ x, z, color }: { x: number; z: number; color: string }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.45, 0]} castShadow>
        <cylinderGeometry args={[0.24, 0.24, 0.1, 16]} />
        <meshStandardMaterial color={color} roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.22, 0]}>
        <cylinderGeometry args={[0.03, 0.03, 0.44, 8]} />
        <meshStandardMaterial color="#2a2530" metalness={0.6} roughness={0.4} />
      </mesh>
    </group>
  );
}

function Plant({ x, z, color, s = 1 }: { x: number; z: number; color: string; s?: number }) {
  return (
    <group position={[x, 0, z]} scale={s}>
      <mesh position={[0, 0.22, 0]} castShadow>
        <cylinderGeometry args={[0.2, 0.16, 0.44, 16]} />
        <meshStandardMaterial color="#e9e2d6" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.85, 0]} castShadow>
        <icosahedronGeometry args={[0.45, 1]} />
        <meshStandardMaterial color={color} roughness={0.9} flatShading />
      </mesh>
    </group>
  );
}

function Box({ p, s, color, rough = 0.6, metal = 0 }: { p: [number, number, number]; s: [number, number, number]; color: string; rough?: number; metal?: number }) {
  return (
    <mesh position={p} castShadow receiveShadow>
      <boxGeometry args={s} />
      <meshStandardMaterial color={color} roughness={rough} metalness={metal} />
    </mesh>
  );
}

function RoomFurniture({ r, m }: { r: Room; m: Mood }) {
  const cx = r.x + r.w / 2;
  const cz = r.y + r.d / 2;
  switch (r.kind) {
    case "conference": {
      const tw = Math.min(r.w - 1.6, 4.2);
      const n = Math.max(3, Math.floor(tw / 0.8));
      return (
        <group>
          <Box p={[cx, 0.74, cz]} s={[tw, 0.06, 1.2]} color={m.desk} />
          <Box p={[cx, 0.36, cz]} s={[tw * 0.6, 0.7, 0.3]} color="#2a2530" metal={0.4} />
          {Array.from({ length: n }).map((_, i) => {
            const x = cx - tw / 2 + 0.4 + (i * (tw - 0.8)) / Math.max(1, n - 1);
            return (
              <group key={i}>
                <Chair x={x} z={cz - 0.95} color={m.fabric} />
                <Chair x={x} z={cz + 0.95} color={m.fabric} />
              </group>
            );
          })}
          <Box p={[r.x + 0.15, 1.1, cz]} s={[0.05, 0.9, 1.6]} color="#141018" rough={0.2} />
        </group>
      );
    }
    case "meeting":
      return (
        <group>
          <mesh position={[cx, 0.74, cz]} castShadow>
            <cylinderGeometry args={[0.6, 0.6, 0.05, 32]} />
            <meshStandardMaterial color={m.desk} roughness={0.5} />
          </mesh>
          {[0, 1, 2, 3].map((i) => (
            <Chair key={i} x={cx + Math.cos((i * Math.PI) / 2) * 1.0} z={cz + Math.sin((i * Math.PI) / 2) * 1.0} color={m.fabric} />
          ))}
        </group>
      );
    case "cabin":
    case "principal":
      return (
        <group>
          <Box p={[cx, 0.74, cz - 0.2]} s={[1.6, 0.05, 0.75]} color={m.desk} />
          <Box p={[cx, 0.37, cz - 0.2]} s={[1.5, 0.72, 0.05]} color={m.desk} />
          <Chair x={cx} z={cz - 0.95} color={m.fabric} />
          <Chair x={cx - 0.45} z={cz + 0.55} color={m.fabric} />
          <Chair x={cx + 0.45} z={cz + 0.55} color={m.fabric} />
          {r.kind === "principal" && (
            <>
              <Box p={[r.x + 1.35, 0.25, r.y + r.d - 0.9]} s={[1.9, 0.45, 0.8]} color={m.fabric} rough={0.95} />
              <Plant x={r.x + r.w - 0.5} z={r.y + r.d - 0.5} color={m.plant} />
            </>
          )}
        </group>
      );
    case "reception":
      return (
        <group>
          <Box p={[cx, 0.55, cz + 0.3]} s={[2.8, 1.1, 0.6]} color={m.desk} />
          <Box p={[cx, 1.12, cz + 0.3]} s={[2.9, 0.04, 0.7]} color={m.accent} metal={0.5} rough={0.3} />
          <Box p={[r.x + 1.7, 0.25, r.y + 0.8]} s={[Math.min(2.4, r.w - 1), 0.45, 0.75]} color={m.fabric} rough={0.95} />
          <Plant x={r.x + r.w - 0.6} z={r.y + 0.7} color={m.plant} s={1.2} />
          {/* brand wall */}
          <Box p={[cx, 1.0, r.y + r.d - 0.15]} s={[Math.min(3, r.w - 1), 0.5, 0.04]} color={m.accent} metal={0.3} />
        </group>
      );
    case "lounge":
      return (
        <group>
          <Box p={[cx, 0.005, cz]} s={[3.4, 0.01, 2.2]} color={m.accent} rough={1} />
          <Box p={[cx, 0.25, cz - 0.6]} s={[2.8, 0.45, 0.8]} color={m.fabric} rough={0.95} />
          <Box p={[cx - 1.05, 0.25, cz + 0.2]} s={[0.8, 0.45, 1.0]} color={m.fabric} rough={0.95} />
          <mesh position={[cx + 0.5, 0.35, cz + 0.35]} castShadow>
            <cylinderGeometry args={[0.38, 0.38, 0.05, 24]} />
            <meshStandardMaterial color={m.desk} />
          </mesh>
          <Plant x={r.x + r.w - 0.6} z={r.y + 0.6} color={m.plant} s={1.3} />
          <Plant x={r.x + 0.6} z={r.y + r.d - 0.6} color={m.plant} />
        </group>
      );
    case "pantry": {
      const n = Math.max(1, Math.floor((r.w - 0.6) / 1.8));
      return (
        <group>
          <Box p={[cx, 0.45, r.y + r.d - 0.6]} s={[r.w - 0.6, 0.9, 0.6]} color={m.desk} />
          <Box p={[cx, 0.92, r.y + r.d - 0.6]} s={[r.w - 0.55, 0.04, 0.65]} color="#efe9df" rough={0.2} />
          {Array.from({ length: n }).map((_, i) => {
            const x = r.x + 1.2 + i * 1.8;
            return (
              <group key={i}>
                <mesh position={[x, 0.74, cz - 0.4]} castShadow>
                  <cylinderGeometry args={[0.45, 0.45, 0.04, 24]} />
                  <meshStandardMaterial color="#efe9df" />
                </mesh>
                <Chair x={x - 0.6} z={cz - 0.4} color={m.fabric} />
                <Chair x={x + 0.6} z={cz - 0.4} color={m.fabric} />
              </group>
            );
          })}
        </group>
      );
    }
    case "training":
      return (
        <group>
          {[0, 1, 2].map((i) => (
            <Box key={i} p={[cx, 0.74, r.y + 1.1 + i * 1.0]} s={[r.w - 1.6, 0.04, 0.45]} color={m.desk} />
          ))}
          <Box p={[cx, 1.2, r.y + 0.2]} s={[2.4, 1.0, 0.05]} color="#141018" rough={0.2} />
        </group>
      );
    case "booth":
      return <Box p={[cx, 0.25, r.y + 0.55]} s={[r.w - 0.5, 0.45, 0.5]} color={m.fabric} rough={0.95} />;
    case "server":
      return (
        <group>
          {[0, 1].map((i) => (
            <Box key={i} p={[r.x + 0.7 + i * 0.75, 1.0, r.y + 1.0]} s={[0.6, 2.0, 1.0]} color="#2a2530" metal={0.5} rough={0.4} />
          ))}
        </group>
      );
    case "restroom": {
      const n = Math.max(2, Math.floor((r.w - 1.6) / 1.1));
      return (
        <group>
          {Array.from({ length: n }).map((_, i) => {
            const x = r.x + 0.2 + i * 1.1;
            return (
              <group key={i}>
                <Box p={[x + 1.05, 0.9, r.y + r.d - 0.85]} s={[0.04, 1.8, 1.4]} color={m.wall} />
                <Box p={[x + 0.5, 0.2, r.y + r.d - 0.45]} s={[0.4, 0.4, 0.55]} color="#f7f5f1" rough={0.2} />
              </group>
            );
          })}
          <Box p={[r.x + r.w - 0.8, 0.85, cz - 0.3]} s={[0.6, 0.06, r.d - 1.2]} color={m.desk} />
          <Box p={[r.x + r.w - 0.15, 1.4, cz - 0.3]} s={[0.04, 0.8, r.d - 1.4]} color="#cfd9dc" rough={0.05} metal={0.6} />
        </group>
      );
    }
    case "wellness":
      return (
        <group>
          <Box p={[cx, 0.22, cz]} s={[r.w - 0.8, 0.4, 0.9]} color={m.fabric} rough={0.95} />
          <Plant x={r.x + 0.5} z={r.y + 0.5} color={m.plant} />
        </group>
      );
    case "quiet": {
      const n = Math.max(1, Math.floor((r.w - 0.8) / 2.2));
      return (
        <group>
          {Array.from({ length: n }).map((_, i) => (
            <group key={i}>
              <Box p={[r.x + 1.4 + i * 2.2, 0.74, cz]} s={[1.6, 0.05, 1.0]} color={m.desk} />
              <Chair x={r.x + 1.4 + i * 2.2} z={cz - 0.75} color={m.fabric} />
              <Chair x={r.x + 1.4 + i * 2.2} z={cz + 0.75} color={m.fabric} />
            </group>
          ))}
        </group>
      );
    }
  }
}

function Desks({ layout, mood }: { layout: Layout; mood: Mood }) {
  const tops = useRef<THREE.InstancedMesh>(null);
  const seats = useRef<THREE.InstancedMesh>(null);
  const screens = useRef<THREE.InstancedMesh>(null);
  const n = layout.desks.length;
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    layout.desks.forEach((d, i) => {
      const z = d.flip ? d.y + 0.35 : d.y - 0.35;
      m.makeTranslation(d.x + 0.55, 0.74, z);
      tops.current?.setMatrixAt(i, m);
      m.makeTranslation(d.x + 0.55, 0.45, d.flip ? d.y + 1.05 : d.y - 1.05);
      seats.current?.setMatrixAt(i, m);
      m.makeTranslation(d.x + 0.55, 0.92, d.flip ? d.y + 0.08 : d.y - 0.08);
      screens.current?.setMatrixAt(i, m);
    });
    [tops, seats, screens].forEach((r) => r.current && (r.current.instanceMatrix.needsUpdate = true));
  }, [layout]);
  return (
    <group>
      <instancedMesh key={`t${n}`} ref={tops} args={[undefined, undefined, n]} castShadow receiveShadow>
        <boxGeometry args={[1.1, 0.04, 0.68]} />
        <meshStandardMaterial color={mood.desk} roughness={0.55} />
      </instancedMesh>
      <instancedMesh key={`s${n}`} ref={seats} args={[undefined, undefined, n]} castShadow>
        <cylinderGeometry args={[0.24, 0.24, 0.12, 14]} />
        <meshStandardMaterial color={mood.fabric} roughness={0.85} />
      </instancedMesh>
      <instancedMesh key={`m${n}`} ref={screens} args={[undefined, undefined, n]}>
        <boxGeometry args={[0.48, 0.28, 0.02]} />
        <meshStandardMaterial color="#3a3440" roughness={0.3} metalness={0.2} />
      </instancedMesh>
    </group>
  );
}

function Rig({ layout, focus }: { layout: Layout; focus: string | null }) {
  const { camera } = useThree();
  const controls = useThree((s) => s.controls) as unknown as OrbitImpl | null;
  const flying = useRef(true);
  const goal = useRef({ pos: new THREE.Vector3(), tgt: new THREE.Vector3() });
  const { ox, oz } = useCentre(layout);

  useLayoutEffect(() => {
    const r = layout.rooms.find((x) => x.id === focus);
    if (r) {
      const cx = ox + r.x + r.w / 2;
      const cz = oz + r.y + r.d / 2;
      const s = Math.max(r.w, r.d);
      const side = r.door === "bottom" ? 1 : -1; // look in from the open-office side
      goal.current.tgt.set(cx, 0.6, cz);
      goal.current.pos.set(cx + s * 0.25, 5 + s * 0.75, cz + side * (4 + s * 0.75));
    } else {
      const s = Math.max(layout.W, layout.D);
      // fit the whole plate: distance from the fov, a little extra for the tilt
      const dist = (s / (2 * Math.tan((38 * Math.PI) / 360))) * 1.05;
      goal.current.tgt.set(0, 0, 0.5);
      goal.current.pos.set(layout.W * 0.08, dist * 0.78, dist * 0.62);
    }
    flying.current = true;
  }, [focus, layout, ox, oz]);

  useLayoutEffect(() => {
    if (!controls) return;
    const stop = () => (flying.current = false);
    controls.addEventListener("start", stop);
    return () => controls.removeEventListener("start", stop);
  }, [controls]);

  useFrame((_, dt) => {
    if (!flying.current || !controls) return;
    const k = 1 - Math.exp(-dt * 2.6);
    camera.position.lerp(goal.current.pos, k);
    controls.target.lerp(goal.current.tgt, k);
    controls.update();
    if (camera.position.distanceTo(goal.current.pos) < 0.02) flying.current = false;
  });
  return null;
}

/** Moves the DOM measurement labels to their projected screen positions every frame. */
function LabelTracker({ marks, ox, oz, refs }: { marks: Mark[]; ox: number; oz: number; refs: React.RefObject<(HTMLSpanElement | null)[]> }) {
  const { camera, size } = useThree();
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    for (let i = 1; i < marks.length; i += 2) {
      const el = refs.current?.[i];
      if (!el) continue;
      const a = marks[i - 1];
      const b = marks[i];
      v.set(ox + (a.x + b.x) / 2, 0.4, oz + (a.y + b.y) / 2).project(camera);
      el.style.transform = `translate(-50%, -50%) translate(${((v.x + 1) / 2) * size.width}px, ${((1 - v.y) / 2) * size.height}px)`;
      el.style.opacity = v.z < 1 ? "1" : "0";
    }
  });
  return null;
}

function Scene({ layout, mood, focus, onFocus, marks = [], onMeasure, labelRefs }: Props & { labelRefs: React.RefObject<(HTMLSpanElement | null)[]> }) {
  const { ox, oz } = useCentre(layout);
  const hotRoom = layout.rooms.find((r) => r.id === focus);
  const pillars = useMemo(() => {
    const out: [number, number][] = [];
    for (let x = 7.5; x < layout.W - 1; x += 7.5) for (let z = 7.5; z < layout.D - 1; z += 7.5) out.push([x, z]);
    return out;
  }, [layout.W, layout.D]);

  return (
    <>
      <color attach="background" args={["#efe8dd"]} />
      <fog attach="fog" args={["#efe8dd", 40, 110]} />
      <hemisphereLight args={["#fff8ee", "#8a7a6a", 0.9]} />
      <directionalLight
        position={[layout.W * 0.4, 28, layout.D * 0.2]}
        intensity={1.6}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-layout.W}
        shadow-camera-right={layout.W}
        shadow-camera-top={layout.D}
        shadow-camera-bottom={-layout.D}
        shadow-bias={-0.0004}
      />
      <group
        position={[ox, 0, oz]}
        onClick={
          onMeasure
            ? (e) => {
                if (e.delta > 6) return; // a drag to orbit, not a tap
                e.stopPropagation();
                onMeasure({ x: e.point.x - ox, y: e.point.z - oz });
              }
            : undefined
        }
      >
        {/* ground + slab */}
        <mesh position={[layout.W / 2, -0.02, layout.D / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow onClick={onMeasure ? undefined : () => onFocus?.(null)}>
          <planeGeometry args={[layout.W + 60, layout.D + 60]} />
          <meshStandardMaterial color="#e6ddd0" roughness={1} />
        </mesh>
        <mesh position={[layout.W / 2, -0.05, layout.D / 2]} receiveShadow>
          <boxGeometry args={[layout.W + 0.6, 0.1, layout.D + 0.6]} />
          <meshStandardMaterial color="#d6cbbb" roughness={1} />
        </mesh>
        <mesh position={[layout.W / 2, 0.002, layout.D / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[layout.W, layout.D]} />
          <meshStandardMaterial color={mood.floor} roughness={0.75} />
        </mesh>

        {/* perimeter (entrance gap north-east) */}
        {[
          { x: (layout.W - 2.2) / 2, z: 0, w: layout.W - 2.2, d: 0.25 },
          { x: layout.W - 0.3, z: 0, w: 0.6, d: 0.25 },
          { x: layout.W / 2, z: layout.D, w: layout.W + 0.25, d: 0.25 },
          { x: 0, z: layout.D / 2, w: 0.25, d: layout.D },
          { x: layout.W, z: layout.D / 2, w: 0.25, d: layout.D },
        ].map((s, i) => (
          <Box key={i} p={[s.x, WALL_H * 0.6, s.z]} s={[s.w, WALL_H * 1.2, s.d]} color="#f6f1e9" rough={0.9} />
        ))}
        {pillars.map(([x, z], i) => (
          <Box key={i} p={[x, WALL_H * 0.6, z]} s={[0.45, WALL_H * 1.2, 0.45]} color="#f6f1e9" rough={0.9} />
        ))}

        <Desks layout={layout} mood={mood} />
        {layout.rooms.map((r) => (
          <group key={r.id}>
            <Walls room={r} mood={mood} hot={focus === r.id} onClick={onMeasure ? undefined : () => onFocus?.(focus === r.id ? null : r.id)} />
            <RoomFurniture r={r} m={mood} />
          </group>
        ))}
        {marks.map((m, i) => {
          const b = i % 2 === 1 ? marks[i - 1] : null;
          return (
            <group key={i}>
              <mesh position={[m.x, 0.06, m.y]} renderOrder={10}>
                <sphereGeometry args={[0.12, 16, 12]} />
                <meshBasicMaterial color="#e6007e" depthTest={false} />
              </mesh>
              {b && (
                <>
                  <Line points={[[b.x, 0.06, b.y], [m.x, 0.06, m.y]]} color="#e6007e" lineWidth={3} depthTest={false} renderOrder={10} />
                </>
              )}
            </group>
          );
        })}
        {hotRoom && (
          <Html position={[hotRoom.x + hotRoom.w / 2, WALL_H * 1.9, hotRoom.y + hotRoom.d / 2]} center zIndexRange={[20, 0]}>
            <span className="pointer-events-none whitespace-nowrap rounded-full bg-[#1a1320] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#f3eee6] shadow-lg">
              {hotRoom.label}
            </span>
          </Html>
        )}
      </group>
      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        maxPolarAngle={Math.PI / 2.25}
        minDistance={4}
        maxDistance={Math.max(layout.W, layout.D) * 2.4}
        enablePan={false}
      />
      <Rig layout={layout} focus={focus} />
      <LabelTracker marks={marks} ox={ox} oz={oz} refs={labelRefs} />
    </>
  );
}

export default function Model3D(props: Props) {
  const labelRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const marks = props.marks ?? [];
  return (
    <div className={`relative ${props.className ?? ""}`}>
      <Canvas shadows dpr={[1, 1.75]} camera={{ fov: 38, position: [10, 26, 30], near: 0.1, far: 300 }} gl={{ antialias: true }}>
        <Scene {...props} labelRefs={labelRefs} />
      </Canvas>
      {marks.map((m, i) =>
        i % 2 === 1 ? (
          <span
            key={i}
            ref={(el) => {
              labelRefs.current[i] = el;
            }}
            className="pointer-events-none absolute left-0 top-0 whitespace-nowrap rounded-full bg-[#1a1320] px-3 py-1.5 text-[11px] font-semibold tabular-nums text-[#f3eee6] opacity-0 shadow-lg"
          >
            {fmtLen(Math.hypot(m.x - marks[i - 1].x, m.y - marks[i - 1].y))}
          </span>
        ) : null,
      )}
    </div>
  );
}
