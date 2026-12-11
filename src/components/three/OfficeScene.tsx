"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import type { MotionValue } from "motion/react";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { spectrum } from "@/data/site";

/**
 * Scroll-driven walk into the Vibrant Designs studio, modelled on the real
 * office: lobby → glass doors → blush logo wall and award shelves → the open
 * studio under its planted timber grid → a window onto a finished project.
 *
 * `progress` (0→1) is read every frame from a MotionValue, so scrolling never
 * re-renders React. Units are metres; the walk runs towards -z.
 */

type V3 = [number, number, number];

// camera keyframes: time on the scroll, where we stand, what we look at
const KEYS: { t: number; pos: V3; look: V3 }[] = [
  { t: 0.0, pos: [0, 1.6, 13], look: [0, 1.55, 6] },
  { t: 0.17, pos: [0, 1.6, 7.6], look: [-0.9, 1.6, 0] },
  { t: 0.33, pos: [-0.9, 1.55, 4.3], look: [-1.9, 1.6, 0] },
  { t: 0.45, pos: [1.3, 1.55, 2.6], look: [2.4, 1.5, -5] },
  { t: 0.55, pos: [2.6, 1.55, -0.4], look: [2.6, 1.5, -9] },
  { t: 0.82, pos: [2.6, 1.6, -9], look: [2.6, 1.55, -16] },
  { t: 1.0, pos: [2.6, 1.55, -13.7], look: [2.6, 1.55, -16] },
];
export const DOOR_OPEN: [number, number] = [0.05, 0.16];

const unit = new THREE.BoxGeometry(1, 1, 1);
const smooth = (x: number, a: number, b: number) => {
  const k = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};

function B({ p, s, m, r }: { p: V3; s: V3; m: THREE.Material; r?: V3 }) {
  return <mesh geometry={unit} position={p} scale={s} rotation={r} material={m} />;
}

/* ---------------- textures & materials ---------------- */

function loadTex(src: string) {
  const t = new THREE.TextureLoader().load(src);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  draw(el.getContext("2d")!);
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function useMats() {
  return useMemo(() => {
    const std = (color: string, roughness = 0.8, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) =>
      new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
    const glow = (color: string) => new THREE.MeshBasicMaterial({ color, toneMapped: false });
    const rainbow = canvasTex(8, 256, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 256);
      spectrum.forEach((s, i) => g.addColorStop(i / (spectrum.length - 1), s));
      c.fillStyle = g;
      c.fillRect(0, 0, 8, 256);
    });
    const sign = canvasTex(1024, 128, (c) => {
      c.fillStyle = "#f3eee6";
      c.font = "600 54px Manrope, Arial, sans-serif";
      c.textAlign = "center";
      c.textBaseline = "middle";
      const text = "V I B R A N T   D E S I G N S";
      c.fillText(text, 512, 68);
    });
    const shadowTex = canvasTex(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 8, 64, 64, 64);
      g.addColorStop(0, "rgba(20,12,18,0.55)");
      g.addColorStop(1, "rgba(20,12,18,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    });
    return {
      shadow: new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
      aub: std("#231a2b", 0.85),
      lobbyFloor: std("#2b2231", 0.22, 0.15),
      blush: std("#eccdc6", 0.9),
      wall: std("#f2ece3", 0.92),
      ceil: std("#f6f1ea", 0.95),
      oak: std("#cfa26b", 0.6),
      oakDeep: std("#b88a55", 0.7),
      grid: std("#c59a64", 0.7),
      darkCeil: std("#1f1a1c", 0.95),
      marble: std("#3a302d", 0.18, 0.1),
      orange: std("#dd7a2c", 0.5),
      black: std("#18161b", 0.5),
      chrome: std("#8a8790", 0.3, 0.8),
      brass: std("#b99652", 0.3, 0.9),
      blue: std("#77bce9", 0.65),
      desk: std("#f1ebe1", 0.6),
      floor: std("#d6cfc3", 0.28, 0.05),
      screen: std("#0e0d12", 0.15, 0.3),
      gold: std("#d8ae4f", 0.3, 0.8),
      book: std("#7d2c3a", 0.7),
      plantA: std("#ffffff", 0.85),
      leaf: std("#3b7f38", 0.85),
      glass: new THREE.MeshStandardMaterial({ color: "#d9eef2", roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.16, depthWrite: false }),
      film: new THREE.MeshBasicMaterial({ map: rainbow, transparent: true, opacity: 0.62, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }),
      sign: new THREE.MeshBasicMaterial({ map: sign, transparent: true, toneMapped: false }),
      warm: glow("#ffe9c4"),
      white: glow("#fff8ec"),
      strips: spectrum.map((s) => glow(s)),
    };
  }, []);
}
type Mats = ReturnType<typeof useMats>;

