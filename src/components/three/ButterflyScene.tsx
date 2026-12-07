"use client";
import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { spectrum } from "@/data/site";

/**
 * The butterfly mark, rebuilt in 3D: seven light ribbons traced along
 * Temple Fay's butterfly curve  r(t) = e^{cos t} − 2·cos 4t, each ribbon
 * slightly perturbed so they braid like the string-art logo.
 * Ribbons draw themselves in, breathe, and lean toward the pointer.
 */

const SEGMENTS = 720;

function makeCurve(k: number) {
  const pts: THREE.Vector3[] = [];
  const n = 360;
  const phase = k * 0.9;
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI * 2;
    const r =
      Math.exp(Math.cos(t)) -
      (2 + 0.07 * (k - 3)) * Math.cos(4 * t) +
      0.18 * Math.sin(3 * t + phase) +
      0.06 * k * Math.pow(Math.sin(t / 2), 5);
    const x = Math.sin(t) * r * 0.62;
    const y = Math.cos(t) * r * 0.62 - 0.25;
    const z = 0.22 * Math.sin(2 * t + phase) + (k - 3) * 0.04;
    pts.push(new THREE.Vector3(x, y, z));
  }
  return new THREE.CatmullRomCurve3(pts, true, "centripetal");
}

function Ribbon({ k, color, mobile }: { k: number; color: string; mobile: boolean }) {
  const core = useRef<THREE.Mesh>(null);
  const glow = useRef<THREE.Mesh>(null);
  const radial = mobile ? 5 : 8;
  const segs = mobile ? 420 : SEGMENTS;
  const [coreGeo, glowGeo] = useMemo(() => {
    const c = makeCurve(k);
    return [new THREE.TubeGeometry(c, segs, 0.011, radial, true), new THREE.TubeGeometry(c, segs, 0.045, radial, true)];
  }, [k, segs, radial]);
  const total = segs * radial * 6;
  const start = useRef<number | null>(null);

  useFrame(({ clock }) => {
    if (start.current === null) start.current = clock.elapsedTime;
    const t = clock.elapsedTime - start.current - k * 0.12;
    const p = THREE.MathUtils.clamp(t / 2.6, 0, 1);
    const eased = 1 - Math.pow(1 - p, 3);
    const count = Math.floor((total * eased) / (radial * 6)) * radial * 6;
    coreGeo.setDrawRange(0, count);
    glowGeo.setDrawRange(0, count);
    if (glow.current) {
      (glow.current.material as THREE.MeshBasicMaterial).opacity = 0.09 + 0.05 * Math.sin(clock.elapsedTime * 1.3 + k);
    }
  });

  return (
    <group>
      <mesh ref={core} geometry={coreGeo}>
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      <mesh ref={glow} geometry={glowGeo}>
        <meshBasicMaterial color={color} transparent opacity={0.1} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Dust({ count }: { count: number }) {
  const ref = useRef<THREE.Points>(null);
  const [geo] = useState(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 9;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 6;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 4 - 1;
      c.set(spectrum[i % spectrum.length]);
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return g;
  });
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * 0.015;
  });
  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial size={0.018} vertexColors transparent opacity={0.55} sizeAttenuation depthWrite={false} />
    </points>
  );
}

function Butterfly({ mobile }: { mobile: boolean }) {
  const group = useRef<THREE.Group>(null);
  const pointer = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const move = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);

  useFrame(({ clock }) => {
    const g = group.current;
    if (!g) return;
    const t = clock.elapsedTime;
    // wing "beat": a slow breathing scale on X, plus pointer lean
    const base = mobile ? 0.62 : 0.8;
    g.scale.set(base * (1 + Math.sin(t * 0.9) * 0.035), base, base);
    g.rotation.y = THREE.MathUtils.lerp(g.rotation.y, pointer.current.x * 0.45 + Math.sin(t * 0.25) * 0.15, 0.04);
    g.rotation.x = THREE.MathUtils.lerp(g.rotation.x, pointer.current.y * 0.25, 0.04);
    g.position.y = (mobile ? 0.15 : 0.05) + Math.sin(t * 0.6) * 0.06;
  });

  return (
    <group ref={group} rotation={[0, 0, 0]}>
      {spectrum.map((c, k) => (
        <Ribbon key={c} k={k} color={c} mobile={mobile} />
      ))}
    </group>
  );
}

export default function ButterflyScene() {
  const wrap = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const [mobile, setMobile] = useState(false);

  useEffect(() => {
    setMobile(window.innerWidth < 768);
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0 });
    if (wrap.current) io.observe(wrap.current);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={wrap} className="absolute inset-0">
      <Canvas
        dpr={[1, mobile ? 1.5 : 1.75]}
        camera={{ position: [0, 0, mobile ? 6.6 : 5], fov: 40 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        frameloop={visible ? "always" : "never"}
      >
        <Butterfly mobile={mobile} />
        <Dust count={mobile ? 220 : 520} />
      </Canvas>
    </div>
  );
}
