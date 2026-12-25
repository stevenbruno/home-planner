import * as THREE from 'three';
import { SHADE } from '../scene/daytime';
import { box, cylinder, paint, shade } from '../scene/primitives';
import { Books } from './books';
import { cloth, wood } from './finishes';
import { pottedPlant } from './potted';

const WALNUT = '#8a5f42';

function solid(g: THREE.Object3D, geometry: THREE.BufferGeometry, look: THREE.Material) {
  const mesh = new THREE.Mesh(geometry, look);
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}

/** A button-tufted seat cushion with a scalloped cord around its edges, centered on x and z and standing on y = 0. */
function tuftedCushion(g: THREE.Object3D, w: number, d: number, h: number, c: string) {
  const fabric = cloth(c), cord = cloth(shade(c, 0.86));
  const rim = h - 1;
  box(g, w - 0.8, rim, d - 0.8, 0, 0, 0, fabric, 0.7);

  const across = Math.max(2, Math.round(w / 8)), deep = Math.max(2, Math.round(d / 8));
  const geometry = new THREE.PlaneGeometry(w - 0.8, d - 0.8, across * 14, deep * 14).rotateX(-Math.PI / 2);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / (w - 0.8) + 0.5, v = p.getZ(i) / (d - 0.8) + 0.5;
    // Soft squares that puff up between the seams, and fall away at the edge.
    const puff = Math.abs(Math.sin(u * across * Math.PI) * Math.sin(v * deep * Math.PI)) ** 0.42;
    const edge = Math.min(1, Math.min(u, 1 - u) * w * 0.7, Math.min(v, 1 - v) * d * 0.7);
    p.setY(i, rim - 0.15 + 1.15 * edge * (0.25 + 0.75 * puff));
  }
  geometry.computeVertexNormals();
  solid(g, geometry, fabric);
  for (let i = 1; i < across; i++) for (let k = 1; k < deep; k++) {
    const button = solid(g, new THREE.SphereGeometry(0.42, 16, 10), cord);
    button.scale.y = 0.5;
    button.position.set((i / across - 0.5) * (w - 0.8), rim + 0.2, (k / deep - 0.5) * (d - 0.8));
  }

  // The cord ripples in and out as it runs around the cushion.
  const [x, z] = [w / 2 - 0.55, d / 2 - 0.55];
  const corners: [number, number][] = [[-x, -z], [x, -z], [x, z], [-x, z]];
  for (const y of [0.5, rim - 0.1]) {
    const points: THREE.Vector3[] = [];
    corners.forEach(([ax, az], n) => {
      const [bx, bz] = corners[(n + 1) % 4];
      const long = Math.hypot(bx - ax, bz - az), steps = Math.round(long / 1.5) * 4;
      for (let i = 0; i < steps; i++) {
        const t = i / steps, ripple = 0.22 * Math.sin((i / 4) * Math.PI * 2);
        points.push(new THREE.Vector3(ax + (bx - ax) * t, y + ripple, az + (bz - az) * t));
      }
    });
    solid(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), points.length * 2, 0.3, 7, true), cord);
  }
}

/**
 * A built-in seat to curl up on: books under a thick walnut plank, a tufted cushion, a paneled back, and shelves above
 * head height with a brass reading light under them. The color is the cushion.
 */
