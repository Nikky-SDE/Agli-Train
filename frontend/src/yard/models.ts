import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { LENGTH } from "../lib/yard";

// The coaches are modelled in code: one skin stretched over cross-sections, so the nose is a real curve.
const BODY = LENGTH - 0.08, FLOOR = 0.24, HIGH = 1.08, WIDE = 0.6;
const AROUND = 72, NOSE = 1.15;

/** Half width, floor, height and how far back, for a point `t` (0 front, 1 back) along the coach. */
function section(t: number, lead: boolean) {
  if (!lead) return { w: WIDE, low: FLOOR, high: HIGH, z: -t * BODY };
  const z = t * BODY, n = Math.min(1, z / NOSE);
  return { w: WIDE * (0.7 + 0.3 * n ** 0.45), low: FLOOR - 0.06 * (1 - n), high: HIGH * (0.3 + 0.7 * n ** 0.62), z: -z };
}
const soft = (v: number) => Math.sign(v) * Math.abs(v) ** 0.4;

/** `keep` picks cells of the skin by side position, height (0..1) and distance from the front. `out` lifts them off it. */
function skin(lead: boolean, keep: (x: number, up: number, z: number) => boolean, out = 0, along = lead ? 64 : 24) {
  const at: number[] = [], index: number[] = [];
  for (let j = 0; j <= along; j++) {
    const s = section(j / along, lead);
    for (let i = 0; i <= AROUND; i++) {
      const a = (i / AROUND) * Math.PI * 2, x = soft(Math.sin(a)), y = 0.5 + 0.5 * soft(Math.cos(a));
      at.push(x * (s.w + out), s.low - out + y * (s.high + out * 2), s.z + (lead && s.z > -NOSE ? out : 0));
    }
  }
  for (let j = 0; j < along; j++)
    for (let i = 0; i < AROUND; i++) {
      const a = ((i + 0.5) / AROUND) * Math.PI * 2, s = section((j + 0.5) / along, lead);
      if (!keep(soft(Math.sin(a)), 0.5 + 0.5 * soft(Math.cos(a)), -s.z)) continue;
      const p = j * (AROUND + 1) + i, q = p + AROUND + 1;
      index.push(p, p + 1, q, q, p + 1, q + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(index);
  return g;
}

/** The flat ends. */
function cap(t: number, lead: boolean) {
  const s = section(t, lead), shape = new THREE.Shape();
  for (let i = 0; i <= AROUND; i++) {
    const a = (i / AROUND) * Math.PI * 2, x = soft(Math.sin(a)) * s.w, y = s.low + (0.5 + 0.5 * soft(Math.cos(a))) * s.high;
    if (i) shape.lineTo(x, y); else shape.moveTo(x, y);
  }
  const g = new THREE.ShapeGeometry(shape);
  if (t) g.rotateY(Math.PI);
  return g.translate(0, 0, s.z);
}

const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const wheel = (x: number, z: number) => new THREE.CylinderGeometry(0.13, 0.13, 0.05, 14).rotateZ(Math.PI / 2).translate(x, 0.14, z);

function merge(parts: THREE.BufferGeometry[]) {
  const clean = parts.map(p => {
    const g = p.index ? p.toNonIndexed() : p;
    g.deleteAttribute("uv");
    g.computeVertexNormals();
    return g;
  });
  return mergeGeometries(clean)!;
}
/** Smooth normals for the curved skin, flat ones for the rest. */
function smooth(g: THREE.BufferGeometry) {
  g.computeVertexNormals();
  const flat = g.toNonIndexed();
  return flat;
}

function build(lead: boolean) {
  const pane = (_: number, up: number, z: number) => up > 0.6 && z > 0.16 && z < NOSE * 0.78;
  const windows = (x: number, up: number, z: number) =>
      up > 0.5 && up < 0.8 && Math.abs(x) > 0.96 && z > (lead ? NOSE + 0.1 : 0.2) && z < BODY - 0.14 && Math.floor(z / 0.085) % 5 !== 4;
  const paint = mergeGeometries([smooth(skin(lead, () => true, 0, lead ? 64 : 1)), ...[cap(0, lead), cap(1, lead)].map(g => {
    const c = g.toNonIndexed();
    c.deleteAttribute("uv");
    return c;
  })])!;
  const glass = smooth(skin(lead, windows, 0.008));
  const stripe = smooth(skin(lead, (x, up, z) => up > 0.3 && up < 0.37 && Math.abs(x) > 0.5 && z > (lead ? 0.3 : 0), 0.006));
  stripe.deleteAttribute("uv");
  const bogies = [0.42, BODY - 0.42].flatMap(z => [
    box(0.94, 0.12, 0.56, 0, 0.2, -z),
    ...[-0.44, 0.44].flatMap(x => [wheel(x, -z - 0.17), wheel(x, -z + 0.17)]),
  ]);
  const trim = merge([
    ...bogies,
    box(0.7, 0.14, 0.5, 0, 0.2, -BODY / 2), // equipment between the wheels
    ...(lead ? [] : [box(0.62, 0.07, 0.5, 0, FLOOR + HIGH + 0.02, -0.6), box(0.62, 0.07, 0.5, 0, FLOOR + HIGH + 0.02, -1.45)]), // roof units
    box(0.8, 0.8, 0.1, 0, 0.72, -LENGTH + 0.04), // gangway to the next coach
  ]);
  const lamps = lead ? merge([-0.27, 0.27].map(x => new THREE.SphereGeometry(0.06, 14, 10).scale(1.5, 0.7, 0.7).translate(x, 0.44, 0.0))) : null;
  const screen = lead ? smooth(skin(lead, (x, up, z) => pane(x, up, z) && Math.abs(x) < 0.93, 0.008)) : null;
  // Light the headlamps throw on the platform.
  const pool = lead ? new THREE.PlaneGeometry(2, 4.6).rotateX(-Math.PI / 2).translate(0, 0.345, 3.3) : null;
  return { paint, glass, stripe, trim, lamps, screen, pool };
}

let cache: { lead: ReturnType<typeof build>; car: ReturnType<typeof build> } | undefined;
export const models = () => (cache ??= { lead: build(true), car: build(false) });

// ---------- pictures painted in code, so nothing is downloaded
export function picture(width: number, height: number, paint: (g: CanvasRenderingContext2D, w: number, h: number) => void, repeat?: [number, number]) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  paint(c.getContext("2d")!, width, height);
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  if (repeat) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(...repeat);
  }
  return texture;
}

