import * as THREE from 'three';
import { box, shade } from '../scene/primitives';

const PER_INCH = 6;
const KEEP = 12;
const looks = new Map<string, THREE.MeshStandardMaterial>();

const rgb = (hex: string) => [1, 3, 5].map(k => parseInt(hex.slice(k, k + 2), 16));
const IVORY = rgb('#e2d5bd'), INK = rgb('#2f3d4b'), RUST = rgb('#a9583d'), GOLD = rgb('#c49a5e'), BLUE = rgb('#5f7889');

/** Smooth noise, for uneven dye and worn patches. */
function noise(x: number, y: number) {
  const at = (i: number, j: number) => {
    const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const i = Math.floor(x), j = Math.floor(y);
  const u = THREE.MathUtils.smoothstep(x - i, 0, 1), v = THREE.MathUtils.smoothstep(y - j, 0, 1);
  const { lerp } = THREE.MathUtils;
  return lerp(lerp(at(i, j), at(i + 1, j), u), lerp(at(i, j + 1), at(i + 1, j + 1), u), v);
}

const mod = (a: number, n: number) => ((a % n) + n) % n;

/** The color at a point measured from the center: a runs along the rug's long side, b across it. */
type Dye = (a: number, b: number) => number[];

/** A faded Persian pattern: rosette border, scattered field and stepped medallions down the long axis. */
function persian(w: number, d: number, color: string): Dye {
  const field = rgb(color);
  const warm = field[0] > field[2] + 25;
  // Ivory motifs vanish on a pale field, so there the color moves into the motifs and border.
  const pale = Math.min(...field) > 150;
  const [accent, edging, petal] = pale ? [RUST, BLUE, BLUE] : warm ? [GOLD, INK, IVORY] : [RUST, RUST, IVORY];
  const long = Math.max(w, d), short = Math.min(w, d);
  const border = short * 0.15;
  const innerLong = long - 2 * border, innerShort = short - 2 * border;
  const medallions = Math.max(1, Math.round(innerLong / innerShort / 1.7));
  const span = innerLong / medallions;
  const step = innerLong / Math.max(1, Math.round(innerLong / 5));
  const rise = innerShort / Math.max(1, Math.round(innerShort / 5));

  const flower = (x: number, y: number, r: number) =>
    Math.hypot(x, y) / (r * (0.72 + 0.28 * Math.cos(4 * Math.atan2(y, x))));

  return (a, b) => {
    const [endGap, sideGap] = [long / 2 - Math.abs(a), short / 2 - Math.abs(b)];
    const e = Math.min(endGap, sideGap);
    if (e < 0.7) return IVORY;
    if (e < 1.3) return INK;
    if (e < border) {
      const t = (e - 1.3) / (border - 1.3);
      if (t < 0.13 || t > 0.87) return IVORY;
      if (t < 0.18 || t > 0.82) return INK;
      const along = sideGap < endGap ? a : b;
      const pitch = border * 0.85;
      const x = mod(along, pitch) - pitch / 2, y = (t - 0.5) * (border - 1.3);
      const f = flower(x, y, pitch * 0.34);
      if (f < 0.35) return edging === INK ? RUST : GOLD;
      if (f < 1) return IVORY;
      return Math.abs(Math.abs(x) - pitch / 2) < 0.28 && Math.abs(y) < border * 0.14 ? GOLD : edging;
    }
    // Stepped diamonds, snapped to a coarse knot grid.
    const x = Math.round((mod(a + innerLong / 2, span) - span / 2) / 0.6) * 0.6;
    const y = Math.round(b / 0.6) * 0.6;
    const q = Math.abs(x) / (span * 0.43) + Math.abs(y) / (innerShort * 0.44);
    if (q < 1) {
      if (q > 0.94) return IVORY;
      if (q > 0.88) return INK;
      if (q > 0.62) return flower(mod(a, 3.4) - 1.7, mod(b, 3.4) - 1.7, 1.1) < 1 ? IVORY : accent;
      if (q > 0.56) return IVORY;
      if (q > 0.26) return flower(x, y, innerShort * 0.2) < 1 ? GOLD : INK;
      return q > 0.2 ? IVORY : accent;
    }
    const f = flower(mod(a + innerLong / 2, step) - step / 2, mod(b + innerShort / 2, rise) - rise / 2, 1.35);
    return f < 0.4 ? accent : f < 1 ? petal : field;
  };
}

/** Lanes of short stripes down the long axis, each lane half a step off the next and dyed its own shade. */
function striped(w: number, d: number, color: string): Dye {
  const long = Math.max(w, d), short = Math.min(w, d);
  const main = new THREE.Color(color);
  const mix = (other: string, t: number) => rgb(`#${main.clone().lerp(new THREE.Color(other), t).getHexString()}`);
  const deep = mix('#7d1f16', 0.35), rust = mix('#b8683c', 0.6), rose = mix('#dba58c', 0.72), peach = mix('#e8b48f', 0.85);
  // Each lane drifts from one shade to another along its length.
  const shades = [[peach, rose], [deep, rose], [rose, rust], [rust, deep], [deep, rust], [rose, peach]];
  const lanes = Math.max(2, Math.round(short / 11));
  const lane = short / lanes;
  const pitch = long / Math.max(4, Math.round(long / 2.3));
  const ground = rgb('#eaddcf');

  return (a, b) => {
    const e = Math.min(long / 2 - Math.abs(a), short / 2 - Math.abs(b));
    if (e < 0.35) return rgb('#cfa793');
    const k = Math.min(lanes - 1, Math.floor((b + short / 2) / lane));
    const t = a / long + 0.5;
    // Stripes swell and thin along the lane.
    const weight = 0.47 + 0.12 * Math.sin(t * 5 + k * 2.1);
    const at = mod(a + (k % 2 ? pitch / 2 : 0), pitch) / pitch;
    if (Math.abs(at - 0.5) > weight / 2) return ground;
    const [from, to] = shades[k % shades.length];
    const stripe = Math.floor((a + (k % 2 ? pitch / 2 : 0)) / pitch);
    const drift = THREE.MathUtils.clamp(0.5 - 0.5 * Math.cos(t * 5.5 + k) + 0.35 * (noise(stripe * 1.7 + 50, k * 3 + 50) - 0.5), 0, 1);
    return from.map((v, n) => v + (to[n] - v) * drift);
  };
}

/** Thick ribs of braided jute across the rug, with a pair of dark bands near each end. */
function jute(w: number, d: number, color: string): Dye {
  const long = Math.max(w, d), short = Math.min(w, d);
  const straw = rgb(color), dark = rgb('#4a4038');
  return (a, b) => {
    const end = long / 2 - Math.abs(a);
    const rib = Math.floor(a / 0.8);
    const knot = Math.floor(b / 1.1 + (rib % 2) * 0.5);
    const band = (end > 5 && end < 6.8) || (end > 7.8 && end < 8.8);
    const base = band && noise(rib * 5.3 + 70, knot * 3.7 + 70) > 0.12 ? dark : straw;
    // Each braid is lit on its crown and dark in the gaps.
    const ridge = Math.sin(Math.PI * mod(a, 0.8) / 0.8) * (0.6 + 0.4 * Math.sin(Math.PI * mod(b / 1.1 + (rib % 2) * 0.5, 1)));
    const edge = Math.min(end, short / 2 - Math.abs(b)) < 0.8 ? 0.85 : 1;
    const tone = edge * (0.62 + 0.4 * ridge + 0.3 * (noise(rib * 2.9 + 30, knot * 1.9 + 30) - 0.5));
    return base.map((v) => v * tone);
  };
}

/** Knots a dye pattern into a rug. Vintage ones are the most worn. */
function weave(kind: string, draw: (w: number, d: number, color: string) => Dye, w: number, d: number, color: string) {
  const key = [kind, w, d, color].join();
  const known = looks.get(key);
  if (known) return known;
  const dye = draw(w, d, color);
  const fade = kind === 'vintage' ? 1 : 0.3;

  const nx = Math.max(8, Math.min(1024, Math.round(w * PER_INCH)));
  const ny = Math.max(8, Math.min(1024, Math.round(d * PER_INCH)));
  const pixels = new Uint8Array(nx * ny * 4);
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const x = ((i + 0.5) / nx - 0.5) * w, y = ((j + 0.5) / ny - 0.5) * d;
      const c = w >= d ? dye(x, y) : dye(y, x);
      const worn = fade * (0.1 + 0.32 * noise(x / 9 + 40, y / 9 + 40) * noise(x / 2 + 90, y / 2 + 90));
      const tone = 0.93 + 0.1 * noise(x / 14 + 20, y * 1.3 + 20) + 0.04 * ((i + j) % 2);
      const k = (j * nx + i) * 4;
      for (let n = 0; n < 3; n++) pixels[k + n] = Math.min(255, (c[n] + (IVORY[n] - c[n]) * worn) * tone);
      pixels[k + 3] = 255;
    }
  }
  const map = new THREE.DataTexture(pixels, nx, ny);
  map.colorSpace = THREE.SRGBColorSpace;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.anisotropy = 8;
  map.needsUpdate = true;
  const look = new THREE.MeshStandardMaterial({ map, roughness: 1 });
  looks.set(key, look);
  // Each size needs its own drawing. Drop the oldest so resizing does not pile them up.
  if (looks.size > KEEP) {
    const [oldest, stale] = looks.entries().next().value!;
    stale.map?.dispose();
    stale.dispose();
    looks.delete(oldest);
  }
  return look;
}

const rug = (kind: string, draw: (w: number, d: number, color: string) => Dye) =>
  (g: THREE.Group, w: number, d: number, _h: number, color: string) => {
    box(g, w, 0.45, d, 0, 0.12, 0, shade(color, 0.7));
    const top = new THREE.Mesh(new THREE.PlaneGeometry(w, d), weave(kind, draw, w, d, color));
    top.rotation.x = -Math.PI / 2;
    top.position.y = 0.62;
    top.receiveShadow = true;
    g.add(top);
  };

export const vintageRug = rug('vintage', persian);
export const juteRug = rug('jute', jute);
export const stripedRug = rug('striped', striped);