export function readingNook(g: THREE.Group, w: number, d: number, h: number, c: string) {
  const look = wood(WALNUT), inside = wood(shade(WALNUT, 0.74));
  const brass = paint('#b8924f', { metalness: 0.65, roughness: 0.35 });
  const back = -d / 2, t = 1.1;
  const plank = 12.4, seat = 14.2, first = Math.min(58, h * 0.64);
  const books = new Books();

  // The base: an open row for books, set back a little under the plank.
  box(g, w - 2, 2, d - 4, 0, 0, -1, wood(shade(WALNUT, 0.62)));
  box(g, w, 1, d - 1.4, 0, 2, -0.7, look, 0.08);
  box(g, w - 1, plank - 3, 0.8, 0, 3, d / 2 - 12, inside);
  const bays = Math.max(1, Math.round(w / 22));
  const pitch = (w - t) / bays;
  for (let i = 0; i <= bays; i++) {
    const end = i === 0 || i === bays;
    const deep = end ? d - 1.4 : 10.4;
    box(g, t, plank - 3, deep, -w / 2 + t / 2 + i * pitch, 3, d / 2 - 1.4 - deep / 2, look, 0.06);
    if (i === bays) break;
    const a = -w / 2 + t + i * pitch;
    books.fill(a + 0.2, a + pitch - t - 0.2, 3, plank - 3.6, d / 2 - 2, 8, 2203 + i * 31, i % 2 === 1);
  }
  box(g, w, seat - plank, d, 0, plank, 0, look, 0.3);

  const cushion = new THREE.Group();
  cushion.position.set(0, seat, 0.6);
  g.add(cushion);
  tuftedCushion(cushion, w - 1, d - 2.4, 4.4, c);

  // The back: boards from the seat to the top.
  const boards = Math.max(4, Math.round(w / 4.4));
  box(g, w, h - seat, 0.5, 0, seat, back + 0.25, inside);
  for (let i = 0; i < boards; i++) {
    const wide = w / boards;
    box(g, wide - 0.16, first - seat, 0.5, -w / 2 + (i + 0.5) * wide, seat, back + 0.7, look, 0.12);
  }

  // Shelves, shallow enough to sit forward of.
  const reach = Math.min(9.5, d * 0.4), mid = back + reach / 2;
  const tiers = Math.max(1, Math.round((h - t - first) / 11.4));
  const rise = (h - t - first) / tiers;
  for (const s of [-1, 1]) box(g, t, h - first, reach, (s * (w - t)) / 2, first, mid, look, 0.08);
  box(g, w, t, reach + 0.4, 0, h - t, mid + 0.2, look, 0.12);
  for (let k = 0; k < tiers; k++) {
    const y = first + k * rise;
    box(g, w - 0.1, t, reach, 0, y, mid, look, 0.08);
    const [a, b] = [-w / 2 + t + 0.3, w / 2 - t - 0.3];
    // The clear stretch swaps ends from shelf to shelf.
    const gap = k === tiers - 1 ? 0 : w * 0.24;
    const right = k % 2 === 0;
    books.fill(right ? a : a + gap, right ? b - gap : b, y + t, rise - t - 0.7, back + reach - 0.8, 7, 2311 + k * 13, !gap);
    if (!gap) continue;
    const spot = new THREE.Group();
    spot.position.set((right ? b : a) + (right ? -gap / 2 : gap / 2), y + t, mid + 0.4);
    g.add(spot);
    if (right) {
      pottedPlant(spot, 0, 0, 97 + k, {
        pot: '#e6dccb', leaves: '#5f8f49', scale: 0.72, edge: reach / 2, trails: [{ x: -1.4, length: 9 }, { x: 1.8, length: 15 }],
      });
    } else {
      const clay = paint('#b56a45', { roughness: 0.85 });
      cylinder(spot, 2.7, 1.7, 3.8, 0, 0, 0, clay, 32);
      cylinder(spot, 1, 2.7, 2.6, 0, 3.8, 0, clay, 32);
    }
  }
  books.addTo(g);

  // A brass reading light on a jointed arm, over one shoulder.
  const x = -w * 0.3, y = first - 9;
  cylinder(g, 1.5, 1.5, 0.5, x, y, back + 1.2, brass, 28).rotation.x = Math.PI / 2;
  const arm = new THREE.CatmullRomCurve3([[0, 0.2, 1.3], [0, 3.2, 4], [0.6, 4, 7], [1.2, 2.2, 9]].map(([ax, ay, az]) => new THREE.Vector3(x + ax, y + ay, back + az)));
  solid(g, new THREE.TubeGeometry(arm, 24, 0.25, 10), brass);
  const head = new THREE.Group();
  head.position.set(x + 1.2, y + 2.2, back + 9);
  head.rotation.x = -0.35;
  g.add(head);
  const cone = new THREE.LatheGeometry([[0.5, 0.4], [0.9, 0], [2.7, -4]].map(([r, v]) => new THREE.Vector2(r, v)), 36);
  solid(head, cone, paint('#b8924f', { metalness: 0.65, roughness: 0.35, side: THREE.DoubleSide }));
  const glow = new THREE.Mesh(new THREE.SphereGeometry(1.5, 24, 16), SHADE);
  glow.position.y = -2.8;
  head.add(glow);
}
