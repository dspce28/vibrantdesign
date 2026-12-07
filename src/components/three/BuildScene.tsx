"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import type { MotionValue } from "motion/react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { spectrum } from "@/data/site";

/**
 * Scroll-driven turnkey fit-out. `progress` (0→1) is read every frame from a
 * MotionValue, so scrolling never triggers React re-renders.
 *
 *  0.00  bare shell (slab, columns, walls)
 *  0.12  services: ducts, pipes, cable trays
 *  0.30  ceiling grid & linear lighting
 *  0.46  glass partitions & cabins
 *  0.62  workstations, chairs, reception
 *  0.80  finishes: warm floor, bone walls, brand art wall, plants
 */

const smooth = (p: number, a: number, d = 0.12) => {
  const x = THREE.MathUtils.clamp((p - a) / d, 0, 1);
  return x * x * (3 - 2 * x);
};

type AppearProps = { p: MotionValue<number>; at: number; from?: "top" | "bottom" | "scale"; children: ReactNode; position?: [number, number, number] };

/** Animates its children in when scroll progress passes `at`. */
function Appear({ p, at, from = "bottom", children, position = [0, 0, 0] }: AppearProps) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    const k = smooth(p.get(), at);
    const el = g.current;
    if (!el) return;
    el.visible = k > 0.001;
    if (from === "top") el.position.set(position[0], position[1] + (1 - k) * 4, position[2]);
    else if (from === "bottom") el.position.set(position[0], position[1] - (1 - k) * 1.2, position[2]);
    else el.position.set(...position);
    const s = from === "scale" ? 0.001 + k : 1;
    el.scale.set(s, from === "bottom" ? 0.001 + k : s, s);
  });
  return <group ref={g}>{children}</group>;
}

const box = new THREE.BoxGeometry(1, 1, 1);
const cyl = new THREE.CylinderGeometry(1, 1, 1, 16);

