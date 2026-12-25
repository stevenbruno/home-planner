import * as THREE from 'three';
import { cloth, wood } from './finishes';
import { box, cylinder, paint, shade, slab } from '../scene/primitives';

const SIDES = [-1, 1];
const { lerp, smoothstep } = THREE.MathUtils;

/** Black wire crossing on the diagonal, see-through between the strands. */
function wire() {
  const size = 32;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const strand = Math.min(...[x + y, x - y + size].map((v) => Math.abs((v % size) - size / 2)));
      pixels.fill(255, (y * size + x) * 4, (y * size + x) * 4 + 3);
      pixels[(y * size + x) * 4 + 3] = strand < 4 ? 255 : 0;
    }
  }
  const map = new THREE.DataTexture(pixels, size, size);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(52, 18);
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.anisotropy = 8;
  map.needsUpdate = true;
  return map;
}
const MESH = paint('#25282a', { map: wire(), transparent: true, side: THREE.DoubleSide, roughness: 0.6 });

/** A surface through a grid of points, where u and v run from 0 to 1. */
function surface(g: THREE.Object3D, look: THREE.Material, at: (u: number, v: number) => [number, number, number]) {
  const geometry = new THREE.PlaneGeometry(1, 1, 16, 5);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) position.setXYZ(i, ...at(uv.getX(i), uv.getY(i)));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, look);
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
}

interface Leather {
  kind: 'loafer' | 'oxford' | 'boot';
  color: string;
  suede?: boolean;
}

/** One leather shoe or ankle boot, 9.2 long, pointing along +x with its sole on y = 0. */
function leatherShoe(g: THREE.Object3D, { kind, color, suede }: Leather) {
  const x = (t: number) => -4.6 + 9.2 * t;
  const sole = (t: number) => 0.4 + 0.45 * (1 - smoothstep(t, 0.25, 0.6));
  const half = (t: number) => lerp(1.15, 1.48, smoothstep(t, 0.3, 0.68))
    * Math.sqrt(Math.min(1, t / 0.12)) * Math.sqrt(1 - Math.max(0, (t - 0.68) / 0.32) ** 2.6);
  const rise = (t: number) => lerp(2.5, 1.05, smoothstep(t, 0.38, 0.88));
  // Everything ahead of the foot opening is closed.
  const throat = kind === 'loafer' ? 0.5 : 0.4;
  const look = suede ? cloth(color) : paint(color, { roughness: 0.38, side: THREE.DoubleSide });
  const seam = paint(shade(color, 0.72), { roughness: 0.45, side: THREE.DoubleSide });
  const rubber = paint(suede ? '#b08a5c' : '#231d1a', { side: THREE.DoubleSide });

  /** The upper from one point along the shoe to another, swollen slightly for straps and seams. */
  const upper = (from: number, to: number, swell: number, m: THREE.Material) => {
    for (const s of SIDES) {
      surface(g, m, (u, v) => {
        const t = lerp(from, to, u);
        const reach = v * (Math.PI / 2) * lerp(0.6, 1, smoothstep(t, throat - 0.1, throat));
        return [
          x(t),
          sole(t) + swell * rise(t) * Math.sin(reach) ** 0.8,
          s * swell * half(t) * Math.max(0, Math.cos(reach)) ** 0.6,
        ];
      });
    }
  };
  upper(0, 1, 1, look);
  surface(g, paint('#8d6a4c', { side: THREE.DoubleSide }), (t, v) => [x(t), sole(t) + 0.08, (v * 2 - 1) * half(t) * 0.95]);

  // A welted sole with a stacked heel under the back.
  for (const y of [-0.35, 0]) surface(g, rubber, (t, v) => [x(t), sole(t) + y, (v * 2 - 1) * half(t) * 1.07]);
  for (const s of SIDES) {
    surface(g, rubber, (t, v) => [x(t), sole(t) - 0.35 * v, s * half(t) * 1.07]);
    surface(g, rubber, (u, v) => [x(u * 0.28), sole(u * 0.28) * v, s * half(u * 0.28) * 1.05]);
  }

  if (kind === 'loafer') upper(0.56, 0.66, 1.05, seam);
  if (kind === 'oxford') {
    upper(0.79, 0.81, 1.03, seam);
    for (let i = 0; i < 4; i++) {
      const t = 0.43 + i * 0.055;
      box(g, 0.16, 0.14, 1.15, x(t), sole(t) + rise(t) - 0.02, 0, seam, 0.06);
    }
  }
  if (kind === 'boot') {
    const shaft = (from: number, to: number, y0: number, y1: number, swell: number, m: THREE.Material) =>
      surface(g, m, (u, v) => {
        const a = lerp(from, to, u) * Math.PI * 2;
        const y = lerp(y0, y1, v);
        return [-2.55 + 1.9 * swell * Math.cos(a), y, 1.2 * swell * Math.sin(a)];
      });
    shaft(0, 1, 1.4, 6.6, 1, look);
    // Elastic on both sides, and a dark opening.
    for (const a of [0.25, 0.75]) shaft(a - 0.07, a + 0.07, 3, 6.3, 1.03, paint('#26231f', { side: THREE.DoubleSide }));
    surface(g, paint('#1c1815', { side: THREE.DoubleSide }), (u, v) =>
      [-2.55 + 1.85 * v * Math.cos(u * Math.PI * 2), 6.3, 1.16 * v * Math.sin(u * Math.PI * 2)]);
  }
}