/* ---------------- lobby & doors ---------------- */

function Lobby({ m, p }: { m: Mats; p: MotionValue<number> }) {
  const left = useRef<THREE.Group>(null);
  const right = useRef<THREE.Group>(null);
  useFrame(() => {
    const k = smooth(p.get(), DOOR_OPEN[0], DOOR_OPEN[1]);
    if (left.current) left.current.rotation.y = k * 1.75;
    if (right.current) right.current.rotation.y = -k * 1.75;
  });
  const leaf = (dir: 1 | -1) => (
    <>
      <B p={[dir * 0.55, 1.2, 0]} s={[1.1, 2.4, 0.02]} m={m.glass} />
      <B p={[dir * 0.55, 2.42, 0]} s={[1.1, 0.06, 0.05]} m={m.black} />
      <B p={[dir * 0.55, 0.03, 0]} s={[1.1, 0.06, 0.05]} m={m.black} />
      <B p={[dir * 0.02, 1.2, 0]} s={[0.05, 2.4, 0.05]} m={m.black} />
      <B p={[dir * 1.08, 1.2, 0]} s={[0.05, 2.4, 0.05]} m={m.black} />
      <B p={[dir * 0.95, 1.15, 0.06]} s={[0.035, 1.1, 0.035]} m={m.brass} />
    </>
  );
  return (
    <group>
      {/* corridor */}
      <B p={[0, -0.05, 10]} s={[4.4, 0.1, 8.4]} m={m.lobbyFloor} />
      <B p={[0, 3.05, 10]} s={[4.4, 0.1, 8.4]} m={m.aub} />
      <B p={[-2.2, 1.5, 10]} s={[0.1, 3, 8.4]} m={m.aub} />
      <B p={[2.2, 1.5, 10]} s={[0.1, 3, 8.4]} m={m.aub} />
      {/* seven lines of light leading to the door */}
      {m.strips.map((s, i) => (
        <group key={i}>
          <B p={[-2.14, 0.5 + i * 0.3, 10]} s={[0.02, 0.022, 8.2]} m={s} />
          <B p={[2.14, 0.5 + i * 0.3, 10]} s={[0.02, 0.022, 8.2]} m={s} />
        </group>
      ))}
      {/* door wall */}
      <B p={[-1.65, 1.5, 6]} s={[1.0, 3, 0.14]} m={m.aub} />
      <B p={[1.65, 1.5, 6]} s={[1.0, 3, 0.14]} m={m.aub} />
      <B p={[0, 2.73, 6]} s={[2.3, 0.54, 0.14]} m={m.aub} />
      <mesh position={[0, 2.72, 6.08]} material={m.sign}>
        <planeGeometry args={[2.1, 0.26]} />
      </mesh>
      <group ref={left} position={[-1.13, 0, 6]}>
        {leaf(1)}
      </group>
      <group ref={right} position={[1.13, 0, 6]}>
        {leaf(-1)}
      </group>
    </group>
  );
}

/* ---------------- reception ---------------- */