/** Speckle for ballast, frost and concrete: `low` to `high` grey levels around a base colour. */
export const speckle = (base: string, spread: number, grain: number, repeat: [number, number]) =>
  picture(256, 256, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 9000; i++) {
      const light = random() > 0.5 ? 255 : 0;
      g.fillStyle = `rgba(${light},${light},${light},${random() * spread})`;
      const s = 1 + random() * grain;
      g.fillRect(random() * w, random() * h, s, s);
    }
  }, repeat);

export const glowMap = () =>
  picture(128, 128, (g, w) => {
    const fade = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    fade.addColorStop(0, "rgba(255,255,255,.95)");
    fade.addColorStop(0.25, "rgba(255,255,255,.3)");
    fade.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = fade;
    g.fillRect(0, 0, w, w);
  });

/** Bright near the train, gone a few metres on. */
export const poolMap = () =>
  picture(64, 128, (g, w, h) => {
    const fade = g.createRadialGradient(w / 2, h, 0, w / 2, h, h);
    fade.addColorStop(0, "rgba(255,236,200,.85)");
    fade.addColorStop(0.4, "rgba(255,226,180,.28)");
    fade.addColorStop(1, "rgba(255,220,170,0)");
    g.fillStyle = fade;
    g.beginPath();
    g.moveTo(w * 0.3, h); g.lineTo(w * 0.7, h); g.lineTo(w, 0); g.lineTo(0, 0);
    g.filter = "blur(5px)";
    g.fill();
  });

/** A far facade at night with a few rooms still lit. */
export const facade = (seed: number) =>
  picture(128, 128, (g, w, h) => {
    g.fillStyle = "#0d141b";
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 10; x++) {
      const r = Math.abs(Math.sin((x * 12.9 + y * 78.2 + seed * 37.7) * 43.7)) % 1;
      if (r < 0.72) continue;
      g.fillStyle = r > 0.9 ? "#e8b36a" : "#6d5738";
      g.fillRect(6 + x * 12, 8 + y * 15, 6, 8);
    }
  });