function Shell({ p }: { p: MotionValue<number> }) {
  const floor = useRef<THREE.MeshStandardMaterial>(null);
  const walls = useRef<THREE.MeshStandardMaterial>(null);
  const concrete = useMemo(() => new THREE.Color("#7d7873"), []);
  const oak = useMemo(() => new THREE.Color("#a98559"), []);
  const grey = useMemo(() => new THREE.Color("#8f8a84"), []);
  const bone = useMemo(() => new THREE.Color("#ece5d8"), []);
  useFrame(() => {
    const k = smooth(p.get(), 0.8, 0.14);
    floor.current?.color.copy(concrete).lerp(oak, k);
    walls.current?.color.copy(grey).lerp(bone, k);
  });
  return (
    <group>
      <mesh geometry={box} scale={[14, 0.3, 10]} position={[0, -0.15, 0]} receiveShadow>
        <meshStandardMaterial ref={floor} color="#7d7873" roughness={0.85} />
      </mesh>
      {/* back + left walls */}
      <mesh geometry={box} scale={[14, 3.6, 0.2]} position={[0, 1.8, -5]}>
        <meshStandardMaterial ref={walls} color="#8f8a84" roughness={0.9} />
      </mesh>
      <mesh geometry={box} scale={[0.2, 3.6, 10]} position={[-7, 1.8, 0]}>
        <meshStandardMaterial color="#86817b" roughness={0.9} />
      </mesh>
      {[-4.5, 0, 4.5].map((x) => (
        <mesh key={x} geometry={box} scale={[0.4, 3.6, 0.4]} position={[x, 1.8, -1.3]}>
          <meshStandardMaterial color="#9a958f" roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

function Services({ p }: { p: MotionValue<number> }) {
  return (
    <group>
      <Appear p={p} at={0.12} from="top">
        {/* main supply duct */}
        <mesh geometry={box} scale={[12.5, 0.32, 0.55]} position={[0, 3.35, -3.6]}>
          <meshStandardMaterial color="#c9ccd0" metalness={0.6} roughness={0.35} />
        </mesh>
        {[-3, 3].map((x) => (
          <mesh key={x} geometry={box} scale={[0.3, 0.22, 6]} position={[x, 3.3, -0.4]}>
            <meshStandardMaterial color="#b9bcc1" metalness={0.6} roughness={0.4} />
          </mesh>
        ))}
      </Appear>
      <Appear p={p} at={0.17} from="top">
        {[0, 1].map((i) => (
          <mesh key={i} geometry={cyl} scale={[0.07, 12.5, 0.07]} rotation={[0, 0, Math.PI / 2]} position={[0, 3.45, -4.4 + i * 0.25]}>
            <meshStandardMaterial color={i ? "#d65a2b" : "#2f6fb0"} metalness={0.3} roughness={0.5} />
          </mesh>
        ))}
        <mesh geometry={box} scale={[0.5, 0.08, 9]} position={[-6.4, 3.4, 0]}>
          <meshStandardMaterial color="#555" metalness={0.5} roughness={0.5} />
        </mesh>
      </Appear>
    </group>
  );
}

function Lighting({ p }: { p: MotionValue<number> }) {
  const mat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#fff6e3", emissive: "#ffe8c2", emissiveIntensity: 0.2, toneMapped: false }),
    [],
  );
  useFrame(() => {
    mat.emissiveIntensity = 0.2 + smooth(p.get(), 0.34) * 2.2;
  });
  const bars: [number, number][] = [];
  for (const x of [-4.5, -1.5, 1.5, 4.5]) for (const z of [-0.5, 1.5, 3.5]) bars.push([x, z]);
  return (
    <Appear p={p} at={0.3} from="top">
      {bars.map(([x, z]) => (
        <mesh key={`${x}${z}`} geometry={box} material={mat} scale={[2.2, 0.05, 0.08]} position={[x, 2.9, z]} />
      ))}
    </Appear>
  );
}

function GlassCabin({ w, d, position }: { w: number; d: number; position: [number, number, number] }) {
  const h = 2.7;
  const frame = "#1b1a19";
  return (
    <group position={position}>
      <mesh geometry={box} scale={[w, h, d]} position={[0, h / 2, 0]}>
        <meshPhysicalMaterial color="#cfe3ea" transparent opacity={0.18} roughness={0.05} metalness={0} depthWrite={false} />
      </mesh>
      {[
        [-w / 2, d / 2],
        [w / 2, d / 2],
        [-w / 2, -d / 2],
        [w / 2, -d / 2],
      ].map(([x, z], i) => (
        <mesh key={i} geometry={box} scale={[0.05, h, 0.05]} position={[x, h / 2, z]}>
          <meshStandardMaterial color={frame} />
        </mesh>
      ))}
      <mesh geometry={box} scale={[w, 0.05, 0.05]} position={[0, h, d / 2]}>
        <meshStandardMaterial color={frame} />
      </mesh>
      <mesh geometry={box} scale={[w, 0.05, 0.05]} position={[0, h, -d / 2]}>
        <meshStandardMaterial color={frame} />
      </mesh>
    </group>
  );
}

function Partitions({ p }: { p: MotionValue<number> }) {
  return (
    <group>
      {[-4.5, -1.5, 1.5].map((x, i) => (
        <Appear key={x} p={p} at={0.46 + i * 0.03} from="bottom" position={[x + 0.0, 0, -3.6]}>
          <GlassCabin w={2.8} d={2.4} position={[0, 0, 0]} />
        </Appear>
      ))}
      <Appear p={p} at={0.54} from="bottom" position={[5.2, 0, -3.1]}>
        <GlassCabin w={3.2} d={3.4} position={[0, 0, 0]} />
      </Appear>
    </group>
  );
}

function Desk({ position, rot = 0 }: { position: [number, number, number]; rot?: number }) {
  return (
    <group position={position} rotation={[0, rot, 0]}>
      <mesh geometry={box} scale={[1.4, 0.06, 0.75]} position={[0, 0.75, 0]}>
        <meshStandardMaterial color="#f1ede6" roughness={0.6} />
      </mesh>
      <mesh geometry={box} scale={[1.3, 0.7, 0.04]} position={[0, 0.38, -0.3]}>
        <meshStandardMaterial color="#d9d3c9" />
      </mesh>
      <mesh geometry={box} scale={[1.4, 0.38, 0.03]} position={[0, 0.97, -0.37]}>
        <meshStandardMaterial color="#5b6b64" roughness={0.9} />
      </mesh>
      <mesh geometry={box} scale={[0.5, 0.32, 0.03]} position={[0, 1.0, -0.2]}>
        <meshStandardMaterial color="#111" />
      </mesh>
      {/* chair */}
      <mesh geometry={box} scale={[0.5, 0.08, 0.5]} position={[0, 0.48, 0.55]}>
        <meshStandardMaterial color="#222" />
      </mesh>
      <mesh geometry={box} scale={[0.5, 0.6, 0.07]} position={[0, 0.82, 0.8]}>
        <meshStandardMaterial color="#222" />
      </mesh>
      <mesh geometry={cyl} scale={[0.04, 0.44, 0.04]} position={[0, 0.24, 0.55]}>
        <meshStandardMaterial color="#666" metalness={0.7} />
      </mesh>
    </group>
  );
}

function Furniture({ p }: { p: MotionValue<number> }) {
  const desks: { pos: [number, number, number]; rot: number }[] = [];
  [-3, -1.4, 0.2, 1.8].forEach((x) => {
    desks.push({ pos: [x, 0, 0.6], rot: 0 });
    desks.push({ pos: [x, 0, 2.3], rot: Math.PI });
  });
  return (
    <group>
      {desks.map((d, i) => (
        <Appear key={i} p={p} at={0.62 + i * 0.012} from="scale" position={d.pos}>
          <Desk position={[0, 0, 0]} rot={d.rot} />
        </Appear>
      ))}
      {/* conference table in the corner room */}
      <Appear p={p} at={0.7} from="scale" position={[5.2, 0, -3.1]}>
        <mesh geometry={box} scale={[1.2, 0.06, 2.4]} position={[0, 0.76, 0]}>
          <meshStandardMaterial color="#6b4a2f" roughness={0.5} />
        </mesh>
        <mesh geometry={box} scale={[0.6, 0.72, 1.8]} position={[0, 0.37, 0]}>
          <meshStandardMaterial color="#2a2522" />
        </mesh>
      </Appear>
      {/* reception counter */}
      <Appear p={p} at={0.72} from="bottom" position={[4.6, 0, 3]}>
        <mesh geometry={box} scale={[2.6, 1.1, 0.7]} position={[0, 0.55, 0]}>
          <meshStandardMaterial color="#efe9df" roughness={0.4} />
        </mesh>
        <mesh geometry={box} scale={[2.62, 0.06, 0.72]} position={[0, 1.12, 0]}>
          <meshStandardMaterial color="#c8a372" roughness={0.3} />
        </mesh>
      </Appear>
    </group>
  );
}

function Finishes({ p }: { p: MotionValue<number> }) {
  const plants: [number, number][] = [
    [-6.2, 4.2],
    [-6.2, -0.3],
    [3.2, 4.3],
    [6.3, 1.2],
    [-3.6, 4.3],
  ];
  return (
    <group>
      {/* brand art wall: seven vertical slats in the butterfly's colours */}
      <Appear p={p} at={0.8} from="bottom" position={[-6.85, 0, 1.6]}>
        {spectrum.map((c, i) => (
          <mesh key={c} geometry={box} scale={[0.06, 2.6, 0.32]} position={[0, 1.6, -1.6 + i * 0.42]}>
            <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.25} roughness={0.5} />
          </mesh>
        ))}
      </Appear>
      {/* rug + planters */}
      <Appear p={p} at={0.84} from="scale" position={[-0.6, 0.01, 1.45]}>
        <mesh geometry={box} scale={[7.6, 0.02, 3.4]}>
          <meshStandardMaterial color="#3b3f45" roughness={1} />
        </mesh>
      </Appear>
      {plants.map(([x, z], i) => (
        <Appear key={i} p={p} at={0.86 + i * 0.015} from="scale" position={[x, 0, z]}>
          <mesh geometry={cyl} scale={[0.28, 0.5, 0.28]} position={[0, 0.25, 0]}>
            <meshStandardMaterial color="#e7e1d6" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.95, 0]}>
            <icosahedronGeometry args={[0.5, 1]} />
            <meshStandardMaterial color="#3f7a3a" roughness={0.8} flatShading />
          </mesh>
        </Appear>
      ))}
    </group>
  );
}

function Rig({ p }: { p: MotionValue<number> }) {
  const { camera, size } = useThree();
  const target = useMemo(() => new THREE.Vector3(0, 0.9, 0), []);
  useFrame(() => {
    const k = p.get();
    const narrow = size.width < 768;
    const angle = THREE.MathUtils.lerp(0.95, 0.35, k);
    const radius = narrow ? 30 : 21;
    const height = THREE.MathUtils.lerp(15, 10, k);
    camera.position.lerp(new THREE.Vector3(Math.sin(angle) * radius, height, Math.cos(angle) * radius), 0.08);
    // aim left of centre on desktop so the model sits to the right of the copy
    target.set(narrow ? 0 : -4.2, narrow ? -0.6 : 0.4, narrow ? 0 : 2.2);
    camera.lookAt(target);
  });
  return null;
}

function Lights({ p }: { p: MotionValue<number> }) {
  const warm = useRef<THREE.PointLight>(null);
  useFrame(() => {
    if (warm.current) warm.current.intensity = smooth(p.get(), 0.34) * 60;
  });
  return (
    <>
      <hemisphereLight args={["#f3ede4", "#2a2622", 1.1]} />
      <directionalLight position={[8, 14, 6]} intensity={1.6} color="#fff4e6" />
      <pointLight ref={warm} position={[0, 2.6, 1]} color="#ffd9a0" distance={16} decay={1.6} />
    </>
  );
}

export default function BuildScene({ progress }: { progress: MotionValue<number> }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: "200px" });
    if (wrap.current) io.observe(wrap.current);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={wrap} className="absolute inset-0">
      <Canvas dpr={[1, 1.75]} camera={{ position: [12, 13, 12], fov: 32 }} frameloop={visible ? "always" : "never"} gl={{ antialias: true }}>
        <color attach="background" args={["#151311"]} />
        <fog attach="fog" args={["#151311", 26, 48]} />
        <Lights p={progress} />
        <Rig p={progress} />
        <Shell p={progress} />
        <Services p={progress} />
        <Lighting p={progress} />
        <Partitions p={progress} />
        <Furniture p={progress} />
        <Finishes p={progress} />
      </Canvas>
    </div>
  );
}