function Reception({ m, logo }: { m: Mats; logo: THREE.Texture }) {
  const items = useMemo(() => {
    const out: { p: V3; s: V3; k: number }[] = [];
    let seed = 7;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    for (let row = 0; row < 4; row++)
      for (let col = 0; col < 3; col++) {
        const x = -0.55 + col * 0.73 + (rnd() - 0.5) * 0.2;
        const y = 0.98 + row * 0.5;
        const h = 0.16 + rnd() * 0.2;
        out.push({ p: [x, y + h / 2, 0.22], s: [0.14 + rnd() * 0.12, h, 0.05], k: Math.floor(rnd() * 3) });
      }
    return out;
  }, []);
  return (
    <group>
      <B p={[0, -0.05, 3]} s={[8, 0.1, 6.2]} m={m.floor} />
      <B p={[0, 3.05, 3]} s={[8, 0.1, 6.2]} m={m.ceil} />
      <B p={[-4, 1.5, 3]} s={[0.1, 3, 6.2]} m={m.wall} />
      <B p={[4, 1.5, 3]} s={[0.1, 3, 6.2]} m={m.wall} />
      {/* wall beside the doors, seen from inside */}
      <B p={[-3.05, 1.5, 5.9]} s={[1.9, 3, 0.06]} m={m.wall} />
      <B p={[3.05, 1.5, 5.9]} s={[1.9, 3, 0.06]} m={m.wall} />
      {/* ceiling cove */}
      <B p={[0, 2.98, 0.5]} s={[7.6, 0.02, 0.12]} m={m.warm} />
      <B p={[-3.9, 2.98, 3]} s={[0.12, 0.02, 5.4]} m={m.warm} />

      {/* blush logo wall */}
      <B p={[-2.55, 1.5, 0.02]} s={[2.9, 3, 0.1]} m={m.blush} />
      <mesh position={[-2.55, 1.72, 0.085]}>
        <circleGeometry args={[0.82, 64]} />
        <meshBasicMaterial color="#fffaf4" toneMapped={false} />
      </mesh>
      <mesh position={[-2.55, 1.72, 0.09]}>
        <planeGeometry args={[1.56, 1.53]} />
        <meshBasicMaterial map={logo} transparent toneMapped={false} />
      </mesh>
      <mesh position={[-2.55, 1.72, 0.08]}>
        <ringGeometry args={[0.82, 0.845, 64]} />
        <meshBasicMaterial color="#e6007e" toneMapped={false} />
      </mesh>

      {/* award shelving */}
      <group position={[0.05, 0, 0.02]}>
        <B p={[0, 1.5, 0.03]} s={[2.3, 3, 0.08]} m={m.oakDeep} />
        <B p={[0, 0.45, 0.22]} s={[2.3, 0.9, 0.44]} m={m.oak} />
        {[0.95, 1.45, 1.95, 2.45, 2.95].map((y) => (
          <group key={y}>
            <B p={[0, y, 0.2]} s={[2.3, 0.035, 0.36]} m={m.oak} />
            <B p={[0, y - 0.022, 0.1]} s={[2.2, 0.008, 0.02]} m={m.warm} />
          </group>
        ))}
        {[-1.13, -0.38, 0.38, 1.13].map((x) => (
          <B key={x} p={[x, 1.95, 0.2]} s={[0.035, 2.05, 0.36]} m={m.oak} />
        ))}
        {items.map((it, i) => (
          <B key={i} p={it.p} s={it.s} m={it.k === 0 ? m.gold : it.k === 1 ? m.black : m.book} />
        ))}
        <mesh position={[0.75, 1.62, 0.22]} scale={[0.1, 0.2, 0.1]} material={m.leaf}>
          <icosahedronGeometry args={[1, 1]} />
        </mesh>
      </group>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-2.3, 0.012, 1.8]} material={m.shadow}>
        <planeGeometry args={[4.4, 3.2]} />
      </mesh>
      {/* marble desk and the orange chair */}
      <B p={[-2.3, 0.78, 2.0]} s={[2.7, 0.07, 0.95]} m={m.marble} />
      <B p={[-2.3, 0.39, 2.42]} s={[2.6, 0.74, 0.06]} m={m.oak} />
      <B p={[-3.55, 0.39, 2.0]} s={[0.06, 0.74, 0.9]} m={m.oak} />
      <B p={[-1.05, 0.39, 2.0]} s={[0.06, 0.74, 0.9]} m={m.oak} />
      <B p={[-2.3, 0.2, 2.455]} s={[2.5, 0.02, 0.01]} m={m.warm} />
      <group position={[-1.15, 0, 1.0]} rotation={[0, -0.3, 0]}>
        <B p={[0, 0.5, 0]} s={[0.62, 0.14, 0.6]} m={m.orange} />
        <B p={[0, 0.98, -0.27]} s={[0.58, 0.9, 0.14]} m={m.orange} />
        <B p={[0, 1.2, -0.19]} s={[0.5, 0.02, 0.02]} m={m.black} />
        <B p={[-0.33, 0.68, 0]} s={[0.07, 0.07, 0.5]} m={m.black} />
        <B p={[0.33, 0.68, 0]} s={[0.07, 0.07, 0.5]} m={m.black} />
        <B p={[0, 0.24, 0]} s={[0.07, 0.4, 0.07]} m={m.chrome} />
        <B p={[0, 0.04, 0]} s={[0.6, 0.04, 0.6]} m={m.black} />
      </group>

      {/* threshold into the studio */}
      <B p={[2.6, 2.86, 0.02]} s={[2.8, 0.28, 0.12]} m={m.wall} />
      <B p={[1.23, 1.36, 0.02]} s={[0.06, 2.72, 0.14]} m={m.black} />
      <B p={[3.97, 1.36, 0.02]} s={[0.06, 2.72, 0.14]} m={m.black} />

      {/* planter by the entrance */}
      <B p={[3.3, 0.3, 4.6]} s={[0.5, 0.6, 0.5]} m={m.black} />
      <mesh position={[3.3, 1.05, 4.6]} scale={[0.38, 0.6, 0.38]} material={m.leaf}>
        <icosahedronGeometry args={[1, 1]} />
      </mesh>
    </group>
  );
}

