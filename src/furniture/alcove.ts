import * as THREE from 'three';
import { SEAM, SHADE } from '../scene/daytime';
import { box, cylinder, paint, shade } from '../scene/primitives';
import { Books } from './books';
import { cloth, wood } from './finishes';

const WALNUT = '#8a5f42';
const BRASS = paint('#b8924f', { metalness: 0.65, roughness: 0.35 });

function solid(g: THREE.Object3D, geometry: THREE.BufferGeometry, look: THREE.Material, shadow = true) {
  const mesh = new THREE.Mesh(geometry, look);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}

/** Pleated cloth `wide` across and `h` tall, standing on y = 0, centered, with folds `deep` front to back. */
function pleats(wide: number, h: number, deep: number) {
  const folds = Math.max(2, Math.round(wide / 2.4));
  const geometry = new THREE.PlaneGeometry(wide, h, folds * 12, 10);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / wide + 0.5, v = p.getY(i) / h + 0.5;
    // Pinched at the top, fuller toward the hem.
    p.setXYZ(i, p.getX(i), v * h, (deep / 2) * (1 - 0.45 * v) * Math.sin(u * folds * Math.PI * 2 + 0.4 * Math.sin(3 * v)));
  }
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A queen bed built into a walnut alcove. The head is at the back, the foot is a slatted screen, and the open side is
 * on the right as you face the head. The color is the curtains.
 */
export function boxBed(g: THREE.Group, w: number, d: number, h: number, c: string) {
  const oak = wood(WALNUT), dark = wood(shade(WALNUT, 0.78));
  const t = 1;
  const head = -d / 2, foot = d / 2, closed = -w / 2, open = w / 2;
  const beam = 4;

  box(g, w, h, t, 0, 0, head + t / 2, oak);
  for (let x = closed + 6; x < open - 1; x += 6) box(g, 0.14, h - beam, 0.1, x, 0, head + t + 0.02, shade(WALNUT, 0.6));
  box(g, t, 44, d, closed + t / 2, 0, 0, oak);
  // Screen at the foot: solid to hide the bed from a seat, then slats that let light and air through.
  const solidTop = 46;
  box(g, w, solidTop, t, 0, 0, foot - t / 2, oak);
  const slats = Math.round(w / 3);
  for (let k = 0; k <= slats; k++) {
    box(g, 1.2, h - solidTop - beam, t, closed + 0.6 + (k * (w - 1.2)) / slats, solidTop, foot - t / 2, oak);
  }
  for (const s of [-1, 1]) box(g, 1.6, beam, d, s * (w / 2 - 0.8), h - beam, 0, dark);
  for (const s of [-1, 1]) box(g, w, beam, 1.6, 0, h - beam, s * (d / 2 - 0.8), dark);
  for (let k = 1; k < 6; k++) box(g, w - 3, 1.6, 1.6, 0, h - 3, head + (k * d) / 6, dark);

  // Three deep drawers under the mattress.
  const base = 13, inner = d - 2 * t;
  box(g, w - 3.5, base, inner, -0.8, 0, 0, dark);
  for (let k = 0; k < 3; k++) {
    const z = -inner / 2 + (k + 0.5) * inner / 3;
    box(g, 0.7, base - 3, inner / 3 - 0.6, open - 2.3, 2.2, z, oak, 0.1);
    box(g, 0.5, 0.6, 7, open - 1.7, base - 3.4, z, BRASS, 0.2);
  }

  const sheet = cloth('#efe8dc'), duvet = cloth('#e3d8c6'), wool = cloth('#b98a3e');
  const bedWidth = w - 2.6, x = -0.2;
  box(g, bedWidth, 9.5, inner - 0.6, x, base, 0, sheet, 2.5);
  box(g, bedWidth, 4.6, inner - 22, x, base + 7.6, 10.5, duvet, 2.2);
  box(g, bedWidth, 1.8, 9, x, base + 10.9, -inner / 2 + 25, sheet, 0.9);
  box(g, bedWidth + 0.1, 5, 17, x, base + 7.9, inner / 2 - 14, wool, 1.9);
  for (const s of [-1, 1]) {
    const pillow = box(g, 27, 16, 6, x + s * 14.6, base + 8.6, -inner / 2 + 5.4, sheet, 2.8);
    pillow.rotation.x = -0.3;
    const front = box(g, 22, 13, 5, x + s * 13.6, base + 8.8, -inner / 2 + 11, cloth(s < 0 ? '#a8532f' : '#6f7350'), 2.4);
    front.rotation.x = -0.42;
  }

  // A book shelf above sitting height, with two reading lights under it.
  const shelf = 62;
  if (h > shelf + 18) {
    box(g, w - 3, 1.2, 7, 0, shelf, head + t + 3.5, oak, 0.1);
    const books = new Books();
    books.fill(closed + 3, closed + w * 0.62, shelf + 1.2, 10, head + t + 6.6, 6, 733, true);
    books.addTo(g);
    for (const s of [-1, 1]) {
      cylinder(g, 0.25, 0.25, 4, s * w * 0.27, shelf - 4, head + 4.5, BRASS, 12);
      cylinder(g, 1.2, 2.7, 4.2, s * w * 0.27, shelf - 8, head + 4.5, SHADE, 32).castShadow = false;
    }
  }

  // Linen curtains drawn back to each end of the open side.
  const linen = cloth(c), drop = h - beam - 1.4;
  const rail = cylinder(g, 0.35, 0.35, d - 2.4, open - 0.9, h - beam - 0.9 - (d - 2.4) / 2, 0, BRASS, 12);
  rail.rotation.x = Math.PI / 2;
  for (const [wide, at] of [[13, head + 8], [17, foot - 10]]) {
    const curtain = solid(g, pleats(wide, drop, 1.6), linen);
    curtain.rotation.y = Math.PI / 2;
    curtain.position.set(open - 0.9, 0.4, at);
  }
}

