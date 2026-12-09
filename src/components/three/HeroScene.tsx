"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { spectrum } from "@/data/site";

/**
 * Landing scene: the rainbow butterfly draws itself, then opens like a window
 * onto a full-bleed project photograph. Every few seconds the next project
 * arrives through a new butterfly-shaped opening edged in spectrum light.
 *
 * One full-screen shader does the photography + butterfly mask; the ribbons
 * are drawn on top in the same world space so the two stay aligned.
 */

export type Slide = { src: string; ratio: number };

const CURVE = 0.62; // curve -> world scale inside the butterfly group
const CURVE_Y = -0.25;
const HOLD = 6.5; // seconds each photo is shown
const OPEN = 2.1; // seconds a butterfly opening takes
const MAX_SCALE = 22;

const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/* ---------------- ribbons ---------------- */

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
    pts.push(new THREE.Vector3(Math.sin(t) * r * CURVE, Math.cos(t) * r * CURVE + CURVE_Y, 0.22 * Math.sin(2 * t + phase) + (k - 3) * 0.04));
  }
  return new THREE.CatmullRomCurve3(pts, true, "centripetal");
}

function Ribbon({ k, color, mobile, state }: { k: number; color: string; mobile: boolean; state: React.RefObject<SceneState> }) {
  const radial = mobile ? 5 : 8;
  const segs = mobile ? 420 : 720;
  const [coreGeo, glowGeo] = useMemo(() => {
    const c = makeCurve(k);
    return [new THREE.TubeGeometry(c, segs, 0.011, radial, true), new THREE.TubeGeometry(c, segs, 0.045, radial, true)];
  }, [k, segs, radial]);
  const coreMat = useRef<THREE.MeshBasicMaterial>(null);
  const glowMat = useRef<THREE.MeshBasicMaterial>(null);
  const total = segs * radial * 6;

  useFrame(({ clock }) => {
    const s = state.current;
    const t = s.t - k * 0.12;
    const p = clamp01(t / 2.4);
    const eased = 1 - Math.pow(1 - p, 3);
    const count = Math.floor((total * eased) / (radial * 6)) * radial * 6;
    coreGeo.setDrawRange(0, count);
    glowGeo.setDrawRange(0, count);
    if (coreMat.current) coreMat.current.opacity = s.ribbonAlpha;
    if (glowMat.current) glowMat.current.opacity = (0.09 + 0.05 * Math.sin(clock.elapsedTime * 1.3 + k)) * s.ribbonAlpha;
  });

  return (
    <group>
      <mesh geometry={coreGeo}>
        <meshBasicMaterial ref={coreMat} color={color} transparent toneMapped={false} />
      </mesh>
      <mesh geometry={glowGeo}>
        <meshBasicMaterial ref={glowMat} color={color} transparent opacity={0.1} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}


/* ---------------- "paint it real" brush ---------------- */

/**
 * A small offscreen canvas holds where the visitor has painted (white) and
 * slowly fades back to black. The shader shows the real photo where it is white
 * and the blueprint elsewhere. When nobody paints, a ghost brush traces the
 * butterfly so touch visitors still see the effect.
 */
function usePaintMask(enabled: boolean, el: HTMLCanvasElement, mobile: boolean) {
  return useMemo(() => {
    if (!enabled || typeof document === "undefined") return null;
    const cv = document.createElement("canvas");
    const W = mobile ? 192 : 320;
    cv.width = W;
    cv.height = W;
    const ctx = cv.getContext("2d")!;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, W);
    const texture = new THREE.CanvasTexture(cv);
    texture.minFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;

    let last: { x: number; y: number } | null = null;
    let lastMove = -10;
    let clock = 0;
    let ghostT = 0;
    let ghostLast: { x: number; y: number } | null = null;

    const dab = (x: number, y: number, r: number) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, "rgba(255,255,255,0.85)");
      g.addColorStop(0.55, "rgba(255,255,255,0.6)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };
    const stroke = (a: { x: number; y: number }, b: { x: number; y: number }, r: number) => {
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      const n = Math.max(1, Math.ceil(d / (r * 0.3)));
      for (let i = 1; i <= n; i++) dab(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n, r);
    };

    const onMove = (e: PointerEvent) => {
      const rc = el.getBoundingClientRect();
      const x = ((e.clientX - rc.left) / rc.width) * cv.width;
      const y = ((e.clientY - rc.top) / rc.height) * cv.height;
      if (x < 0 || y < 0 || x > cv.width || y > cv.height) {
        last = null;
        return;
      }
      const p = { x, y };
      const r = cv.width * (mobile ? 0.15 : 0.1);
      if (last) stroke(last, p, r);
      else dab(x, y, r);
      last = p;
      lastMove = clock;
      ghostLast = null;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onMove, { passive: true });

    return {
      texture,
      dispose() {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerdown", onMove);
        texture.dispose();
      },
      active: () => clock - lastMove < 1.5,
      step(dt: number, on: boolean, aspect: number) {
        clock += dt;
        // keep brush circles round on screen
        const H = Math.max(64, Math.round(cv.width / aspect));
        if (cv.height !== H) {
          cv.height = H;
          ctx.fillStyle = "#000";
          ctx.fillRect(0, 0, cv.width, H);
          texture.dispose();
        }
        ctx.fillStyle = `rgba(0,0,0,${Math.min(0.12, dt * 0.3)})`;
        ctx.fillRect(0, 0, cv.width, cv.height);
        if (on && clock - lastMove > 2.5) {
          ghostT += dt * 0.55;
          const t = ghostT;
          const r = Math.exp(Math.cos(t)) - 2 * Math.cos(4 * t) + 0.18 * Math.sin(3 * t + 2.7);
          const sc = cv.height * 0.085;
          const p = { x: cv.width / 2 + Math.sin(t) * r * sc, y: cv.height * 0.48 - Math.cos(t) * r * sc };
          if (ghostLast) stroke(ghostLast, p, cv.width * (mobile ? 0.1 : 0.06));
          ghostLast = p;
        }
        texture.needsUpdate = true;
      },
    };
  }, [enabled, el, mobile]);
}