interface Sneaker {
  kind: 'sneaker';
  color: string;
  stripe: string;
  sole: string;
}

/** One canvas sneaker, 10.9 long. `s` puts the stripes on its outer side. */
function sneaker(g: THREE.Object3D, s: number, o: Sneaker) {
  // A rolled toe, gum sole and padded heel, in side profile.
  slab(g, [[-5.4, 0.2], [-4.8, 0], [3.7, 0], [5.5, 0.6], [5.4, 1.2],
    [3.6, 0.9], [-5.3, 1]], -1.92, 3.84, paint(o.sole), 0.2);
  slab(g, [[-5.35, 0.85], [-5.1, 3.8], [-4.6, 4.1], [-2.6, 3.5],
    [-1.2, 4.1], [2.2, 2.2], [4.9, 1.75], [5.4, 1.12], [3.6, 0.75]],
    -1.83, 3.66, cloth(o.color), 0.8);
  box(g, 2.7, 0.55, 2.15, -3.3, 3.36, 0, '#393734', 0.27);
  box(g, 0.48, 1.55, 2.9, -5.14, 2.38, 0, o.stripe, 0.23);
  for (let i = 0; i < 4; i++) {
    box(g, 0.22, 0.19, 2.36, -0.87 + i * 0.77, 3.88 - i * 0.455, 0, '#e0d6bf', 0.09);
  }
  for (let i = 0; i < 3; i++) {
    box(g, 0.41, 1.6, 0.09, -1.74 + i * 0.79, 1.3, s * 1.83, o.stripe, 0.04).rotation.z = -0.48;
  }
}

/** What stands on each shelf, bottom first, left to right. */
export const PAIRS: (Leather | Sneaker)[][] = [
  [
    { kind: 'boot', color: '#5b3a26' }, { kind: 'boot', color: '#222122' },
    { kind: 'oxford', color: '#9a6238' }, { kind: 'oxford', color: '#1f1f21' },
  ],
  [
    { kind: 'loafer', color: '#6b4028' }, { kind: 'sneaker', color: '#34455c', stripe: '#f1eee6', sole: '#f1eee6' },
    { kind: 'sneaker', color: '#8f9395', stripe: '#35383a', sole: '#eceae4' }, { kind: 'loafer', color: '#4c2226' },
  ],
  [
    { kind: 'boot', color: '#b08c62', suede: true }, { kind: 'sneaker', color: '#faf5e9', stripe: '#244e46', sole: '#b88551' },
    { kind: 'sneaker', color: '#2b2c2e', stripe: '#f1eee6', sole: '#f1eee6' }, { kind: 'oxford', color: '#6d4a33', suede: true },
  ],
];

/** Both shoes of a pair side by side on y = 0, toes toward +z. */
export function shoePair(g: THREE.Object3D, style: Leather | Sneaker) {
  for (const a of SIDES) {
    const shoe = new THREE.Group();
    shoe.position.set(a * 1.52, 0.05, 0.1);
    shoe.rotation.y = -Math.PI / 2;
    shoe.scale.setScalar(style.kind === 'sneaker' ? 0.76 : 0.92);
    g.add(shoe);
    // Turned to face forward, a shoe's +z side is on the left.
    if (style.kind === 'sneaker') sneaker(shoe, -a, style);
    else leatherShoe(shoe, style);
  }
}

/** A dark metal frame with a wood top over three sloped mesh shelves of shoes. The color is the wood. */
export function shoeShelf(g: THREE.Group, w: number, d: number, h: number, c: string) {
  // Drawn 28 wide, 31 tall and 10 deep, then fitted to the piece's size.
  const s = new THREE.Group();
  s.scale.set(w / 28, h / 31, d / 10);
  g.add(s);
  const metal = paint('#3a3d3f', { metalness: 0.3, roughness: 0.55 });
  box(s, 28, 0.7, 10, 0, 30.3, 0, wood(c), 0.12);
  for (const a of SIDES) {
    const x = a * 13.4;
    for (const b of SIDES) {
      box(s, 1, 29.8, 1, x, 0.5, b * 4.4, metal, 0.08);
      cylinder(s, 0.45, 0.4, 0.5, x, 0, b * 4.4, '#1b1c1d', 16);
    }
    for (const y of [1.3, 29.3]) box(s, 1, 1, 7.8, x, y, 0, metal, 0.08);
  }
  box(s, 25.8, 0.8, 0.8, 0, 29.5, -4.4, metal, 0.08);

  PAIRS.forEach((pairs, level) => {
    const shelf = new THREE.Group();
    shelf.position.y = 4.6 + level * 8.4;
    shelf.rotation.x = 0.1;
    s.add(shelf);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(25.8, 8.9), MESH);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    const lip = new THREE.Mesh(new THREE.PlaneGeometry(25.8, 1.5), MESH);
    lip.position.set(0, 0.75, -4.45);
    shelf.add(floor, lip);
    for (const [y, z] of [[0, 4.45], [1.5, -4.45]]) {
      cylinder(shelf, 0.25, 0.25, 25.8, 0, y - 12.9, z, metal, 12).rotation.z = Math.PI / 2;
    }
    pairs.forEach((style, k) => {
      const pair = new THREE.Group();
      pair.position.x = (k - (pairs.length - 1) / 2) * (25 / pairs.length);
      shelf.add(pair);
      shoePair(pair, style);
    });
  });
}