/* ---------------- studio ---------------- */

function Bench({ m, x, z, len, seats }: { m: Mats; x: number; z: number; len: number; seats: number }) {
  const step = len / seats;
  return (
    <group position={[x, 0, z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} material={m.shadow}>
        <planeGeometry args={[len + 1.4, 4.2]} />
      </mesh>
      <B p={[0, 0.74, 0]} s={[len, 0.04, 1.4]} m={m.desk} />
      <B p={[0, 0.94, 0]} s={[len - 0.1, 0.36, 0.025]} m={m.blue} />
      {[-len / 2 + 0.04, 0, len / 2 - 0.04].map((lx) => (
        <B key={lx} p={[lx, 0.37, 0]} s={[0.05, 0.72, 1.3]} m={m.desk} />
      ))}
      {Array.from({ length: seats }, (_, i) => {
        const sx = -len / 2 + step * (i + 0.5);
        return (
          <group key={i} position={[sx, 0, 0]}>
            {[1, -1].map((d) => (
              <group key={d}>
                <B p={[0, 1.02, d * 0.22]} s={[0.56, 0.33, 0.025]} m={m.screen} />
                <B p={[0, 0.82, d * 0.2]} s={[0.05, 0.14, 0.05]} m={m.black} />
                <B p={[0, 0.765, d * 0.42]} s={[0.4, 0.012, 0.13]} m={m.black} />
                <B p={[0, 0.46, d * 0.98]} s={[0.46, 0.07, 0.46]} m={m.black} />
                <B p={[0, 0.78, d * 1.2]} s={[0.44, 0.5, 0.05]} m={m.black} />
                <B p={[0, 0.22, d * 0.98]} s={[0.05, 0.42, 0.05]} m={m.chrome} />
              </group>
            ))}
          </group>
        );
      })}
    </group>
  );
}

function Plants({ m }: { m: Mats }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const N = 520;
  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    let seed = 11;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    let i = 0;
    while (i < N) {
      // clusters hang from the grid, with a few long vines
      const cx = -3.4 + rnd() * 11.8;
      const cz = -0.8 - rnd() * 14.6;
      const n = 4 + Math.floor(rnd() * 7);
      for (let j = 0; j < n && i < N; j++, i++) {
        const vine = rnd() > 0.8;
        const sy = vine ? 0.16 + rnd() * 0.2 : 0.06 + rnd() * 0.07;
        const sx = vine ? 0.035 + rnd() * 0.03 : 0.07 + rnd() * 0.08;
        o.position.set(cx + (rnd() - 0.5) * 0.8, 2.74 - sy * 0.9 - rnd() * 0.06, cz + (rnd() - 0.5) * 0.8);
        o.scale.set(sx, sy, sx);
        o.rotation.set(0, rnd() * 3, 0);
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
        mesh.setColorAt(i, c.setHSL(0.29 + rnd() * 0.06, 0.62 + rnd() * 0.2, 0.05 + rnd() * 0.08));
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, []);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, N]} material={m.plantA} frustumCulled={false}>
      <icosahedronGeometry args={[1, 1]} />
    </instancedMesh>
  );
}

