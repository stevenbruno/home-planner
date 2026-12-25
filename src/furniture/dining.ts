import * as THREE from 'three';
import { box, cylinder, paint, shade } from '../scene/primitives';
import { cloth, wood } from './finishes';

const WALNUT = '#8a5f42';

function solid(g: THREE.Object3D, geometry: THREE.BufferGeometry, look: THREE.Material) {
  const mesh = new THREE.Mesh(geometry, look);
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}

/** A bench seat for a dining table: walnut base with drawers, a deep cushion and an upholstered channel back. */
export function banquette(g: THREE.Group, w: number, d: number, h: number, c: string) {
  const look = wood(WALNUT), fabric = cloth(c);
  const seat = Math.min(18, h * 0.55), cushion = 4;
  box(g, w - 2, 2.5, d - 3, 0, 0, -1.2, wood(shade(WALNUT, 0.7)));
  box(g, w, seat - cushion - 2.5, d - 0.6, 0, 2.5, -0.3, look, 0.15);
  const drawers = Math.max(1, Math.round(w / 24));
  for (let k = 0; k < drawers; k++) {
    const wide = w / drawers, x = -w / 2 + (k + 0.5) * wide;
    box(g, wide - 0.8, seat - cushion - 3.5, 0.5, x, 3, d / 2 - 0.4, wood(shade(WALNUT, 1.08)), 0.1);
    box(g, 5, 0.5, 0.3, x, seat - cushion - 2.4, d / 2 - 0.15, paint('#b8924f', { metalness: 0.65, roughness: 0.35 }), 0.12);
  }
  box(g, w, cushion, d - 3.6, 0, seat - cushion, 1.8, fabric, 1.5);
  box(g, w, h - seat + 2, 1, 0, seat - 2, -d / 2 + 0.5, look, 0.1);
  const channels = Math.max(2, Math.round(w / 5));
  for (let k = 0; k < channels; k++) {
    const wide = w / channels;
    box(g, wide - 0.05, h - seat + 0.4, 3.4, -w / 2 + (k + 0.5) * wide, seat - 0.6, -d / 2 + 2.5, fabric, 1.5);
  }
}

/** A dining table with rounded ends on two turned columns, so nobody straddles a leg. */
export function columnTable(g: THREE.Group, w: number, d: number, h: number, c: string) {
  const look = wood(c), top = 1.5, r = Math.min(w, d) * 0.32;
  const [x, y] = [w / 2, d / 2];
  const shape = new THREE.Shape();
  shape.moveTo(-x + r, -y);
  shape.lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0, false);
  shape.lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2, false);
  shape.lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false);
  shape.lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: top, bevelEnabled: false, curveSegments: 20 }).rotateX(-Math.PI / 2);
  const { uv, position } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / w, position.getZ(i) / d);
  solid(g, geometry, look).position.y = h - top;
  for (const s of [-1, 1]) {
    const at = s * w * 0.24;
    cylinder(g, 2.3, 2.8, h - top - 1.6, at, 1.6, 0, look, 36);
    box(g, 4.4, 1.6, d * 0.72, at, 0, 0, look, 0.6);
    box(g, 3.6, 1.2, d * 0.6, at, h - top - 1.2, 0, look, 0.3);
  }
  box(g, w * 0.48, 2.4, 1.3, 0, h * 0.36, 0, look, 0.3);

  // A bowl of oranges, a little off center.
  const bowl = new THREE.LatheGeometry([[0, 0], [1.6, 0], [2, 0.4], [4, 1.8], [4.8, 3], [4.55, 3], [3.7, 2], [0, 0.7]]
    .map(([a, b]) => new THREE.Vector2(a, b)), 48);
  solid(g, bowl, paint('#e6dccb', { roughness: 0.6, side: THREE.DoubleSide })).position.set(w * 0.06, h, 0);
  for (const [dx, up, dz] of [[-1.6, 1.4, 0.6], [1.5, 1.4, 1], [0.1, 1.4, -1.7], [0.1, 3.1, 0.2]]) {
    solid(g, new THREE.SphereGeometry(1.4, 24, 18), paint('#d0762f', { roughness: 0.7 })).position.set(w * 0.06 + dx, h + up + 0.6, dz);
  }
}

/** A walnut dining chair with a curved top rail and an upholstered seat. The color is the seat. */
export function railChair(parent: THREE.Group, w: number, d: number, h: number, c: string) {
  // Drawn 18 wide, 19 deep and 30 tall, then fitted to the piece's size.
  const g = new THREE.Group();
  g.scale.set(w / 18, h / 30, d / 19);
  parent.add(g);
  const look = wood(WALNUT);
  for (const s of [-1, 1]) {
    cylinder(g, 0.75, 0.5, 17, s * 7.6, 0, 8.2, look, 16);
    cylinder(g, 0.6, 0.55, 28.6, s * 7.6, 0, -6.6, look, 16);
    box(g, 0.8, 1.4, 14, s * 7.6, 14.4, 0.8, look, 0.2);
  }
  for (const z of [-6.6, 8.2]) box(g, 15, 1.4, 0.8, 0, 14.4, z, look, 0.2);
  box(g, 17, 2.6, 16.4, 0, 16, 1.2, cloth(c), 1.2);
  // The rail bows back between the posts.
  const rail = new THREE.Shape();
  rail.moveTo(-9, 5.2);
  rail.quadraticCurveTo(0, 13.8, 9, 5.2);
  rail.lineTo(8.2, 4.4);
  rail.quadraticCurveTo(0, 12, -8.2, 4.4);
  rail.closePath();
  const bent = new THREE.ExtrudeGeometry(rail, { depth: 5, bevelEnabled: false, curveSegments: 32 }).rotateX(-Math.PI / 2);
  solid(g, bent, look).position.y = 25;
  for (const x of [-3.2, 0, 3.2]) cylinder(g, 0.3, 0.3, 8.6, x, 17, -8.4 + Math.abs(x) * 0.12, look, 10);
}

/** A small combo guitar amplifier: a covered box, woven grille and a panel of knobs. */
export function guitarAmp(g: THREE.Group, w: number, d: number, h: number, c: string) {
  const foot = 0.7, handle = 1;
  const body = h - foot - handle;
  for (const a of [-1, 1]) for (const b of [-1, 1]) cylinder(g, 0.7, 0.7, foot, a * (w / 2 - 2), 0, b * (d / 2 - 2), '#1b1c1d', 16);
  box(g, w, body, d, 0, foot, 0, paint(c, { roughness: 0.75 }), 0.6);
  box(g, w - 2, body * 0.7, 0.2, 0, foot + 1, d / 2 - 0.12, cloth('#b9a07a'), 0.05);
  box(g, w - 2, body * 0.16, 0.2, 0, foot + body * 0.79, d / 2 - 0.12, paint('#c9ccce', { metalness: 0.5, roughness: 0.35 }), 0.05);
  for (let k = 0; k < 6; k++) {
    cylinder(g, 0.45, 0.5, 0.1, -w * 0.32 + k * w * 0.11, foot + body * 0.865, d / 2 - 0.05, '#1b1c1d', 20).rotation.x = Math.PI / 2;
  }
  cylinder(g, 0.25, 0.25, 0.1, w * 0.36, foot + body * 0.865, d / 2 - 0.05, '#c7402d', 16).rotation.x = Math.PI / 2;
  box(g, w * 0.4, 0.5, 1.2, 0, h - 0.5, 0, '#1b1c1d', 0.2);
  for (const s of [-1, 1]) box(g, 0.8, handle, 1.2, s * w * 0.19, h - handle, 0, '#1b1c1d', 0.1);
}