/* ---------------- backdrop shader ---------------- */

const vert = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const frag = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uA; uniform sampler2D uB;
uniform float uHasA; uniform float uHasB;
uniform float uAspA; uniform float uAspB; uniform float uAsp;
uniform float uZoomA; uniform float uZoomB;
uniform vec2 uHalf; uniform vec2 uCenter; uniform float uScale;
uniform float uFill; uniform float uRim; uniform float uDone; uniform float uPx;
uniform vec2 uPointer; uniform float uTime;
uniform vec3 uSpec[7];
uniform sampler2D uMask; uniform float uPaint; uniform vec2 uTexA; uniform vec2 uTexB; uniform vec2 uRes;

// blueprint: Sobel edges of the photo drawn as white ink on prussian-blue paper
float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
float edges(sampler2D t, vec2 uv, vec2 px) {
  float tl = lum(texture2D(t, uv + px * vec2(-1.0, 1.0)).rgb), tc = lum(texture2D(t, uv + px * vec2(0.0, 1.0)).rgb), tr = lum(texture2D(t, uv + px * vec2(1.0, 1.0)).rgb);
  float ml = lum(texture2D(t, uv + px * vec2(-1.0, 0.0)).rgb), mr = lum(texture2D(t, uv + px * vec2(1.0, 0.0)).rgb);
  float bl = lum(texture2D(t, uv + px * vec2(-1.0, -1.0)).rgb), bc = lum(texture2D(t, uv + px * vec2(0.0, -1.0)).rgb), br = lum(texture2D(t, uv + px * vec2(1.0, -1.0)).rgb);
  float gx = (tr + 2.0 * mr + br) - (tl + 2.0 * ml + bl);
  float gy = (tl + 2.0 * tc + tr) - (bl + 2.0 * bc + br);
  return smoothstep(0.24, 0.42, length(vec2(gx, gy)));
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
}
// a real cyanotype sheet: prussian-blue paper, white ink, drafting grid, frame and crop marks
vec3 blueprint(vec3 photo, float e, vec3 paper) {
  vec2 fc = gl_FragCoord.xy / uRes.y;
  float mott = vnoise(fc * 7.0) * 0.6 + vnoise(fc * 23.0) * 0.4;
  vec3 col = paper * (0.86 + mott * 0.26);
  vec3 ink = vec3(0.86, 0.94, 1.0);
  vec2 g = fc * 48.0;
  vec2 fg = abs(fract(g) - 0.5); vec2 mg = abs(fract(g / 5.0) - 0.5);
  float grid = (1.0 - smoothstep(0.0, 0.045, min(fg.x, fg.y))) * 0.06 + (1.0 - smoothstep(0.0, 0.016, min(mg.x, mg.y))) * 0.12;
  // tonal hatching so volumes read like a drafted elevation
  float l = lum(photo);
  float hatch = step(0.5, fract((gl_FragCoord.x + gl_FragCoord.y) / 7.0)) * smoothstep(0.35, 0.08, l) * 0.045;
  // frame: double border inset from the sheet edge, plus corner crop marks
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 dpx = min(uv, 1.0 - uv) * uRes;
  float m1 = 22.0, m2 = 30.0;
  float frame = (1.0 - smoothstep(0.0, 1.2, abs(min(dpx.x, dpx.y) - m1))) * 0.5
              + (1.0 - smoothstep(0.0, 0.8, abs(min(dpx.x, dpx.y) - m2))) * 0.28;
  frame *= step(m1 - 2.0, min(dpx.x, dpx.y) + 2.0);
  float ink2 = clamp(e, 0.0, 1.0);
  float grain = 0.85 + hash(gl_FragCoord.xy) * 0.15;
  return col + ink * (grid + hatch + frame) + ink * ink2 * 0.92 * grain;
}