/** A desk with bookshelves built up the wall above it. */
export function deskLibrary(g: THREE.Group, w: number, d: number, h: number, c: string) {
  const look = wood(c), back = wood(shade(c, 0.74));
  const top = 29, deep = Math.min(10, d);
  const rear = -d / 2 + deep / 2;
  box(g, w, 1.4, d, 0, top - 1.4, 0, look, 0.3);
  for (const s of [-1, 1]) {
    box(g, 1, top - 1.4, d - 2, s * (w / 2 - 0.5), 0, -1, look, 0.1);
    box(g, 1, h - top, deep, s * (w / 2 - 0.5), top, rear, look, 0.1);
  }
  box(g, w - 1, 3.4, 0.7, 0, top - 4.8, d / 2 - 1.2, look, 0.1);
  box(g, 6, 0.5, 0.6, 0, top - 3.4, d / 2 - 0.7, BRASS, 0.2);
  box(g, w - 1, h - top, 0.4, 0, top, -d / 2 + 0.2, back);
  box(g, w, 1, deep, 0, h - 1, rear, look, 0.1);

  const first = top + 19;
  const tiers = Math.max(1, Math.round((h - 1 - first) / 13));
  const pitch = (h - 1 - first) / tiers;
  const books = new Books();
  for (let i = 0; i < tiers; i++) {
    const y = first + i * pitch;
    box(g, w - 2, 1, deep - 0.4, 0, y, rear, look, 0.1);
    const gap = i % 2 === 0 ? 0.28 : 0;
    books.fill(-w / 2 + 1.2, w / 2 - 1.2 - w * gap, y + 1, pitch - 1.6, -d / 2 + deep - 1, deep - 2, 911 + i * 7, i % 2 === 1);
    if (gap) {
      const clay = paint(i ? '#b56a45' : '#e6dccb', { roughness: 0.9 });
      const x = w / 2 - 1.2 - (w * gap) / 2;
      cylinder(g, 2.6, 1.6, 3.6, x, y + 1, rear, clay, 32);
      cylinder(g, 1, 2.6, 2.6, x, y + 4.6, rear, clay, 32);
    }
  }
  books.addTo(g);
  // A light strip hidden under the lowest shelf.
  box(g, w - 4, 0.3, 0.8, 0, first - 0.35, -d / 2 + deep - 1.4, SHADE).castShadow = false;

  box(g, 13, 0.6, 9, 0, top, 3, '#c9cccd');
  box(g, 11.7, 0.1, 4.4, 0, top + 0.58, 1.3, '#36393c', 0.05);
  box(g, 13, 8.5, 0.5, 0, top + 0.3, -2, '#2a2e31').rotation.x = -0.2;
  cylinder(g, 1.6, 1.4, 3.8, w / 2 - 6, top, 3, paint('#a8532f', { roughness: 0.5 }), 28);
}