function Studio({ m, art, butterfly, hero }: { m: Mats; art: THREE.Texture[]; butterfly: THREE.Texture; hero: THREE.Texture }) {
  const dome = useMemo(() => new THREE.SphereGeometry(0.34, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), []);
  const rows = [-2.6, -5.4, -8.2, -11.0, -13.6];
  const X0 = -4;
  const X1 = 9;
  const cx = (X0 + X1) / 2;
  const w = X1 - X0;
  return (
    <group>
      <B p={[cx, -0.05, -8]} s={[w, 0.1, 16.1]} m={m.floor} />
      <B p={[cx, 3.25, -8]} s={[w, 0.1, 16.1]} m={m.darkCeil} />
      <B p={[X0, 1.6, -8]} s={[0.1, 3.3, 16.1]} m={m.wall} />
      <B p={[X1, 1.6, -8]} s={[0.1, 3.3, 16.1]} m={m.wall} />
      {/* wall shared with reception, studio side */}
      <B p={[-1.4, 1.6, -0.06]} s={[5.2, 3.3, 0.06]} m={m.wall} />
      <B p={[6.5, 1.6, -0.03]} s={[5.0, 3.3, 0.12]} m={m.wall} />

      {/* timber grid ceiling */}
      {Array.from({ length: 20 }, (_, i) => (
        <B key={`x${i}`} p={[cx, 2.84, -0.5 - i * 0.8]} s={[w, 0.16, 0.05]} m={m.grid} />
      ))}
      {Array.from({ length: 16 }, (_, i) => (
        <B key={`z${i}`} p={[X0 + 0.5 + i * 0.8, 2.84, -8]} s={[0.05, 0.16, 16]} m={m.grid} />
      ))}
      <Plants m={m} />

      {/* pendants */}
      {rows.flatMap(() => [-1.6, 0.4, 5.3]).map((x, i) => {
        const z = rows[Math.floor(i / 3)];
        return (
          <group key={i} position={[x, 2.05, z]}>
            <mesh geometry={dome} material={m.black} />
            <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} material={m.white}>
              <circleGeometry args={[0.3, 24]} />
            </mesh>
            <B p={[0, 0.58, 0]} s={[0.012, 0.5, 0.012]} m={m.black} />
          </group>
        );
      })}

      {/* benches either side of the aisle */}
      {rows.map((z) => (
        <group key={z}>
          <Bench m={m} x={-1.1} z={z} len={4.6} seats={3} />
          <Bench m={m} x={5.3} z={z} len={2.4} seats={2} />
        </group>
      ))}

      {/* rainbow-glass cabins along the right */}
      <group position={[7.1, 0, -8]}>
        <B p={[0, 1.36, 0]} s={[0.02, 2.72, 15.6]} m={m.glass} />
        <mesh position={[0.012, 1.2, 0]} rotation={[0, Math.PI / 2, 0]} material={m.film}>
          <planeGeometry args={[15.6, 1.5]} />
        </mesh>
        <B p={[0, 2.74, 0]} s={[0.07, 0.07, 15.6]} m={m.black} />
        <B p={[0, 0.04, 0]} s={[0.07, 0.07, 15.6]} m={m.black} />
        {Array.from({ length: 11 }, (_, i) => (
          <B key={i} p={[0, 1.36, -7.8 + i * 1.56]} s={[0.06, 2.72, 0.06]} m={m.black} />
        ))}
        {[-5.2, 0, 5.2].map((z) => (
          <group key={z} position={[1.0, 0, z]}>
            <B p={[0, 0.74, 0]} s={[1.0, 0.05, 2.0]} m={m.oak} />
            <B p={[0, 0.37, 0]} s={[0.5, 0.72, 0.1]} m={m.black} />
          </group>
        ))}
        {[-2.6, 2.6].map((z) => (
          <B key={z} p={[1.0, 1.5, z]} s={[2.0, 3.0, 0.08]} m={m.wall} />
        ))}
      </group>

      {/* framed projects on the left wall */}
      {art.map((t, i) => (
        <group key={i} position={[X0 + 0.07, 1.6, -3.2 - i * 4.2]} rotation={[0, Math.PI / 2, 0]}>
          <B p={[0, 0, 0]} s={[2.5, 1.5, 0.04]} m={m.black} />
          <mesh position={[0, 0, 0.025]}>
            <planeGeometry args={[2.4, 1.4]} />
            <meshBasicMaterial map={t} toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* butterflies on the columns */}
      {[-6.8, -12.2].map((z, i) => (
        <group key={z}>
          <B p={[1.55, 1.42, z]} s={[0.3, 2.84, 0.3]} m={m.wall} />
          <mesh position={[1.71, 1.75, z]} rotation={[0, Math.PI / 2, i ? -0.15 : 0.12]}>
            <planeGeometry args={[0.46, 0.41]} />
            <meshBasicMaterial map={butterfly} transparent toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* end wall: a window onto a finished project */}
      <B p={[cx, 1.6, -16.02]} s={[w, 3.3, 0.1]} m={m.wall} />
      <B p={[2.6, 1.55, -15.95]} s={[4.74, 2.72, 0.06]} m={m.black} />
      <mesh position={[2.6, 1.55, -15.9]}>
        <planeGeometry args={[4.6, 2.5875]} />
        <meshBasicMaterial map={hero} toneMapped={false} />
      </mesh>
    </group>
  );
}

/* ---------------- camera ---------------- */

function Rig({ p }: { p: MotionValue<number> }) {
  const { camera, size } = useThree();
  const [posC, lookC] = useMemo(
    () => [
      new THREE.CatmullRomCurve3(KEYS.map((k) => new THREE.Vector3(...k.pos)), false, "catmullrom", 0.4),
      new THREE.CatmullRomCurve3(KEYS.map((k) => new THREE.Vector3(...k.look)), false, "catmullrom", 0.4),
    ],
    [],
  );
  const mouse = useRef({ x: 0, y: 0, sx: 0, sy: 0 });
  const vec = useRef({ look: new THREE.Vector3(), pos: new THREE.Vector3() });

  useEffect(() => {
    const move = (e: PointerEvent) => {
      mouse.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);

  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    cam.fov = size.width / size.height < 0.8 ? 78 : size.width / size.height < 1.3 ? 64 : 54;
    cam.updateProjectionMatrix();
  }, [camera, size]);

  useFrame((_, dt) => {
    const { look, pos } = vec.current;
    const t = THREE.MathUtils.clamp(p.get(), 0, 1);
    // scroll time → curve parameter, eased inside each leg
    let i = 0;
    while (i < KEYS.length - 2 && t > KEYS[i + 1].t) i++;
    const a = KEYS[i];
    const b = KEYS[i + 1];
    const local = THREE.MathUtils.clamp((t - a.t) / (b.t - a.t), 0, 1);
    const u = (i + local) / (KEYS.length - 1);
    posC.getPoint(u, pos);
    lookC.getPoint(u, look);

    const m = mouse.current;
    const k = 1 - Math.exp(-dt * 3);
    m.sx += (m.x - m.sx) * k;
    m.sy += (m.y - m.sy) * k;
    // a little head movement, fading out as the last frame fills the screen
    const free = 1 - smooth(t, 0.86, 1);
    camera.position.set(pos.x + m.sx * 0.12 * free, pos.y - m.sy * 0.05 * free + Math.sin(t * 60) * 0.012 * free, pos.z);
    look.x += m.sx * 0.5 * free;
    look.y -= m.sy * 0.25 * free;
    camera.lookAt(look);
  });
  return null;
}

function Scene({ progress, art, hero }: { progress: MotionValue<number>; art: string[]; hero: string }) {
  const m = useMats();
  const tex = useMemo(
    () => ({
      logo: loadTex("/media/brand/logo-round.webp"),
      butterfly: loadTex("/media/brand/butterfly.webp"),
      hero: loadTex(hero),
      art: art.map(loadTex),
    }),
    [art, hero],
  );
  return (
    <>
      <color attach="background" args={["#15101a"]} />
      <fog attach="fog" args={["#15101a", 14, 34]} />
      <ambientLight intensity={0.28} />
      <hemisphereLight args={["#fff4e6", "#4a3c44", 0.45]} />
      <pointLight position={[0, 2.5, 9.5]} intensity={5} distance={9} color="#c9a7ff" />
      <pointLight position={[-1.6, 2.5, 2.6]} intensity={26} distance={9} color="#ffe6c8" />
      <pointLight position={[2.4, 2.5, 3.6]} intensity={14} distance={8} color="#fff0dc" />
      <pointLight position={[2.6, 2.2, -3.5]} intensity={26} distance={11} color="#fff3e0" />
      <pointLight position={[2.6, 2.2, -8.5]} intensity={26} distance={11} color="#fff3e0" />
      <pointLight position={[2.6, 2.2, -13.5]} intensity={22} distance={11} color="#fff3e0" />
      <Environment resolution={64} frames={1}>
        <color attach="background" args={["#2a2230"]} />
        <Lightformer intensity={2.2} color="#fff1dd" position={[0, 5, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[12, 12, 1]} />
        <Lightformer intensity={1.2} color="#ffd9c2" position={[-6, 1.5, 0]} rotation={[0, Math.PI / 2, 0]} scale={[10, 3, 1]} />
        <Lightformer intensity={1.2} color="#cfe6ff" position={[6, 1.5, 0]} rotation={[0, -Math.PI / 2, 0]} scale={[10, 3, 1]} />
      </Environment>
      <Lobby m={m} p={progress} />
      <Reception m={m} logo={tex.logo} />
      <Studio m={m} art={tex.art} butterfly={tex.butterfly} hero={tex.hero} />
      <Rig p={progress} />
    </>
  );
}

export default function OfficeScene({ progress, art, hero, onReady }: { progress: MotionValue<number>; art: string[]; hero: string; onReady?: () => void }) {
  return (
    <Canvas
      className="!absolute inset-0"
      dpr={[1, 1.75]}
      camera={{ fov: 54, near: 0.1, far: 60, position: KEYS[0].pos }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 0.98;
        onReady?.();
      }}
    >
      <Scene progress={progress} art={art} hero={hero} />
    </Canvas>
  );
}
