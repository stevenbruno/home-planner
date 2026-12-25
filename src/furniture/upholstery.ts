import * as THREE from 'three';
import { box, shade } from '../scene/primitives';
import { cloth, wood } from './finishes';
import { CATALOG } from './catalog';

const sides = [-1, 1];

// Crown the broad faces, leaving a tighter edge where the upholstery is sewn.
function cushion(g: THREE.Group, w: number, h: number, d: number, x: number, y: number, z: number,
  color: string, crown: number, upright = false) {
  const mesh = box(g, w, h, d, x, y, z, cloth(color, true), Math.min(h, d) * 0.34);
  const { position: p, normal } = mesh.geometry.attributes;
  const n = new THREE.Vector3();
  const tones = new THREE.BufferAttribute(new Float32Array(p.count * 3), 3);
  for (let i = 0; i < p.count; i++) {
    const u = 2 * p.getX(i) / w, v = upright ? 2 * p.getY(i) / h : 2 * p.getZ(i) / d;
    // Ambient occlusion at adjoining cushion edges and the seat/back crease.
    const tone = 1 - 0.34 * Math.abs(u) ** 9 - 0.27 * Math.max(0, -v) ** 5;
    tones.setXYZ(i, tone, tone, tone);
    const swell = crown * (1 - u * u) * (1 - v * v);
    n.fromBufferAttribute(normal, i);
    const slope = 4 * crown * Math.abs(upright ? n.z : n.y);
    n.x += slope * u * (1 - v * v) / w;
    if (upright) n.y += slope * v * (1 - u * u) / h;
    else n.z += slope * v * (1 - u * u) / d;
    n.normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
    if (upright) p.setZ(i, p.getZ(i) + swell * Math.sign(p.getZ(i)));
    else p.setY(i, p.getY(i) + swell * Math.sign(p.getY(i)));
  }
  mesh.geometry.setAttribute('color', tones);
  return mesh;
}

export function ceni(parent: THREE.Group, w: number, d: number, h: number, c: string) {
  const g = new THREE.Group();
  parent.add(g);
  g.scale.set(w / 83, h / 31, d / 35);
  const linen = c === CATALOG.sofa.color ? '#e5d9c9' : c;
  const walnut = wood('#815638');
  box(g, 80, 1.8, 34.8, 0, 3.4, 0, walnut, 0.25);
  for (const side of sides) {
    for (const end of sides) {
      const foot = box(g, 2.2, 4.6, 2.2, side * 39.1, 0.212, end * 15.25, walnut, 0.25);
      foot.rotation.z = side * 0.19;
      foot.rotation.x = -end * 0.13;
    }
    box(g, 5.6, 18.5, 34, 37.2 * side, 5.5, 0, cloth(linen), 1.05).rotation.z = -side * 0.14;
    cushion(g, 3.1, 13.8, 25, 33.5 * side, 10, 4, shade(linen, 0.98), 0.7).rotation.z = -side * 0.16;
  }
  box(g, 76.8, 5.8, 34.6, 0, 5, 0, cloth(shade(linen, 0.93)), 0.85);
  box(g, 69, 17, 4.4, 0, 6, -15.2, cloth(linen), 1);
  for (const i of [-1, 0, 1]) {
    cushion(g, 21.1, 5.7, 26.5, i * 21.3, 10.7, 4.15, linen, 0.65);
    cushion(g, 22.45, 18.9, 6.2, i * 22.65, 11.8, -12.4, linen, 0.9, true).rotation.x = -0.16;
  }
}

// Follow the mattress across the top and over both edges. Let the hem gather
// more than the center, with a folded band below the pillows.
function duvet(g: THREE.Group, color: string) {
  const geometry = new THREE.PlaneGeometry(2, 2, 100, 72);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = (1 - p.getY(i)) / 2;
    const a = Math.abs(u), edge = THREE.MathUtils.smoothstep(a, 0.73, 1);
    const x = Math.sign(u) * (a < 0.75 ? a * 36 : 27 + 3.54 * Math.sin((a - 0.75) * Math.PI * 2));
    const fold = 1.3 * Math.exp(-((v - 0.07) ** 2) / 0.005) - 0.6 * Math.exp(-((v - 0.15) ** 2) / 0.0005);
    const ripple = 0.17 * Math.sin(9 * u + 6 * v) + 0.08 * Math.sin(22 * u - 9 * v);
    const y = 25.2 + fold + ripple - 0.72 * a * a - 10 * edge ** 2
      - 3.4 * THREE.MathUtils.smoothstep(v, 0.95, 1) - 3.5 * (1 - THREE.MathUtils.smoothstep(v, 0, 0.03))
      + edge * Math.sin(22 * v + u);
    p.setXYZ(i, x + edge * ripple, y, -22 + 62.8 * v + 0.36 * Math.cos(11 * u));
  }
  geometry.computeVertexNormals();
  const hem = [];
  for (let i = p.count - 101; i < p.count; i++) hem.push(new THREE.Vector3().fromBufferAttribute(p, i));
  const seam = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hem), 100, 0.28, 8);
  g.add(new THREE.Mesh(seam, cloth(shade(color, 0.94))));
  const quilt = new THREE.Mesh(geometry, cloth(color));
  quilt.castShadow = quilt.receiveShadow = true;
  g.add(quilt);
}

export function bed(parent: THREE.Group, w: number, d: number, h: number, c: string) {
  const g = new THREE.Group();
  parent.add(g);
  g.scale.set(w / 62, h / 40, d / 83);
  const walnut = wood('#a16845');
  for (const s of sides) {
    box(g, 2.3, 40, 2, s * 29.85, 0, -40.5, walnut, 0.15);
    box(g, 2.3, 13, 2.3, s * 29.85, 0, 40.35, walnut, 0.16);
    box(g, 1.6, 4.5, 79, s * 30.2, 8.5, 0, walnut, 0.12);
  }
  box(g, 58, 4.5, 1.7, 0, 8.5, 40.6, walnut, 0.14);
  box(g, 2, 9, 2, 0, 0, 35, walnut, 0.14);
  for (const y of [26, 33.6]) box(g, 58, 5.8, 1.4, 0, y, -40.4, walnut, 0.16);
  box(g, 59, 11, 79, 0, 11.5, 0, cloth('#eee5dc'), 1.5);
  const linen = c === CATALOG.bed.color ? '#fff0df' : c;
  for (const s of sides) {
    cushion(g, 27.5, 6.8, 17, s * 14, 22.5, -30, '#fff7ec', 1.8).rotation.x = 0.15;
  }
  box(g, 58, 1.65, 60, 0, 22, 9.2, cloth(linen), 0.8);
  duvet(g, linen);
}