/** A round paper lantern on a cord from the ceiling. */
export function lantern(g: THREE.Group, w: number, d: number, h: number, c: string) {
  const ball = Math.min(w * 0.92, h);
  const geometry = new THREE.SphereGeometry(1, 64, 120);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = Math.asin(THREE.MathUtils.clamp(p.getY(i), -1, 1));
    const rib = 1 - 0.012 * (0.5 + 0.5 * Math.cos(v * 34));
    p.setXYZ(i, (p.getX(i) * rib * w) / 2, ((p.getY(i) + 1) * ball) / 2, (p.getZ(i) * rib * d) / 2);
  }
  geometry.computeVertexNormals();
  solid(g, geometry, SHADE, false);
  cylinder(g, 1.4, 1.4, 0.8, 0, ball - 0.5, 0, BRASS, 24);
  if (h > ball + 1) {
    cylinder(g, 0.12, 0.12, h - ball, 0, ball, 0, c, 8);
    cylinder(g, 2.2, 2.2, 0.8, 0, h - 0.8, 0, BRASS, 28);
  }
}

/** A table lamp with a squat, ribbed paper shade on a round block of wood. The color is the wood. */
export function paperLamp(g: THREE.Group, w: number, d: number, h: number, c: string) {
  const deep = d / w;
  const turned = (points: THREE.Vector2[], look: THREE.Material, shadow = true, from = 0, sweep = Math.PI * 2, steps = 96) => {
    const mesh = solid(g, new THREE.LatheGeometry(points, steps, from, sweep), look, shadow);
    mesh.scale.z = deep;
    return mesh;
  };

  // The block has a softly rounded upper edge and stands on dark felt.
  const wide = w * 0.328, block = h * 0.24, felt = Math.min(0.12, h / 40), round = Math.min(wide, block) * 0.22;
  const edge = Array.from({ length: 9 }, (_, k) => {
    const a = (k / 8) * Math.PI / 2;
    return new THREE.Vector2(wide - round + round * Math.cos(a), block - round + round * Math.sin(a));
  });
  turned([new THREE.Vector2(wide, felt), ...edge, new THREE.Vector2(0, block)], wood(c));
  turned([new THREE.Vector2(0, 0), new THREE.Vector2(wide - 0.06, 0), new THREE.Vector2(wide - 0.06, felt)], paint('#221d1a', { roughness: 1 }));

  // Half of the shade's outline, from its lower to its upper opening: a rounded box more than a ball.
  const outline: THREE.Vector2[] = [];
  for (let k = 0; k <= 400; k++) {
    const a = THREE.MathUtils.lerp(-1.54, 1.54, k / 400);
    outline.push(new THREE.Vector2(Math.cos(a) ** 0.38, Math.sign(a) * Math.abs(Math.sin(a)) ** 0.38));
  }
  const open = outline.filter((p) => p.x >= 0.39);
  const low = block + h * 0.006, tall = h - low, high = open.at(-1)!.y;
  const swell = 0.007 * w;
  const curve = open.map(({ x, y }) => new THREE.Vector2(x * (w / 2 - swell), low + swell + ((y / high + 1) / 2) * (tall - 2 * swell)));
  const along = [0];
  for (let k = 1; k < curve.length; k++) along.push(along[k - 1] + curve[k].distanceTo(curve[k - 1]));
  const at = (share: number) => {
    const want = share * along.at(-1)!;
    const k = Math.max(1, along.findIndex((v) => v >= want - 1e-6));
    return curve[k - 1].clone().lerp(curve[k], (want - along[k - 1]) / (along[k] - along[k - 1]));
  };

  // Paper swells out between the wires.
  const wires = 27, fine = 6;
  const paper: THREE.Vector2[] = [];
  for (let k = 0; k <= wires * fine; k++) {
    const share = k / (wires * fine);
    const [a, b] = [at(Math.max(0, share - 0.004)), at(Math.min(1, share + 0.004))];
    const out = new THREE.Vector2(b.y - a.y, a.x - b.x).normalize();
    paper.push(at(share).addScaledVector(out, swell * Math.sin((Math.PI * (k % fine)) / fine)));
  }
  turned(paper, SHADE, false);
  const thin = 0.0032 * w;
  for (let k = 0; k <= wires; k++) {
    const { x, y } = at(k / wires);
    const wire = solid(g, new THREE.TorusGeometry(x, thin, 5, 72).rotateX(Math.PI / 2), SEAM, false);
    wire.position.y = Math.min(y, h - thin);
    wire.scale.z = deep;
  }
  // Strips where the sheets of paper overlap.
  const raised = paper.map((p) => new THREE.Vector2(Math.min(w / 2, p.x + 0.0012 * w), p.y));
  for (let k = 0; k < 8; k++) turned(raised, SEAM, false, (k / 8) * Math.PI * 2 + 0.25, 0.065, 3);
  // Seen from above, the opening is bright rather than hollow.
  turned([new THREE.Vector2(at(1).x * 1.05, h - h * 0.05), new THREE.Vector2(0, h - h * 0.05)], SHADE, false);
}