vec2 cover(vec2 uv, float imgAsp, float zoom, vec2 drift) {
  vec2 s = uAsp > imgAsp ? vec2(1.0, imgAsp / uAsp) : vec2(uAsp / imgAsp, 1.0);
  return (uv - 0.5) * s / zoom + 0.5 + drift;
}
float rr(float t) { return exp(cos(t)) - 2.0 * cos(4.0 * t) + 0.18 * sin(3.0 * t + 2.7); }
vec3 spec(float a) {
  float x = fract(a) * 7.0; int i = int(floor(x)); float f = fract(x);
  vec3 c0 = uSpec[0]; vec3 c1 = uSpec[1];
  for (int k = 0; k < 7; k++) { if (k == i) { c0 = uSpec[k]; c1 = uSpec[k == 6 ? 0 : k + 1]; } }
  return mix(c0, c1, smoothstep(0.0, 1.0, f));
}

void main() {
  vec2 w = (vUv * 2.0 - 1.0) * uHalf;
  vec2 q = (w - uCenter) / max(uScale, 1e-4);
  q.y -= ${CURVE_Y.toFixed(2)};
  q /= ${CURVE.toFixed(2)};
  float th = atan(q.x, q.y);
  float rp = length(q);
  float lim = max(rr(th), -rr(th + 3.14159265));
  lim = max(lim, 1.15 - length(q * vec2(4.0, 1.0)) * 1.0);   // the body
  float d = (lim - rp) * ${CURVE.toFixed(2)} * uScale;        // world-units distance, + inside
  float edge = uPx * 1.5;
  float inside = smoothstep(-edge, edge, d);

  // aubergine backdrop
  vec2 c = vUv - vec2(0.5, 0.55);
  vec3 bg = mix(vec3(0.17, 0.10, 0.21), vec3(0.085, 0.06, 0.11), smoothstep(0.0, 0.75, length(c * vec2(uAsp, 1.0))));

  vec2 drift = uPointer * 0.012;
  vec3 a = uHasA > 0.5 ? texture2D(uA, cover(vUv, uAspA, uZoomA, drift)).rgb : bg;
  vec3 b = uHasB > 0.5 ? texture2D(uB, cover(vUv, uAspB, uZoomB, drift)).rgb : bg;

  if (uPaint > 0.001) {
    // the design: line drawing everywhere the visitor has not painted yet
    vec3 paper = vec3(0.07, 0.25, 0.52);
    vec3 bpA = uHasA > 0.5 ? blueprint(a, edges(uA, cover(vUv, uAspA, uZoomA, drift), 1.7 / uTexA), paper) : bg;
    vec3 bpB = uHasB > 0.5 ? blueprint(b, edges(uB, cover(vUv, uAspB, uZoomB, drift), 1.7 / uTexB), paper) : bg;
    float pm = smoothstep(0.12, 0.4, texture2D(uMask, vUv).r);
    float k = uPaint * (1.0 - pm);
    a = mix(a, bpA, k);
    b = mix(b, bpB, k);
    // spectrum glow where reality meets the drawing
    float seam = smoothstep(0.02, 0.18, pm) * (1.0 - smoothstep(0.18, 0.5, pm));
    a += spec(vUv.x * 0.8 + vUv.y * 0.4 - uTime * 0.08) * seam * uPaint * 0.7;
    b += spec(vUv.x * 0.8 + vUv.y * 0.4 - uTime * 0.08) * seam * uPaint * 0.7;
  }

  float m = max(inside * uFill, uDone);
  vec3 col = mix(a, b, m);

  // spectrum rim just outside the opening
  float band = uPx * 10.0 + 0.02 * uScale;
  float rim = exp(-max(-d, 0.0) / band) * (1.0 - inside) + exp(-max(d, 0.0) / (band * 0.6)) * inside * 0.55;
  vec3 rc = spec(th / 6.2831853 + 0.5 + uTime * 0.03);
  col += rc * rim * uRim * 0.9;

  gl_FragColor = vec4(col, 1.0);
}
`;

type SceneState = {
  t: number; // seconds since intro start
  ribbonAlpha: number;
  index: number; // photo currently shown as A
};

function useTextures(slides: Slide[], mobile: boolean) {
  const [tex] = useState(() => slides.map(() => null as THREE.Texture | null));
  const [, force] = useState(0);
  useEffect(() => {
    const loader = new THREE.TextureLoader();
    let alive = true;
    slides.forEach((s, i) => {
      loader.load(`${s.src}-${mobile ? 768 : 1600}.webp`, (t) => {
        if (!alive) return;
        t.colorSpace = THREE.SRGBColorSpace;
        t.minFilter = THREE.LinearFilter;
        t.generateMipmaps = false;
        tex[i] = t;
        force((v) => v + 1);
      });
    });
    return () => {
      alive = false;
    };
  }, [slides, mobile, tex]);
  return tex;
}

function Scene({ slides, mobile, skipIntro, onSlide, paint }: { slides: Slide[]; mobile: boolean; skipIntro: boolean; onSlide: (i: number) => void; paint: boolean }) {
  const { camera, size, gl } = useThree();
  const brush = usePaintMask(paint, gl.domElement, mobile);
  useEffect(() => () => brush?.dispose(), [brush]);
  const group = useRef<THREE.Group>(null);
  const tex = useTextures(slides, mobile);
  const state = useRef<SceneState>({ t: skipIntro ? 2.6 : 0, ribbonAlpha: 1, index: -1 });
  const pointer = useRef(new THREE.Vector2());
  const seq = useRef({ phase: "intro" as "intro" | "hold" | "open", start: 0, next: 0 });

  const baseScale = mobile ? 0.56 : 0.66;
  const center = useMemo(() => new THREE.Vector2(0, mobile ? 0.35 : 0.12), [mobile]);

  const uniforms = useMemo(
    () => ({
      uA: { value: null as THREE.Texture | null },
      uB: { value: null as THREE.Texture | null },
      uHasA: { value: 0 },
      uHasB: { value: 0 },
      uAspA: { value: 1.5 },
      uAspB: { value: 1.5 },
      uAsp: { value: 1 },
      uZoomA: { value: 1 },
      uZoomB: { value: 1 },
      uHalf: { value: new THREE.Vector2(1, 1) },
      uCenter: { value: center.clone() },
      uScale: { value: baseScale },
      uFill: { value: 0 },
      uRim: { value: 0 },
      uDone: { value: 0 },
      uPx: { value: 0.003 },
      uPointer: { value: new THREE.Vector2() },
      uTime: { value: 0 },
      uSpec: { value: spectrum.map((c) => new THREE.Color(c)) },
      uMask: { value: null as THREE.Texture | null },
      uPaint: { value: 0 },
      uTexA: { value: new THREE.Vector2(1600, 1000) },
      uTexB: { value: new THREE.Vector2(1600, 1000) },
      uRes: { value: new THREE.Vector2(1, 1) },
    }),
    [center, baseScale],
  );

  const material = useMemo(
    () => new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false }),
    [uniforms],
  );
  useEffect(() => () => material.dispose(), [material]);

  useEffect(() => {
    const move = (e: PointerEvent) => pointer.current.set((e.clientX / window.innerWidth) * 2 - 1, -((e.clientY / window.innerHeight) * 2 - 1));
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);

  const aspectOf = (i: number) => {
    const img = tex[i]?.image as { width?: number; height?: number } | undefined;
    return img?.width && img?.height ? img.width / img.height : slides[i].ratio || 1.5;
  };

  useFrame((_, dt) => {
    const s = state.current;
    const u = uniforms;
    const cam = camera as THREE.PerspectiveCamera;
    s.t += Math.min(dt, 0.1);
    const halfH = cam.position.z * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    u.uHalf.value.set(halfH * cam.aspect, halfH);
    u.uAsp.value = size.width / size.height;
    u.uPx.value = (2 * halfH) / size.height;
    u.uTime.value += dt;
    u.uPointer.value.lerp(pointer.current, 0.04);
    u.uRes.value.set(size.width, size.height);
    const sizeOf = (t: THREE.Texture | null, v: THREE.Vector2) => {
      const im = t?.image as { width?: number; height?: number } | undefined;
      if (im?.width && im.height) v.set(im.width, im.height);
    };
    sizeOf(u.uA.value, u.uTexA.value);
    sizeOf(u.uB.value, u.uTexB.value);
    if (brush) {
      u.uMask.value = brush.texture;
      // the design appears once the first photo has fully opened
      const target = seq.current.phase === "intro" ? 0 : 1;
      u.uPaint.value += (target - u.uPaint.value) * Math.min(1, dt * 0.9);
      brush.step(dt, seq.current.phase !== "intro", size.width / size.height);
    }

    const sq = seq.current;
    let scale = baseScale;

    if (sq.phase === "intro") {
      // 0–2.6 draw · 2.4–3.4 photo fills the wings · 3.6–5.6 wings open to full bleed
      const ready = !!tex[0];
      if (!ready && s.t > 3.2) s.t = 3.2; // wait for the first photo
      u.uHasA.value = 0;
      u.uHasB.value = ready ? 1 : 0;
      if (ready) {
        u.uB.value = tex[0];
        u.uAspB.value = aspectOf(0);
      }
      u.uFill.value = easeInOut(clamp01((s.t - 2.4) / 1.0));
      const o = easeInOut(clamp01((s.t - 3.6) / 2.0));
      scale = baseScale + (MAX_SCALE - baseScale) * o * o;
      u.uZoomB.value = 1.25 - 0.2 * o;
      u.uRim.value = clamp01((s.t - 2.6) / 0.6) * (1 - clamp01((o - 0.55) / 0.45));
      s.ribbonAlpha = 1 - clamp01(o / 0.16);
      u.uDone.value = clamp01((o - 0.8) / 0.2);
      if (o >= 1) {
        sq.phase = "hold";
        sq.start = s.t;
        s.index = 0;
        u.uA.value = tex[0];
        u.uAspA.value = aspectOf(0);
        u.uHasA.value = 1;
        u.uHasB.value = 0;
        u.uDone.value = 0;
        u.uFill.value = 0;
        u.uRim.value = 0;
        u.uZoomA.value = 1.05;
        s.ribbonAlpha = 0;
        onSlide(0);
      }
    } else if (sq.phase === "hold") {
      const e = s.t - sq.start;
      u.uZoomA.value = 1.05 + e * 0.008; // slow push-in
      scale = 0;
      const nxt = (s.index + 1) % slides.length;
      // while someone is painting, keep the current photo
      if (brush && brush.active()) sq.start = Math.max(sq.start, s.t - HOLD + 2);
      if (e > (brush ? HOLD + 3 : HOLD) && tex[nxt]) {
        sq.phase = "open";
        sq.start = s.t;
        sq.next = nxt;
        u.uB.value = tex[nxt];
        u.uAspB.value = aspectOf(nxt);
        u.uHasB.value = 1;
        u.uFill.value = 1;
        onSlide(nxt);
      }
    } else {
      const e = (s.t - sq.start) / OPEN;
      const o = easeInOut(clamp01(e));
      u.uZoomA.value += dt * 0.008;
      u.uZoomB.value = 1.2 - 0.15 * o;
      scale = 0.05 + MAX_SCALE * o * o;
      u.uRim.value = Math.sin(Math.PI * clamp01(e * 1.4)) * 0.9;
      u.uDone.value = clamp01((o - 0.82) / 0.18);
      if (e >= 1) {
        s.index = sq.next;
        u.uA.value = u.uB.value;
        u.uAspA.value = u.uAspB.value;
        u.uZoomA.value = u.uZoomB.value;
        u.uHasB.value = 0;
        u.uDone.value = 0;
        u.uRim.value = 0;
        sq.phase = "hold";
        sq.start = s.t;
      }
    }

    u.uScale.value = scale;
    const g = group.current;
    if (g) {
      g.visible = s.ribbonAlpha > 0.001;
      g.scale.setScalar(scale);
      g.position.set(center.x, center.y, 0);
    }
  });

  return (
    <>
      <mesh frustumCulled={false} renderOrder={-1} material={material}>
        <planeGeometry args={[2, 2]} />
      </mesh>
      <group ref={group}>
        {spectrum.map((c, k) => (
          <Ribbon key={c} k={k} color={c} mobile={mobile} state={state} />
        ))}
      </group>
    </>
  );
}

export default function HeroScene({ slides, onSlide, skipIntro, paint = false }: { slides: Slide[]; onSlide: (i: number) => void; skipIntro: boolean; paint?: boolean }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const [mobile] = useState(() => typeof window !== "undefined" && window.innerWidth < 768);

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0 });
    if (wrap.current) io.observe(wrap.current);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={wrap} className="absolute inset-0">
      <Canvas
        dpr={[1, mobile ? 1.5 : 1.75]}
        camera={{ position: [0, 0, mobile ? 6.6 : 5], fov: 40 }}
        gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
        frameloop={visible ? "always" : "never"}
      >
        <Scene slides={slides} mobile={mobile} skipIntro={skipIntro} onSlide={onSlide} paint={paint} />
      </Canvas>
    </div>
  );
}