/** A low table with a pebble-shaped top on three stout legs. */
export function pebbleTable(g: THREE.Group, w: number, d: number, h: number, c: string) {
  const look = wood(c), thick = Math.min(2.2, h / 4);
  const outline: [number, number][] = [[-1, 0.05], [-0.72, -0.78], [0, -0.86], [0.62, -0.98], [1, -0.2], [0.8, 0.68], [0.1, 0.8], [-0.55, 0.98]];
  const points = new THREE.CatmullRomCurve3(outline.map(([x, y]) => new THREE.Vector3(x, y, 0)), true).getPoints(120);
  const shape = new THREE.Shape(points.map(({ x, y }) => new THREE.Vector2(x * 20, y * 12)));
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: thick - 0.8, bevelEnabled: true, bevelSize: 0.5, bevelThickness: 0.4, bevelSegments: 5,
  }).rotateX(-Math.PI / 2);
  // Fitted to the piece's size, so the footprint is exact whatever the curve does.
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  geometry.translate(-(min.x + max.x) / 2, -min.y, -(min.z + max.z) / 2);
  geometry.scale(w / (max.x - min.x), thick / (max.y - min.y), d / (max.z - min.z));
  const uv = geometry.attributes.uv, p = geometry.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / w, p.getZ(i) / d);
  geometry.computeVertexNormals();
  solid(g, geometry, look).position.y = h - thick;
  const r = Math.min(w, d) * 0.1;
  for (const [x, z] of [[-0.28, 0.16], [0.27, 0.2], [0.05, -0.24]]) cylinder(g, r, r * 0.86, h - thick, x * w, 0, z * d, look, 36);
}

/** One floor-length curtain panel on its own short length of brass rail. */
export function drape(g: THREE.Group, w: number, d: number, h: number, c: string) {
  const linen = solid(g, pleats(w - 1, h - 1.2, Math.min(d - 0.6, 2.6)), cloth(c));
  linen.position.z = 0.2;
  cylinder(g, 0.4, 0.4, w, 0, h - 0.8 - w / 2, 0.2, BRASS, 16).rotation.z = Math.PI / 2;
  box(g, 0.6, 0.6, d, 0, h - 1.1, 0, BRASS);
}

/** A freestanding screen of upright slats that divides a room without closing it off. */
export function slatScreen(g: THREE.Group, w: number, d: number, h: number, c: string) {
  const look = wood(c), rail = Math.min(2.4, h / 12);
  box(g, w, rail, d, 0, 0, 0, look, 0.15);
  box(g, w, rail * 0.7, d, 0, h - rail * 0.7, 0, look, 0.15);
  const slats = Math.max(2, Math.round(w / 2.8));
  for (let k = 0; k <= slats; k++) {
    box(g, 1.1, h - rail * 1.7, d * 0.7, -w / 2 + 0.55 + (k * (w - 1.1)) / slats, rail, 0, look, 0.08);
  }
}
